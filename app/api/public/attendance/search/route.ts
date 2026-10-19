import { NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit, checkRateLimitKey, clientIp, limits } from "@/lib/rateLimit";
import { CHECK_IN_MIN_QUERY, searchCheckInMembers } from "@/lib/store";
import { isCheckInToken } from "@/lib/attendance";
import { KIOSK_SCOPE } from "@/lib/attendanceToken";

/**
 * Masked name search for the permanent check-in kiosk.
 *
 * Three gates keep the roster from becoming a public directory: the caller must
 * hold the church's check-in token, at least two characters must be typed, and
 * every result is masked before it leaves the server (lib/mask.ts). What comes
 * back is a masked name, the last four digits of a phone number, and a signed
 * handle that is meaningless anywhere except the check-in route -- never an id,
 * a full name, a full number or an email.
 *
 * Separate from the older /lookup route, which is scoped to one gathering's QR.
 * This one is scoped to the kiosk, because the gathering a scan belongs to is
 * not decided until somebody actually checks in.
 */

const QuerySchema = z.object({
  k: z.string().min(3).max(200),
  q: z.string().min(1).max(120)
});

export async function GET(request: Request) {
  const gate = checkRateLimit(request, "lookup", limits.lookup);
  if (!gate.allowed) {
    return NextResponse.json({ ok: true, suggestions: [] }, { status: 429, headers: { "Retry-After": String(gate.retryAfter) } });
  }

  const url = new URL(request.url);
  // Always shaped the same. A wrong code, a name nobody has and a database
  // outage are indistinguishable from outside, so nothing here can be used to
  // confirm whether a given person attends this church.
  const empty = NextResponse.json({ ok: true, suggestions: [] });

  // The token is public by design (it is printed on the check-in poster), so a
  // per-IP limit alone lets one holder with rotating addresses enumerate the
  // roster two letters at a time. Meter the token *and the caller*: keying on
  // the token alone let one attacker keep the shared window saturated and deny
  // search to every legitimate kiosk.
  const tokens = new URL(request.url).searchParams.get("k") || "none";
  const tokenGate = checkRateLimitKey(
    "kioskSearch",
    `${tokens}:${clientIp(request)}`,
    limits.kioskSearch
  );
  if (!tokenGate.allowed) return empty;

  const parsed = QuerySchema.safeParse({
    k: url.searchParams.get("k") || "",
    q: url.searchParams.get("q") || ""
  });
  if (!parsed.success) return empty;

  const term = parsed.data.q.trim();
  if (term.length < CHECK_IN_MIN_QUERY) return empty;

  try {
    if (!(await isCheckInToken(parsed.data.k))) return empty;
    const suggestions = await searchCheckInMembers(term, KIOSK_SCOPE);
    return NextResponse.json({ ok: true, suggestions });
  } catch {
    return empty;
  }
}
