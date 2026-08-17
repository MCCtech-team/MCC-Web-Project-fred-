import { NextResponse } from "next/server";
import { checkRateLimit, limits } from "@/lib/rateLimit";
import { z } from "zod";
import { PublicCheckInError, recordAttendanceSubmission } from "@/lib/store";
import { sanitizeSupabaseError } from "@/lib/supabase";

const AttendanceSchema = z.object({
  qrToken: z.string().min(3),
  checkInType: z.enum(["member", "first_timer", "pending_profile"]).default("member"),
  fullName: z.string().max(120).optional().default(""),
  memberHandle: z.string().max(400).optional(),
  phone: z.string().max(50).optional(),
  email: z.string().email().optional().or(z.literal("")),
  personType: z.enum(["member", "first_timer", "visitor", "pending_profile"]).default("member"),
  personId: z.string().optional(),
  prayerRequest: z.string().max(2000).optional(),
  departmentInterest: z.string().max(120).optional(),
  location: z.string().max(120).optional()
});

export async function POST(request: Request) {
  const gate = checkRateLimit(request, "attendance", limits.publicWrite);
  if (!gate.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many attempts. Please wait a moment and try again." },
      { status: 429, headers: { "Retry-After": String(gate.retryAfter) } }
    );
  }

  const body = AttendanceSchema.safeParse(await request.json());
  if (!body.success) return NextResponse.json({ ok: false, error: "Please complete attendance details." }, { status: 400 });

  // Members pick their name from the list, so they send a handle and no name.
  // Everyone else types one, and it is still required.
  if (body.data.checkInType === "member") {
    if (!body.data.memberHandle) return NextResponse.json({ ok: false, error: "Please pick your name from the list, then check in." }, { status: 400 });
  } else if (body.data.fullName.trim().length < 2) {
    return NextResponse.json({ ok: false, error: "Please enter your full name." }, { status: 400 });
  }

  try {
    const personType = body.data.checkInType === "first_timer"
      ? "first_timer"
      : body.data.checkInType === "pending_profile"
        ? "pending_profile"
        : body.data.personType;
    const result = await recordAttendanceSubmission({ ...body.data, personType });
    return NextResponse.json({
      ok: true,
      duplicate: result.duplicate,
      data: result.record,
      offeringPromptEnabled: result.session.enableOfferingPrompt,
      paymentQrSettings: result.paymentQrSettings,
      message: result.duplicate ? "Attendance was already recorded for this session." : "Attendance recorded successfully."
    });
  } catch (error) {
    if (error instanceof PublicCheckInError) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    return NextResponse.json({ ok: false, error: `Failed to record attendance: ${sanitizeSupabaseError(error)}` }, { status: 503 });
  }
}
