import { NextResponse } from "next/server";
import { checkRateLimit, limits, accountLockRemaining, recordLoginFailure, clearLoginFailures } from "@/lib/rateLimit";
import { z } from "zod";
import { signIn } from "@/lib/auth";
import { readJsonBody } from "@/lib/http";
import { recordAuditEvent } from "@/lib/audit";

const LoginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(128)
});

export async function POST(request: Request) {
  const gate = checkRateLimit(request, "login", limits.login);
  if (!gate.allowed) {
    // A rate-limited attempt is still an authentication failure worth seeing in
    // the audit trail; the old code returned 429 before writing anything.
    await recordAuditEvent({ action: "auth.sign_in_failed", subjectType: "admin_session", detail: { reason: "rate_limited" } });
    return NextResponse.json(
      { ok: false, error: "Too many sign-in attempts. Please wait, then try again." },
      { status: 429, headers: { "Retry-After": String(gate.retryAfter) } }
    );
  }

  const parsed = await readJsonBody(request, 16 * 1024);
  if (!parsed.ok) return parsed.response;

  const body = LoginSchema.safeParse(parsed.data);
  if (!body.success) return NextResponse.json({ error: "Invalid login details." }, { status: 400 });

  // Per-account lockout survives a rotating X-Forwarded-For, which the address
  // limiter above does not.
  const lockedFor = accountLockRemaining(body.data.email);
  if (lockedFor > 0) {
    await recordAuditEvent({ action: "auth.sign_in_failed", subjectType: "admin_session", detail: { reason: "account_locked" } });
    return NextResponse.json(
      { ok: false, error: "Too many failed attempts for this account. Please wait, then try again." },
      { status: 429, headers: { "Retry-After": String(lockedFor) } }
    );
  }

  let user;
  try {
    user = await signIn(body.data.email, body.data.password);
  } catch {
    return NextResponse.json({ error: "Admin authentication is not configured. Contact CreaQ Technologies." }, { status: 503 });
  }

  if (!user) {
    recordLoginFailure(body.data.email);
    await recordAuditEvent({ action: "auth.sign_in_failed", subjectType: "admin_session" });
    return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401 });
  }

  clearLoginFailures(body.data.email);
  await recordAuditEvent({
    action: "auth.sign_in",
    subjectType: "admin_session",
    actorId: user.id,
    actorRole: user.role
  });
  return NextResponse.json({ user });
}
