/**
 * Server-side data access for the admin Members panel.
 *
 * Deliberately separate from lib/store.ts's readDb(): that helper fans out ~29
 * parallel selects and returns the entire Database, and it runs again after every
 * write. The members panel polls metrics and saves individual rows, so it uses
 * narrow, targeted queries instead.
 *
 * Soft delete: `deleted_at` null means live, non-null means the row sits in the
 * admin Trash. See supabase/migrations/20260808_members_soft_delete.sql.
 */
import type { Member, MemberBucket, MemberLookups, MemberMetrics, MemberNamedCount, MemberPeriod } from "./types";
import { supabaseAdmin } from "./supabase";
import { MOSAIC_WORKSPACE_ID } from "./tenant";
import { rowToMember, scopedSelect, updateMemberRow } from "./store";

export const memberPeriods: MemberPeriod[] = ["daily", "weekly", "monthly", "yearly"];

export function isMemberPeriod(value: unknown): value is MemberPeriod {
  return typeof value === "string" && (memberPeriods as string[]).includes(value);
}

/** How many buckets each period shows. */
const bucketCounts: Record<MemberPeriod, number> = {
  daily: 30,
  weekly: 12,
  monthly: 12,
  yearly: 5
};

const membershipStatuses: Member["membershipStatus"][] = [
  "pending_review",
  "active",
  "inconsistent",
  "relocated",
  "graduated",
  "inactive",
  "transferred",
  "archived"
];

function emptyMetrics(period: MemberPeriod, note: string): MemberMetrics {
  return {
    connected: false,
    note,
    period,
    total: null,
    newInPeriod: null,
    trashed: null,
    byStatus: null,
    genderSplit: null,
    engagement: null,
    withDepartment: null,
    withGrowthGroup: null,
    baptized: null,
    publicProfiles: null,
    buckets: []
  };
}

function startOfDay(date: Date) {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}

/** Monday-start week, matching how the church reports weekly activity. */
function startOfWeek(date: Date) {
  const next = startOfDay(date);
  const weekday = (next.getDay() + 6) % 7;
  next.setDate(next.getDate() - weekday);
  return next;
}

const isoDate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

function bucketKey(date: Date, period: MemberPeriod) {
  if (period === "daily") return isoDate(startOfDay(date));
  if (period === "weekly") return isoDate(startOfWeek(date));
  if (period === "monthly") return isoDate(date).slice(0, 7);
  return String(date.getFullYear());
}

function bucketLabel(date: Date, period: MemberPeriod) {
  if (period === "daily") return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  if (period === "weekly") return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  if (period === "monthly") return date.toLocaleDateString(undefined, { month: "short", year: "2-digit" });
  return String(date.getFullYear());
}

/** Dense, zero-filled bucket skeleton ending at the current period. */
function buildBucketSkeleton(period: MemberPeriod): Array<{ key: string; label: string; start: Date }> {
  const count = bucketCounts[period];
  const buckets: Array<{ key: string; label: string; start: Date }> = [];
  const cursor = new Date();

  for (let index = count - 1; index >= 0; index--) {
    const start = new Date(cursor);
    if (period === "daily") start.setDate(start.getDate() - index);
    else if (period === "weekly") start.setDate(start.getDate() - index * 7);
    else if (period === "monthly") start.setMonth(start.getMonth() - index);
    else start.setFullYear(start.getFullYear() - index);

    const normalized = period === "weekly" ? startOfWeek(start) : startOfDay(start);
    if (period === "monthly") normalized.setDate(1);
    if (period === "yearly") { normalized.setMonth(0); normalized.setDate(1); }

    buckets.push({ key: bucketKey(normalized, period), label: bucketLabel(normalized, period), start: normalized });
  }

  return buckets;
}

/** A member's effective join date: date_joined when recorded, else created_at. */
function joinDateOf(row: Record<string, unknown>): Date | null {
  const raw = (typeof row.date_joined === "string" && row.date_joined) || (typeof row.created_at === "string" && row.created_at) || "";
  if (!raw) return null;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function countBy(rows: Record<string, unknown>[], predicate: (row: Record<string, unknown>) => boolean) {
  return rows.reduce((total, row) => (predicate(row) ? total + 1 : total), 0);
}

/**
 * Aggregate membership statistics for one period.
 *
 * One select covering live AND trashed rows, partitioned in JS — so the trash
 * count is free and a period change never costs one query per bucket.
 */
export async function readMemberMetrics(period: MemberPeriod): Promise<MemberMetrics> {
  const client = supabaseAdmin();
  if (!client) return emptyMetrics(period, "Not connected");

  try {
    const result = await scopedSelect(
      client,
      "members",
      "id,membership_status,gender,date_joined,created_at,baptism_status,department_id,growth_group_id,is_public,deleted_at"
    );
    if (result.error) return emptyMetrics(period, "Unable to load live membership data");

    const all = (result.data || []) as Record<string, unknown>[];
    const live = all.filter((row) => !row.deleted_at);
    const trashed = all.length - live.length;

    const skeleton = buildBucketSkeleton(period);
    const joinedByBucket = new Map<string, number>(skeleton.map((bucket) => [bucket.key, 0]));
    const windowStart = skeleton[0]?.start;
    let joinedBeforeWindow = 0;

    for (const row of live) {
      const joined = joinDateOf(row);
      if (!joined) continue;
      if (windowStart && joined < windowStart) {
        joinedBeforeWindow += 1;
        continue;
      }
      const key = bucketKey(joined, period);
      if (joinedByBucket.has(key)) joinedByBucket.set(key, (joinedByBucket.get(key) || 0) + 1);
    }

    let running = joinedBeforeWindow;
    const buckets: MemberBucket[] = skeleton.map((bucket) => {
      const joined = joinedByBucket.get(bucket.key) || 0;
      running += joined;
      return { key: bucket.key, label: bucket.label, joined, cumulative: running };
    });

    const byStatus: MemberNamedCount[] = membershipStatuses.map((status) => ({
      name: status,
      value: countBy(live, (row) => String(row.membership_status || "active") === status)
    }));

    const genderCounts = new Map<string, number>();
    for (const row of live) {
      const gender = String(row.gender || "").trim();
      if (!gender) continue;
      const label = gender.charAt(0).toUpperCase() + gender.slice(1).toLowerCase();
      genderCounts.set(label, (genderCounts.get(label) || 0) + 1);
    }
    const genderSplit: MemberNamedCount[] = Array.from(genderCounts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    const withDepartment = countBy(live, (row) => Boolean(row.department_id));
    const withGrowthGroup = countBy(live, (row) => Boolean(row.growth_group_id));
    const baptized = countBy(live, (row) => Boolean(String(row.baptism_status || "").trim()));
    const publicProfiles = countBy(live, (row) => row.is_public === true);

    return {
      connected: true,
      note: "",
      period,
      total: live.length,
      newInPeriod: buckets.reduce((total, bucket) => total + bucket.joined, 0),
      trashed,
      byStatus,
      genderSplit,
      engagement: [
        { name: "In a department", value: withDepartment },
        { name: "In a growth group", value: withGrowthGroup },
        { name: "Baptism recorded", value: baptized },
        { name: "Public profile", value: publicProfiles }
      ],
      withDepartment,
      withGrowthGroup,
      baptized,
      publicProfiles,
      buckets
    };
  } catch {
    return emptyMetrics(period, "Unable to load live membership data");
  }
}

/** Live members, alphabetical. */
export async function listAdminMembers(): Promise<Member[]> {
  const client = supabaseAdmin();
  if (!client) return [];
  const result = await scopedSelect(client, "members").is("deleted_at", null).order("full_name");
  if (result.error) throw result.error;
  return ((result.data || []) as Record<string, unknown>[]).map(rowToMember);
}

/** Trashed members, most recently deleted first. */
export async function listTrashedMembers(): Promise<Member[]> {
  const client = supabaseAdmin();
  if (!client) return [];
  const result = await scopedSelect(client, "members").not("deleted_at", "is", null).order("deleted_at", { ascending: false });
  if (result.error) throw result.error;
  return ((result.data || []) as Record<string, unknown>[]).map(rowToMember);
}

/** A single member, live or trashed. */
export async function getAdminMember(id: string): Promise<Member | null> {
  const client = supabaseAdmin();
  if (!client) return null;
  const result = await client.from("members").select("*").eq("id", id).eq("workspace_id", MOSAIC_WORKSPACE_ID).maybeSingle();
  if (result.error) throw result.error;
  return result.data ? rowToMember(result.data as Record<string, unknown>) : null;
}

async function setDeletedAt(id: string, deletedAt: string | null, expectTrashed: boolean): Promise<Member> {
  const client = supabaseAdmin();
  if (!client) throw new Error("Supabase is not configured.");

  const query = client
    .from("members")
    .update({ deleted_at: deletedAt, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("workspace_id", MOSAIC_WORKSPACE_ID);

  // Guard against double-actioning: only trash a live row, only restore a trashed one.
  const scoped = expectTrashed ? query.not("deleted_at", "is", null) : query.is("deleted_at", null);
  const result = await scoped.select("*").maybeSingle();

  if (result.error) throw result.error;
  if (!result.data) {
    throw new Error(expectTrashed ? "That member is not in Trash." : "That member is already in Trash.");
  }
  return rowToMember(result.data as Record<string, unknown>);
}

/** Move a live member to Trash. */
export async function softDeleteMember(id: string): Promise<Member> {
  return setDeletedAt(id, new Date().toISOString(), false);
}

/** Bring a trashed member back. Their membership_status is untouched throughout. */
export async function restoreMember(id: string): Promise<Member> {
  return setDeletedAt(id, null, true);
}

/**
 * Decide a publicly-submitted member profile.
 *
 * Public submissions land as membership_status = 'pending_review' (see
 * createMemberProfileSubmission in lib/store.ts), but nothing in the admin ever
 * moved them out of it -- there was no approve action anywhere in the UI, so
 * every self-registered member sat pending forever.
 *
 * approve  -> 'active', and the follow-up team can treat them as a real member.
 * reject   -> 'archived', which lib/memberHealth.ts already reads as a red
 *             signal. Deliberately not a delete: rejecting a profile must not
 *             destroy the person's submission, and Trash remains the separate,
 *             reversible path for removal.
 *
 * Only a pending_review member can be decided. Passing an already-active member
 * is refused rather than silently re-writing their status, so a double-click or
 * a stale list cannot downgrade someone.
 */
export async function decideMember(id: string, decision: "approve" | "reject"): Promise<Member> {
  const client = supabaseAdmin();
  if (!client) throw new Error("Supabase is not configured.");

  const current = await client
    .from("members")
    .select("id,membership_status,deleted_at")
    .eq("id", id)
    .eq("workspace_id", MOSAIC_WORKSPACE_ID)
    .maybeSingle<{ id: string; membership_status: string | null; deleted_at: string | null }>();
  if (current.error) throw current.error;
  if (!current.data) throw new Error("Member not found.");
  if (current.data.deleted_at) throw new Error("This member is in Trash. Restore them before deciding the profile.");
  if (current.data.membership_status !== "pending_review") {
    throw new Error(`This profile is already ${String(current.data.membership_status || "decided").replaceAll("_", " ")}.`);
  }

  return updateMemberRow(id, { membershipStatus: decision === "approve" ? "active" : "archived" });
}

/**
 * Permanently delete a trashed member.
 *
 * The `deleted_at is not null` filter means this can only ever destroy a row that
 * is already in Trash — a UI bug cannot reach a live member. Health snapshots are
 * purely derived so they go too; attendance records are deliberately kept, as they
 * carry their own name/phone snapshots and form a historical ledger.
 */
export async function purgeMember(id: string): Promise<void> {
  const client = supabaseAdmin();
  if (!client) throw new Error("Supabase is not configured.");

  const target = await client
    .from("members")
    .select("id")
    .eq("id", id)
    .eq("workspace_id", MOSAIC_WORKSPACE_ID)
    .not("deleted_at", "is", null)
    .maybeSingle();
  if (target.error) throw target.error;
  if (!target.data) throw new Error("Only members in Trash can be permanently deleted.");

  const snapshots = await client
    .from("member_health_snapshots")
    .delete()
    .eq("member_id", id)
    .eq("workspace_id", MOSAIC_WORKSPACE_ID);
  if (snapshots.error) throw snapshots.error;

  const result = await client
    .from("members")
    .delete()
    .eq("id", id)
    .eq("workspace_id", MOSAIC_WORKSPACE_ID)
    .not("deleted_at", "is", null);
  if (result.error) throw result.error;
}

/** Department and growth-group names, for resolving ids in the UI and exports. */
export async function listMemberLookups(): Promise<MemberLookups> {
  const client = supabaseAdmin();
  if (!client) return { departments: [], growthGroups: [] };

  const [departments, growthGroups] = await Promise.all([
    scopedSelect(client, "departments", "id,name").order("name"),
    scopedSelect(client, "growth_groups", "id,name").order("name")
  ]);

  const rows = (response: { data?: unknown; error?: unknown }) =>
    response.error ? [] : ((response.data || []) as Array<{ id: string; name: string }>).map((row) => ({ id: String(row.id), name: String(row.name || "") }));

  return { departments: rows(departments), growthGroups: rows(growthGroups) };
}
