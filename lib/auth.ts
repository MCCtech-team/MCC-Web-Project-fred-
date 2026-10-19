import { cookies } from "next/headers";
import { compare, hash } from "bcryptjs";
import { jwtVerify, SignJWT } from "jose";
import { supabaseAdmin } from "./supabase";
import { MOSAIC_ORGANIZATION_ID, MOSAIC_WORKSPACE_ID, withMosaicTenant } from "./tenant";
import type { AdminRole, AdminUser } from "./types";

const cookieName = "mosaic_admin";
const bootstrapEmail = "creaqtech@gmail.com";
const bootstrapDisplayName = "MCC Super Admin";

// Creating the first super admin requires an explicit password from the
// environment. There is deliberately no default: a hardcoded one is a valid
// credential on every deployment of this repo, and must_change_password only
// gates the dashboard, not the login itself.
function bootstrapPassword() {
  return process.env.BOOTSTRAP_ADMIN_PASSWORD || null;
}

type AdminRow = {
  id: string;
  email: string;
  password_hash: string;
  display_name: string | null;
  role: AdminRole;
  is_active: boolean;
  must_change_password: boolean;
  /** Session epoch. Bumped on password change; old tokens stop verifying. */
  token_version?: number;
  created_at?: string;
  updated_at?: string;
};

type SessionPayload = {
  id: string;
  email: string;
  displayName: string;
  role: AdminRole;
  mustChangePassword: boolean;
  /** Missing on tokens minted before this claim existed; treated as 0. */
  ver?: number;
  exp: number;
};

/**
 * A bcrypt hash of a value nobody knows, compared when the email does not
 * exist. Without it an unknown email returned in microseconds while a known one
 * spent ~200 ms in bcrypt -- a timing oracle for which addresses are admins.
 */
let dummyHashPromise: Promise<string> | null = null;
function dummyHash() {
  if (!dummyHashPromise) dummyHashPromise = hash("mosaic-live-timing-equaliser", 12);
  return dummyHashPromise;
}

function authSecret() {
  const secret = process.env.SESSION_SECRET || process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  if (secret) return secret;
  if (process.env.VERCEL || process.env.NODE_ENV === "production") return null;
  return "mosaic-live-local-dev-secret";
}

function toAdminUser(row: AdminRow): AdminUser {
  const role = validAdminRole(row.role) ? row.role : "admin";
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name || row.email,
    role,
    active: row.is_active,
    mustChangePassword: row.must_change_password,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

const adminRoles: AdminRole[] = [
  "super_admin",
  "admin",
  "pastor",
  "technical_admin",
  "secretariat",
  "follow_up_unit",
  "department_leader",
  "growth_group_leader",
  "finance_admin",
  "media_admin",
  "general_admin"
];

function validAdminRole(role: unknown): role is AdminRole {
  return typeof role === "string" && adminRoles.includes(role as AdminRole);
}

function secretKey() {
  const secret = authSecret();
  if (!secret) throw new Error("SESSION_SECRET is required for admin sessions.");
  return new TextEncoder().encode(secret);
}

async function signPayload(payload: SessionPayload) {
  return new SignJWT(payload as unknown as Record<string, unknown>)
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("8h")
    .sign(secretKey());
}

async function verifyCookie(value: string): Promise<SessionPayload | null> {
  const secret = authSecret();
  if (!secret) return null;
  try {
    const { payload } = await jwtVerify(value, new TextEncoder().encode(secret));
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}

async function setSession(user: AdminUser, tokenVersion = 0) {
  const cookieStore = await cookies();
  const payload: SessionPayload = {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    role: user.role,
    mustChangePassword: user.mustChangePassword,
    ver: tokenVersion,
    exp: Date.now() + 1000 * 60 * 60 * 8
  };

  cookieStore.set(cookieName, await signPayload(payload), {
    httpOnly: true,
    secure: Boolean(process.env.VERCEL) || process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 60 * 60 * 8
  });
}

export async function ensureBootstrapAdmin() {
  const client = supabaseAdmin();
  if (!client) return null;

  const email = bootstrapEmail.toLowerCase();
  const existing = await client.from("admin_users").select("*").eq("email", email).eq("workspace_id", MOSAIC_WORKSPACE_ID).maybeSingle<AdminRow>();
  if (existing.error && existing.error.code !== "PGRST116") throw existing.error;
  if (existing.data) return toAdminUser(existing.data);

  const seedPassword = bootstrapPassword();
  if (!seedPassword) return null;

  const passwordHash = await hash(seedPassword, 12);
  const inserted = await client
    .from("admin_users")
    .insert(withMosaicTenant({
      email,
      password_hash: passwordHash,
      display_name: bootstrapDisplayName,
      role: "super_admin",
      is_active: true,
      must_change_password: true
    }))
    .select("*")
    .single<AdminRow>();

  if (inserted.error) throw inserted.error;
  return toAdminUser(inserted.data);
}

export async function signIn(email: string, password: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const client = supabaseAdmin();

  // No database means no way to verify a credential. There is no offline
  // super-admin path: signing in has to check a real password hash.
  if (!client) return null;

  await ensureBootstrapAdmin();
  const result = await client.from("admin_users").select("*").eq("email", normalizedEmail).eq("workspace_id", MOSAIC_WORKSPACE_ID).maybeSingle<AdminRow>();
  if (result.error || !result.data || !result.data.is_active) {
    // Spend the same bcrypt time as a real account before failing.
    await compare(password, await dummyHash());
    return null;
  }

  const validPassword = await compare(password, result.data.password_hash);
  if (!validPassword) return null;

  const user = toAdminUser(result.data);
  await setSession(user, Number(result.data.token_version || 0));
  return user;
}

export async function signOut() {
  const cookieStore = await cookies();
  cookieStore.delete(cookieName);
}

export async function currentAdmin(): Promise<AdminUser | null> {
  const cookieStore = await cookies();
  const payload = await verifyCookie(cookieStore.get(cookieName)?.value || "");
  if (!payload) return null;

  const client = supabaseAdmin();
  // Without a database there is no row to re-check role, active state or epoch.
  // Trusting the cookie alone in that case also relied on a known development
  // secret, which made a forged token a valid admin session. Refuse instead:
  // sign-in itself already requires a database.
  if (!client) return null;

  const result = await client.from("admin_users").select("*").eq("id", payload.id).eq("workspace_id", MOSAIC_WORKSPACE_ID).maybeSingle<AdminRow>();
  if (result.error || !result.data || !result.data.is_active) return null;

  // A session minted before a password change carries an older epoch.
  if (Number(payload.ver || 0) !== Number(result.data.token_version || 0)) return null;

  return toAdminUser(result.data);
}

export async function requireAdmin() {
  const admin = await currentAdmin();
  if (!admin) return null;
  return admin;
}

export async function changeOwnPassword(admin: AdminUser, currentPassword: string, newPassword: string) {
  const client = supabaseAdmin();
  const passwordHash = await hash(newPassword, 12);

  // Without a database there is no stored hash to verify the current password
  // against, and no row to write the new one to. Refuse rather than pretend.
  if (!client) return { ok: false, error: "Supabase is required for admin access." };

  const result = await client.from("admin_users").select("*").eq("id", admin.id).eq("workspace_id", MOSAIC_WORKSPACE_ID).maybeSingle<AdminRow>();
  if (result.error || !result.data) return { ok: false, error: "Admin account not found." };
  const validPassword = await compare(currentPassword, result.data.password_hash);
  if (!validPassword) return { ok: false, error: "Current password is incorrect." };

  const nextVersion = Number(result.data.token_version || 0) + 1;
  const baseUpdate = {
    password_hash: passwordHash,
    must_change_password: false,
    updated_at: new Date().toISOString(),
    organization_id: MOSAIC_ORGANIZATION_ID,
    workspace_id: MOSAIC_WORKSPACE_ID
  };

  let updated = await client
    .from("admin_users")
    .update({ ...baseUpdate, token_version: nextVersion })
    .eq("id", admin.id)
    .eq("workspace_id", MOSAIC_WORKSPACE_ID)
    .select("*")
    .single<AdminRow>();

  // The token_version migration may not have been applied yet. Changing the
  // password must still work; the session is simply not revocable until it is.
  if (updated.error && /token_version|column .* does not exist/i.test(updated.error.message)) {
    updated = await client
      .from("admin_users")
      .update(baseUpdate)
      .eq("id", admin.id)
      .eq("workspace_id", MOSAIC_WORKSPACE_ID)
      .select("*")
      .single<AdminRow>();
  }

  if (updated.error) return { ok: false, error: "Unable to update password." };
  const user = toAdminUser(updated.data);
  // Use the epoch the database actually returned. The old fallback minted
  // `nextVersion` even when the column was missing, so the fresh cookie claimed
  // version 1 while the row still reported 0 -- the user was signed out on the
  // very next request.
  await setSession(user, Number(updated.data.token_version || 0));
  return { ok: true, user };
}

export async function listAdminUsers() {
  const client = supabaseAdmin();
  if (!client) return [];
  await ensureBootstrapAdmin();
  const result = await client.from("admin_users").select("*").eq("workspace_id", MOSAIC_WORKSPACE_ID).order("created_at", { ascending: false }).returns<AdminRow[]>();
  if (result.error) throw result.error;
  return result.data.map(toAdminUser);
}

export async function getAdminUserById(id: string): Promise<AdminUser | null> {
  const client = supabaseAdmin();
  if (!client) return null;
  const result = await client.from("admin_users").select("*").eq("id", id).eq("workspace_id", MOSAIC_WORKSPACE_ID).maybeSingle<AdminRow>();
  if (result.error || !result.data) return null;
  return toAdminUser(result.data);
}

export async function createAdminUser(input: { email: string; password: string; displayName: string; role: AdminRole }) {
  const client = supabaseAdmin();
  if (!client) throw new Error("Supabase is not configured.");
  const passwordHash = await hash(input.password, 12);
  const result = await client
    .from("admin_users")
    .insert(withMosaicTenant({
      email: input.email.trim().toLowerCase(),
      password_hash: passwordHash,
      display_name: input.displayName.trim(),
      role: input.role,
      is_active: true,
      must_change_password: true
    }))
    .select("*")
    .single<AdminRow>();

  if (result.error) throw result.error;
  return toAdminUser(result.data);
}

export async function updateAdminUser(id: string, input: { displayName?: string; role?: AdminRole; active?: boolean }) {
  const client = supabaseAdmin();
  if (!client) throw new Error("Supabase is not configured.");
  const update: Record<string, unknown> = { updated_at: new Date().toISOString(), organization_id: MOSAIC_ORGANIZATION_ID, workspace_id: MOSAIC_WORKSPACE_ID };
  if (input.displayName !== undefined) update.display_name = input.displayName.trim();
  if (input.role !== undefined) update.role = input.role;
  if (input.active !== undefined) update.is_active = input.active;

  const result = await client.from("admin_users").update(update).eq("id", id).eq("workspace_id", MOSAIC_WORKSPACE_ID).select("*").single<AdminRow>();
  if (result.error) throw result.error;
  return toAdminUser(result.data);
}
