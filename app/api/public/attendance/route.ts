import { NextResponse } from "next/server";
import { checkRateLimit, limits } from "@/lib/rateLimit";
import { z } from "zod";
import { PublicCheckInError, findOpenAttendanceSession, recordAttendanceSubmission } from "@/lib/store";
import { isCheckInToken, openOrCreateSession } from "@/lib/attendance";
import { KIOSK_SCOPE } from "@/lib/attendanceToken";
import { sanitizeSupabaseError } from "@/lib/supabase";
import { maskName } from "@/lib/mask";
import { crossOriginResponse, looksAutomated, readJsonBody } from "@/lib/http";
import type { AttendanceSession } from "@/lib/types";

const AttendanceSchema = z.object({
  qrToken: z.string().min(3).max(200),
  /**
   * "kiosk" means the permanent church code was scanned, so the gathering is
   * whichever four-hour window is running -- opened by this very request if
   * this is the first scan. "session" is the older per-gathering QR, still
   * honoured so codes already printed keep working.
   */
  mode: z.enum(["kiosk", "session"]).default("session"),
  checkInType: z.enum(["member", "first_timer", "pending_profile"]).default("member"),
  fullName: z.string().max(120).optional().default(""),
  memberHandle: z.string().max(400).optional(),
  phone: z.string().max(50).optional(),
  email: z.string().email().max(254).optional().or(z.literal("")),
  personType: z.enum(["member", "first_timer", "visitor", "pending_profile"]).default("member"),
  personId: z.string().max(100).optional(),
  prayerRequest: z.string().max(2000).optional(),
  departmentInterest: z.string().max(120).optional(),
  location: z.string().max(120).optional(),
  mosaic_check: z.string().max(200).optional(),
  /** Legacy name. Kept for one release so a cached page still parses. */
  website: z.string().max(200).optional()
});

export async function POST(request: Request) {
  const crossOrigin = crossOriginResponse(request);
  if (crossOrigin) return crossOrigin;

  const gate = checkRateLimit(request, "attendance", limits.publicWrite);
  if (!gate.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many attempts. Please wait a moment and try again." },
      { status: 429, headers: { "Retry-After": String(gate.retryAfter) } }
    );
  }

  const parsed = await readJsonBody(request, 64 * 1024);
  if (!parsed.ok) return parsed.response;
  // Stored and marked, never discarded. A real person whose browser filled the
  // hidden field used to be told "Attendance recorded successfully" while no
  // record was written.
  const flagged = looksAutomated(parsed.data);

  const body = AttendanceSchema.safeParse(parsed.data);
  if (!body.success) return NextResponse.json({ ok: false, error: "Please complete attendance details." }, { status: 400 });

  // Members pick their name from the list, so they send a handle and no name.
  // Everyone else types one, and it is still required.
  if (body.data.checkInType === "member") {
    if (!body.data.memberHandle) return NextResponse.json({ ok: false, error: "Please pick your name from the list, then check in." }, { status: 400 });
  } else if (body.data.fullName.trim().length < 2) {
    return NextResponse.json({ ok: false, error: "Please enter your full name." }, { status: 400 });
  }

  try {
    const kiosk = body.data.mode === "kiosk";

    // Resolving the gathering happens here rather than inside the store so the
    // kiosk can open a window on the first scan of the morning without the
    // store having to import lib/attendance and close an import cycle.
    let session: AttendanceSession | null = null;
    if (kiosk) {
      if (!(await isCheckInToken(body.data.qrToken))) {
        throw new PublicCheckInError("This check-in code is not the one this church is using. Please scan the code displayed at the service.");
      }
      session = await openOrCreateSession();
    } else {
      session = await findOpenAttendanceSession(body.data.qrToken);
    }
    if (!session) throw new PublicCheckInError("This check-in code is not open. Please use the current code shown by the church.");

    const personType = body.data.checkInType === "first_timer"
      ? "first_timer"
      : body.data.checkInType === "pending_profile"
        ? "pending_profile"
        : body.data.personType;

    const result = await recordAttendanceSubmission({
      ...body.data,
      personType,
      flagged,
      session,
      // Not for a kiosk check-in. The record's metadata would otherwise store
      // the church's permanent check-in token on every single row, which is the
      // one string that gates the public search endpoint.
      qrToken: kiosk ? undefined : body.data.qrToken,
      // A kiosk handle is signed against a fixed scope, because at search time
      // the gathering it will land in does not exist yet.
      handleScope: kiosk ? KIOSK_SCOPE : session.id
    });

    // Never echo the attendance record. It is built from the full member row --
    // name, phone, email and member UUID -- and the kiosk token that unlocks
    // this endpoint is embedded in the public /checkin HTML. A masked name is
    // enough for the person standing at the kiosk to confirm the right row.
    return NextResponse.json({
      ok: true,
      duplicate: result.duplicate,
      maskedName: maskName(result.record.fullNameSnapshot),
      sessionTitle: result.session.title,
      offeringPromptEnabled: result.session.enableOfferingPrompt,
      paymentQrSettings: result.paymentQrSettings,
      message: result.duplicate ? "You are already checked in for this gathering." : "Attendance recorded. Thank you!"
    });
  } catch (error) {
    if (error instanceof PublicCheckInError) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    return NextResponse.json({ ok: false, error: `Failed to record attendance: ${sanitizeSupabaseError(error)}` }, { status: 503 });
  }
}
