/**
 * Renders the two emails so they can be looked at before they are switched on.
 *
 * Local only, and off unless asked for: it 404s on Vercel and unless
 * MAIL_PREVIEW_ENABLED=true is set. It never writes to the database.
 *
 *   /api/dev/email-preview?kind=membership            HTML welcome
 *   /api/dev/email-preview?kind=visit&format=text     plain-text welcome
 *   /api/dev/email-preview?kind=first_timer&team=1    the team notice
 *   /api/dev/email-preview?kind=membership&send=you@example.com
 *
 * `send` is how the template is proofed in a real inbox. It uses the same
 * sender and reply address as the live path, so what arrives is what people
 * will get.
 */

import { NextResponse } from "next/server";
import { LOGO_URL } from "@/lib/email/brand";
import { getChurchDetails } from "@/lib/email/churchDetails";
import { isEmailConfigured, replyTo } from "@/lib/email/config";
import { sendEmail } from "@/lib/email/send";
import { renderTeamNotice, renderWelcomeEmail, type SubmissionKind } from "@/lib/email/welcome";

export const dynamic = "force-dynamic";

const SAMPLE = {
  fullName: "Grace Lin",
  email: "grace.lin@example.com",
  phone: "+86 138 0000 0000",
  whatsapp: "+86 138 0000 0000",
  submittedAt: new Date().toISOString(),
  profileType: "new_member",
  preferredContactMethod: "whatsapp",
  inquiryType: "visit",
  message: "Hello, I would like to visit this Sunday with my family of four. Is there a children's programme?",
  prayerRequest: "Please pray for my mother's recovery.",
  recordId: "00000000-0000-4000-8000-000000000000"
};

function unavailable() {
  return NextResponse.json({ error: "Not found." }, { status: 404 });
}

export async function GET(request: Request) {
  if (process.env.VERCEL || process.env.MAIL_PREVIEW_ENABLED !== "true") return unavailable();

  const url = new URL(request.url);
  const kind = (url.searchParams.get("kind") || "membership") as SubmissionKind;
  if (kind !== "membership" && kind !== "first_timer" && kind !== "visit") {
    return NextResponse.json({ error: "kind must be membership, first_timer or visit." }, { status: 400 });
  }

  const church = await getChurchDetails();
  const base = {
    kind,
    fullName: SAMPLE.fullName,
    email: SAMPLE.email,
    phone: SAMPLE.phone,
    whatsapp: kind === "membership" ? SAMPLE.whatsapp : undefined,
    submittedAt: SAMPLE.submittedAt,
    profileType: kind === "membership" ? SAMPLE.profileType : undefined,
    preferredContactMethod: kind === "first_timer" ? SAMPLE.preferredContactMethod : undefined,
    hasPrayerRequest: kind === "first_timer",
    inquiryType: kind === "visit" ? SAMPLE.inquiryType : undefined,
    contactEmail: replyTo(),
    church
  };

  const team = url.searchParams.get("team") === "1";
  const rendered = team
    ? renderTeamNotice({ ...base, message: SAMPLE.message, prayerRequest: SAMPLE.prayerRequest, recordId: SAMPLE.recordId, welcomeSent: true })
    : renderWelcomeEmail(base);

  const sendTo = (url.searchParams.get("send") || "").trim();
  if (sendTo) {
    if (!isEmailConfigured()) return NextResponse.json({ error: "Mail is not configured on this machine." }, { status: 503 });
    const result = await sendEmail({ to: sendTo, subject: rendered.subject, html: rendered.html, text: rendered.text });
    return NextResponse.json({ ...result, subject: rendered.subject });
  }

  if (url.searchParams.get("format") === "text") {
    return new NextResponse(rendered.text, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }

  // The live site sends Cross-Origin-Resource-Policy: same-origin, which a
  // browser enforces and a mail client does not. Serving the preview from
  // localhost would otherwise show a broken logo; this only affects the view,
  // never the message that is sent.
  return new NextResponse(rendered.html.replaceAll(LOGO_URL, "/mcc-logo.png"), {
    headers: { "Content-Type": "text/html; charset=utf-8" }
  });
}
