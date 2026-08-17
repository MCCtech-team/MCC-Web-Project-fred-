import { NextResponse } from "next/server";
import { checkRateLimit, limits } from "@/lib/rateLimit";
import { findOpenAttendanceSession, searchCheckInMembers } from "@/lib/store";

/**
 * Names for the check-in type-ahead.
 *
 * Two gates keep the roster from being a public directory: the caller must hold
 * a QR token for a gathering that is open right now (a <=15h window), and at
 * least two characters must be typed. The response carries display names and
 * signed, gathering-scoped handles only -- never an id, phone or email.
 */
export async function GET(request: Request) {
  const gate = checkRateLimit(request, "lookup", limits.lookup);
  if (!gate.allowed) {
    return NextResponse.json({ ok: false, suggestions: [] }, { status: 429, headers: { "Retry-After": String(gate.retryAfter) } });
  }

  const url = new URL(request.url);
  const token = (url.searchParams.get("token") || "").trim();
  const query = (url.searchParams.get("q") || "").trim();

  // Always shaped the same, so a closed gathering, an unknown code and a name
  // nobody has are indistinguishable to the caller.
  const empty = NextResponse.json({ ok: true, suggestions: [] });
  if (!token || query.length < 2) return empty;

  try {
    const session = await findOpenAttendanceSession(token);
    if (!session) return empty;
    const suggestions = await searchCheckInMembers(query, session.id);
    return NextResponse.json({ ok: true, suggestions });
  } catch {
    return empty;
  }
}
