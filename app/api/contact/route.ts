import { after, NextResponse } from "next/server";
import { checkRateLimit, limits } from "@/lib/rateLimit";
import { z } from "zod";
import { createVisitorInquiry } from "@/lib/store";
import { crossOriginResponse, looksAutomated, readJsonBody } from "@/lib/http";
import { sendSubmissionEmails } from "@/lib/email/afterSubmit";

const ContactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  phone: z.string().max(40).optional(),
  inquiryType: z.enum(["visit", "prayer", "general"]).default("general"),
  message: z.string().trim().min(5).max(2000),
  // Honeypot. Real users never see this field. It is a signal, not a gate:
  // autofill has filled "website" for real people before.
  mosaic_check: z.string().max(200).optional(),
  /** Legacy name. Kept for one release so a cached page still parses. */
  website: z.string().max(200).optional()
});

export async function POST(request: Request) {
  const crossOrigin = crossOriginResponse(request);
  if (crossOrigin) return crossOrigin;

  const gate = checkRateLimit(request, "contact", limits.publicWrite);
  if (!gate.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many attempts. Please wait a moment and try again." },
      { status: 429, headers: { "Retry-After": String(gate.retryAfter) } }
    );
  }

  const parsed = await readJsonBody(request, 32 * 1024);
  if (!parsed.ok) return parsed.response;

  const body = ContactSchema.safeParse(parsed.data);
  if (!body.success) return NextResponse.json({ error: "Please complete the visitor form." }, { status: 400 });

  // Stored and marked, never discarded, and never allowed to send mail.
  const flagged = looksAutomated(body.data);

  const { website: _website, mosaic_check: _trap, ...inquiry } = body.data;
  void _website;
  void _trap;

  // Only the write can turn this into a failure. Once the row exists, the
  // person is told the truth even if the notification cannot be scheduled, and
  // that is exactly the fault that used to return 503 after saving.
  let saved: Awaited<ReturnType<typeof createVisitorInquiry>>;
  try {
    saved = await createVisitorInquiry({ ...inquiry, flagged });
  } catch (error) {
    console.error("[contact] save failed:", error);
    return NextResponse.json(
      { ok: false, persistence: "failed", error: "Your message could not be saved. Please try again or contact the church office." },
      { status: 503 }
    );
  }

  if (!flagged) {
    try {
      after(() =>
        sendSubmissionEmails({
          kind: "visit",
          recordId: saved.id,
          fullName: inquiry.name,
          email: inquiry.email,
          phone: inquiry.phone,
          // The form no longer asks for a reason, so a new submission is
          // stored as `general` but must not tell the reader we inferred one.
          // A cached page that still sends visit/prayer keeps its old email.
          inquiryType: inquiry.inquiryType === "general" ? undefined : inquiry.inquiryType,
          message: inquiry.message,
          submittedAt: saved.createdAt
        })
      );
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      console.error("[notify-failed] contact:", detail);
    }
  }

  return NextResponse.json({
    ok: true,
    persistence: "stored",
    message: "Thanks for reaching out. Your message has been saved for church follow-up."
  });
}
