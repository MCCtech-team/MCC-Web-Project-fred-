import { after, NextResponse } from "next/server";
import { checkRateLimit, limits } from "@/lib/rateLimit";
import { z } from "zod";
import { createMemberProfileSubmission } from "@/lib/store";
import { crossOriginResponse, looksAutomated, readJsonBody } from "@/lib/http";
import { sendSubmissionEmails } from "@/lib/email/afterSubmit";

const MemberProfileSchema = z.object({
  profileType: z.enum(["existing_member", "first_timer", "visitor", "new_member"]).default("new_member"),
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().max(50).optional(),
  whatsapp: z.string().max(50).optional(),
  email: z.string().trim().email().max(254).optional().or(z.literal("")),
  // The church asked for these two and nothing else. Enforced here as well as
  // in the form, so a crafted request cannot store another value.
  gender: z.enum(["male", "female"]).optional().or(z.literal("")),
  address: z.string().max(240).optional(),
  departmentInterest: z.string().max(120).optional(),
  growthGroupInterest: z.string().max(120).optional(),
  baptismStatus: z.string().max(80).optional(),
  notes: z.string().max(1500).optional(),
  mosaic_check: z.string().max(200).optional(),
  /** Legacy name. Kept for one release so a cached page still parses. */
  website: z.string().max(200).optional()
}).refine((data) => Boolean(data.phone || data.whatsapp || data.email), {
  // Any one of the three. Requiring `phone` specifically would turn away
  // someone who gave only a WhatsApp number, which is the commoner of the two
  // in this congregation.
  message: "Please add a phone number, a WhatsApp number, or an email address.",
  path: ["phone"]
});

export async function POST(request: Request) {
  const crossOrigin = crossOriginResponse(request);
  if (crossOrigin) return crossOrigin;

  const gate = checkRateLimit(request, "membership", limits.publicWrite);
  if (!gate.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many attempts. Please wait a moment and try again." },
      { status: 429, headers: { "Retry-After": String(gate.retryAfter) } }
    );
  }

  const parsed = await readJsonBody(request, 64 * 1024);
  if (!parsed.ok) return parsed.response;

  const body = MemberProfileSchema.safeParse(parsed.data);
  if (!body.success) return NextResponse.json({ ok: false, error: "Please complete the member profile form." }, { status: 400 });

  // One response for every submission. The previous duplicate branch told an
  // anonymous visitor whether a name/phone pair was already in the member
  // database -- a membership oracle. Duplicate review now happens on the staff
  // side only.
  const received = {
    ok: true,
    message: "Your profile has been submitted. The church team will review and follow up if needed."
  };

  // A filled trap is a signal, not a reason to throw the submission away.
  // Discarding it is how a real person's form vanished while the page said it
  // had been saved. It is stored, marked for review, and never triggers mail.
  const flagged = looksAutomated(body.data);

  const { website: _website, mosaic_check: _trap, ...submission } = body.data;
  void _website;
  void _trap;

  // Only the write can turn this into a failure. See the contact route for the
  // false 503 that a notification fault used to cause after a successful save.
  let saved: Awaited<ReturnType<typeof createMemberProfileSubmission>>;
  try {
    saved = await createMemberProfileSubmission({ ...submission, flagged });
  } catch (error) {
    console.error("[membership] save failed:", error);
    return NextResponse.json(
      { ok: false, error: "Your profile could not be saved. Please try again or contact the church office." },
      { status: 503 }
    );
  }

  // A duplicate is the same person sending the form twice. They already got
  // the welcome, and a second one reads as a system talking to itself.
  if (!saved.duplicate && !flagged) {
    try {
      after(() =>
        sendSubmissionEmails({
          kind: "membership",
          recordId: saved.member.id,
          fullName: submission.fullName,
          email: submission.email,
          phone: submission.phone,
          whatsapp: submission.whatsapp,
          profileType: submission.profileType,
          submittedAt: saved.member.createdAt
        })
      );
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      console.error("[notify-failed] membership:", detail);
    }
  }

  return NextResponse.json(received);
}
