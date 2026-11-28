import { after, NextResponse } from "next/server";
import { checkRateLimit, limits } from "@/lib/rateLimit";
import { z } from "zod";
import { createFirstTimerSubmission } from "@/lib/store";
import { crossOriginResponse, looksAutomated, readJsonBody } from "@/lib/http";
import { sendSubmissionEmails } from "@/lib/email/afterSubmit";

const FirstTimerSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().max(50).optional(),
  email: z.string().trim().email().max(254).optional().or(z.literal("")),
  preferredContactMethod: z.enum(["whatsapp", "email", "phone", "none"]).default("whatsapp"),
  prayerRequest: z.string().max(2000).optional(),
  departmentInterest: z.string().max(120).optional(),
  location: z.string().max(120).optional(),
  invitedBy: z.string().max(120).optional(),
  eventId: z.string().max(100).optional(),
  serviceDate: z.string().max(40).optional(),
  mosaic_check: z.string().max(200).optional(),
  /** Legacy name. Kept for one release so a cached page still parses. */
  website: z.string().max(200).optional()
});

export async function POST(request: Request) {
  const crossOrigin = crossOriginResponse(request);
  if (crossOrigin) return crossOrigin;

  const gate = checkRateLimit(request, "firstTimer", limits.publicWrite);
  if (!gate.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many attempts. Please wait a moment and try again." },
      { status: 429, headers: { "Retry-After": String(gate.retryAfter) } }
    );
  }

  const parsed = await readJsonBody(request, 64 * 1024);
  if (!parsed.ok) return parsed.response;

  const body = FirstTimerSchema.safeParse(parsed.data);
  if (!body.success) return NextResponse.json({ ok: false, error: "Please complete the first-timer form." }, { status: 400 });

  // Stored and marked, never discarded. See the membership route for why.
  const flagged = looksAutomated(body.data);

  const { website: _website, mosaic_check: _trap, ...submission } = body.data;
  void _website;
  void _trap;

  // Only the write can turn this into a failure. See the contact route for the
  // false 503 that a notification fault used to cause after a successful save.
  let saved: Awaited<ReturnType<typeof createFirstTimerSubmission>>;
  try {
    // The response deliberately does not echo the saved row. The person typed
    // it, so it is not a leak to them, but returning PII in a response body is
    // needless exposure to logs and intermediaries.
    saved = await createFirstTimerSubmission({ ...submission, flagged });
  } catch (error) {
    console.error("[first-timer] save failed:", error);
    return NextResponse.json(
      { ok: false, error: "Your details could not be saved. Please try again or contact the church office." },
      { status: 503 }
    );
  }

  if (!flagged) {
    try {
      after(() =>
        sendSubmissionEmails({
          kind: "first_timer",
          recordId: saved.id,
          fullName: submission.fullName,
          email: submission.email,
          phone: submission.phone,
          preferredContactMethod: submission.preferredContactMethod,
          prayerRequest: submission.prayerRequest,
          submittedAt: saved.createdAt
        })
      );
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      console.error("[notify-failed] first-timer:", detail);
    }
  }

  return NextResponse.json({
    ok: true,
    message: "Thank you. Your details have been sent to the MCC follow-up team."
  });
}
