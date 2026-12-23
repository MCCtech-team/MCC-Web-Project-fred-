/**
 * What happens after a public form saves.
 *
 * Called from `after()` in the three routes, so the person gets their
 * confirmation without waiting for two mail round trips, and a mail outage
 * cannot turn a saved submission into an error.
 *
 * Nothing in here throws. Every failure is logged and recorded, and the
 * submission itself has already been committed by the time this runs.
 */

import { logCommunication } from "@/lib/communication";
import { getChurchDetails } from "./churchDetails";
import { isEmailConfigured, replyTo, teamInbox, testRedirect } from "./config";
import { sendEmail } from "./send";
import { renderTeamNotice, renderWelcomeEmail, type SubmissionKind } from "./welcome";

export type SubmissionEmail = {
  kind: SubmissionKind;
  recordId?: string;
  fullName: string;
  email?: string;
  phone?: string;
  whatsapp?: string;
  /** Membership profile type. */
  profileType?: string;
  /** First-timer contact preference. */
  preferredContactMethod?: string;
  /** Visit inquiry type. */
  inquiryType?: string;
  /** Free text, team notice only. Never echoed back to the submitter. */
  message?: string;
  prayerRequest?: string;
  submittedAt?: string;
};

const TARGET_TYPE: Record<SubmissionKind, string> = {
  membership: "member",
  first_timer: "first_timer",
  visit: "visitor"
};

/**
 * Messages the owner has cleared to reach real people.
 *
 * The membership welcome was approved on 23 October 2026. Everything else —
 * the first-timer and visit welcomes, and every team notice — is still a proof
 * and stays on the test redirect until it is approved the same way. Removing a
 * kind from this set does not disable sending; it returns that message to the
 * test inbox.
 */
const APPROVED_FOR_REAL_RECIPIENTS: ReadonlySet<SubmissionKind> = new Set(["membership"]);

/**
 * One audit row per attempt. Wrapped because the communication log is a
 * convenience, not a precondition: a failed insert here must not stop the
 * second email from going out.
 */
async function record(input: {
  kind: SubmissionKind;
  recordId?: string;
  subject: string;
  ok: boolean;
  to: string;
}) {
  await logCommunication({
    targetType: TARGET_TYPE[input.kind],
    targetId: input.recordId || "",
    channel: "email",
    message: `${input.subject} — sent to ${input.to}`,
    status: input.ok ? "sent" : "failed",
    sentBy: "system",
    sentAt: new Date().toISOString()
  }).catch((error) => {
    console.warn("[email] could not write the communication log:", error instanceof Error ? error.name : "unknown");
  });
}

export async function sendSubmissionEmails(input: SubmissionEmail): Promise<void> {
  if (!isEmailConfigured()) return;

  try {
    const church = await getChurchDetails();
    const contactEmail = replyTo();
    // While mail is in test mode every message goes to one inbox, so the real
    // address is carried in the banner instead of the envelope.
    const redirect = testRedirect();

    const base = {
      kind: input.kind,
      fullName: input.fullName,
      email: input.email,
      phone: input.phone,
      whatsapp: input.whatsapp,
      submittedAt: input.submittedAt,
      profileType: input.profileType,
      preferredContactMethod: input.preferredContactMethod,
      // The contact form has no separate prayer box: someone who chose "prayer"
      // wrote their request in the message, and the promise about where it goes
      // applies to them just the same.
      hasPrayerRequest: Boolean(input.prayerRequest && input.prayerRequest.trim()) || input.inquiryType === "prayer",
      inquiryType: input.inquiryType,
      contactEmail,
      church,
      testRecipient: redirect || undefined
    };

    let welcomeSent = false;
    if (input.email) {
      const approved = APPROVED_FOR_REAL_RECIPIENTS.has(input.kind);
      const welcome = renderWelcomeEmail({
        ...base,
        // An approved template is the real message even while the redirect is
        // set, so it carries no test banner and no "[Test]" prefix. The others
        // keep both, because that is what tells the proof reader who would
        // really have received it.
        testRecipient: approved ? undefined : base.testRecipient
      });
      const welcomeTo = approved ? input.email : redirect || input.email;
      const result = await sendEmail({
        to: welcomeTo,
        subject: welcome.subject,
        html: welcome.html,
        text: welcome.text
      });
      welcomeSent = result.ok;
      if (!result.ok) console.warn(`[email] welcome not sent (${input.kind}): ${result.error}`);
      await record({ kind: input.kind, recordId: input.recordId, subject: welcome.subject, ok: result.ok, to: welcomeTo });
    }

    const notice = renderTeamNotice({
      ...base,
      message: input.message,
      prayerRequest: input.prayerRequest,
      recordId: input.recordId,
      welcomeSent
    });
    const teamTo = redirect || teamInbox();
    const noticeResult = await sendEmail({ to: teamTo, subject: notice.subject, html: notice.html, text: notice.text });
    if (!noticeResult.ok) console.warn(`[email] team notice not sent (${input.kind}): ${noticeResult.error}`);
    await record({ kind: input.kind, recordId: input.recordId, subject: notice.subject, ok: noticeResult.ok, to: teamTo });
  } catch (error) {
    console.warn("[email] after-submit work failed:", error instanceof Error ? error.name : "unknown");
  }
}
