/**
 * The email a person gets after a public form submission, and the quiet notice
 * the church team gets about the same submission.
 *
 * Pure functions. Everything they need arrives as an argument, so the template
 * can be rendered in a test or a preview without a database or a mail provider.
 *
 * Design notes, so the next edit keeps them:
 * - ivory page, white card, one brass hairline under the logo. That rule is
 *   the only ornament; every other surface is text and space.
 * - brass is never text (2.19:1). Ink, moss and stone carry all the meaning.
 * - no tracking pixel, no remote scripts, no web fonts: Georgia and Helvetica
 *   are already on every machine this email will reach.
 */

import { LOGO_URL, SOCIAL_LINKS, palette, type ChurchDetails } from "./brand";

export type SubmissionKind = "membership" | "first_timer" | "visit";

export type WelcomeInput = {
  kind: SubmissionKind;
  fullName: string;
  email?: string;
  phone?: string;
  whatsapp?: string;
  submittedAt?: string;
  /** Membership: existing_member | first_timer | visitor | new_member. */
  profileType?: string;
  /** First-timer: whatsapp | email | phone | none. */
  preferredContactMethod?: string;
  /** Whether a prayer request was given, so the promise about it is only made when true. */
  hasPrayerRequest?: boolean;
  /** Visit: visit | prayer | general. */
  inquiryType?: string;
  contactEmail: string;
  church: ChurchDetails;
  /** Set while mail is redirected for testing; adds a banner naming the real recipient. */
  testRecipient?: string;
};

export type TeamNoticeInput = WelcomeInput & {
  /** Free text from the form. Team notice only, never echoed to the submitter. */
  message?: string;
  prayerRequest?: string;
  recordId?: string;
  /** Whether the welcome copy was actually sent, so the notice does not imply it was. */
  welcomeSent?: boolean;
};

type Row = { label: string; value: string };
type Section = { heading: string; paragraphs: string[] };

type MailContent = {
  subject: string;
  preheader: string;
  heading: string;
  lede: string;
  panelLabel: string;
  rows: Row[];
  sections: Section[];
  closing: string;
  footer: string;
  church: ChurchDetails;
  contactEmail: string;
  testRecipient?: string;
  /** Small line above the footer, e.g. the reason for the message. */
  fineprint?: string;
};

const FONT_DISPLAY = "Georgia, 'Times New Roman', serif";
const FONT_UI = "Helvetica, Arial, sans-serif";

export function escapeHtml(value: string): string {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** One word, so "Grace Lin" is greeted as "Grace". */
export function firstNameOf(fullName: string): string {
  const first = String(fullName || "").trim().split(/\s+/)[0] || "friend";
  return first.length > 40 ? first.slice(0, 40) : first;
}

export function formatSubmittedAt(value?: string): string {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Shanghai"
  }).format(date);
}

const PROFILE_LABELS: Record<string, string> = {
  existing_member: "Existing member",
  first_timer: "First timer",
  visitor: "Visiting",
  new_member: "New member"
};

const CONTACT_LABELS: Record<string, string> = {
  whatsapp: "WhatsApp",
  email: "Email",
  phone: "Phone call",
  none: "No preference"
};

/** "on WhatsApp" keeps the product's capital; "by WhatsApp" does not read as a sentence. */
const CONTACT_PHRASES: Record<string, string> = {
  whatsapp: "on WhatsApp",
  email: "by email",
  phone: "by phone",
  none: ""
};

const INQUIRY_LABELS: Record<string, string> = {
  visit: "Planning a visit",
  prayer: "Prayer request",
  general: "General question"
};

function contentFor(input: WelcomeInput): MailContent {
  const firstName = firstNameOf(input.fullName);
  const submitted = formatSubmittedAt(input.submittedAt);
  const church = input.church;

  const contactRows: Row[] = [];
  if (input.email) contactRows.push({ label: "Email", value: input.email });
  if (input.phone) contactRows.push({ label: "Phone", value: input.phone });
  if (input.whatsapp) contactRows.push({ label: "WhatsApp", value: input.whatsapp });
  if (submitted) contactRows.push({ label: "Submitted", value: submitted });

  const base = {
    church,
    contactEmail: input.contactEmail,
    testRecipient: input.testRecipient,
    closing: "See you Sunday,\nThe MOSAIC team"
  };

  if (input.kind === "first_timer") {
    const preferred = input.preferredContactMethod ? CONTACT_PHRASES[input.preferredContactMethod] : "";
    return {
      ...base,
      subject: "We're glad you joined us at MOSAIC",
      preheader: `Your first-timer details are with the follow-up team, ${firstName}.`,
      heading: `We're glad you joined us, ${firstName}.`,
      lede: "Your details are with the follow-up team. Someone will reach out soon, the way you asked us to.",
      panelLabel: "What you sent",
      rows: [{ label: "Name", value: input.fullName }, ...contactRows],
      sections: [
        {
          heading: "What happens next",
          paragraphs: [
            preferred
              ? `Someone from the team will contact you ${preferred}. If you would rather we used a different number or address, reply to this email and tell us.`
              : "Someone from the team will contact you. If you would rather we used a different number or address, reply to this email and tell us."
          ]
        },
        ...(input.hasPrayerRequest
          ? [
              {
                heading: "Your prayer request",
                paragraphs: [
                  "It went to the pastoral team and stays with them. It is not published, and it is not shared with the wider church."
                ]
              }
            ]
          : [])
      ],
      closing: "We hope to see you again this Sunday,\nThe MOSAIC team",
      fineprint: "You are receiving this because you filled in the first-timer form at mosaiclive.org.",
      footer: "If you did not fill in that form, reply and tell us. We will remove your details."
    };
  }

  if (input.kind === "visit") {
    const reason = input.inquiryType ? INQUIRY_LABELS[input.inquiryType] : "";
    return {
      ...base,
      subject: "Thank you for reaching out to MOSAIC",
      preheader: "Your message is with the church team. Someone will reply to this address.",
      heading: `Thank you, ${firstName}.`,
      lede: "Your message is with the church team. Someone will reply to this address.",
      panelLabel: "What you sent",
      rows: [{ label: "Name", value: input.fullName }, ...(reason ? [{ label: "Reason", value: reason }] : []), ...contactRows],
      sections: [
        {
          heading: "What happens next",
          paragraphs: [
            "The team reads every message that comes in, and a person will reply to this address.",
            ...(input.inquiryType === "visit"
              ? ["We will send you directions and a little of what to expect on a Sunday. There is no dress code and no expectation that you arrive early."]
              : [])
          ]
        },
        ...(input.hasPrayerRequest
          ? [
              {
                heading: "Your prayer request",
                paragraphs: [
                  "It went to the pastoral team and stays with them. It is not published, and it is not shared with the wider church."
                ]
              }
            ]
          : [])
      ],
      closing: "Grace and peace,\nThe MOSAIC team",
      fineprint: "You are receiving this because you sent a message through mosaiclive.org.",
      footer: "If you did not send that message, reply and tell us. We will remove your details."
    };
  }

  const profile = input.profileType ? PROFILE_LABELS[input.profileType] || "Member profile" : "Member profile";
  return {
    ...base,
    subject: "Welcome to the Mosaic family",
    preheader: `Your membership details reached the church team, ${firstName}.`,
    heading: `Welcome, ${firstName}.`,
    lede: "Your membership details reached the church team. Here is what happens next.",
    panelLabel: "What you sent",
    rows: [{ label: "Profile", value: profile }, { label: "Name", value: input.fullName }, ...contactRows],
    sections: [
      {
        heading: "What happens next",
        paragraphs: [
          "Thanks for filling in the MCC Membership form, kindly expect reminders about updates and events. May God bless you as you dedicate your time to him. Shalom"
        ]
      }
    ],
    closing: "We are glad you are here,\nThe MOSAIC team",
    fineprint: "You are receiving this because you filled in the membership form at mosaiclive.org.",
    // No reply invitation on this one: it is the only message cleared for real
    // recipients, and info@mosaiclive.org has no mailbox yet, so a reply would
    // bounce. Reinstating "reply and tell us" is a one-line change once the
    // mailbox exists.
    footer: "If you did not fill in the form, consult an admin and have your records removed."
  };
}

/* ------------------------------------------------------------------ */
/* HTML                                                                */
/* ------------------------------------------------------------------ */

function paragraph(text: string, opts: { size?: number; color?: string; margin?: string; family?: string } = {}) {
  const size = opts.size ?? 17;
  const color = opts.color ?? palette.ink;
  const margin = opts.margin ?? "0 0 18px";
  const family = opts.family ?? FONT_DISPLAY;
  return `<p style="margin:${margin};font-family:${family};font-size:${size}px;line-height:1.65;color:${color};">${escapeHtml(text)}</p>`;
}

function heading(text: string) {
  return `<h2 style="margin:34px 0 10px;font-family:${FONT_DISPLAY};font-size:20px;line-height:1.35;font-weight:400;color:${palette.moss};">${escapeHtml(text)}</h2>`;
}

function label(text: string) {
  return `<span style="font-family:${FONT_UI};font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:${palette.stone};">${escapeHtml(text)}</span>`;
}

function panel(panelLabel: string, rows: Row[]) {
  const body = rows
    .map(
      (row) => `<tr>
        <td class="kv-label" style="padding:0 0 12px 0;width:118px;vertical-align:top;font-family:${FONT_UI};font-size:12px;line-height:1.5;letter-spacing:0.04em;color:${palette.stone};">${escapeHtml(row.label)}</td>
        <td class="kv-value" style="padding:0 0 12px 0;vertical-align:top;font-family:${FONT_DISPLAY};font-size:15px;line-height:1.5;color:${palette.ink};word-break:break-word;">${escapeHtml(row.value)}</td>
      </tr>`
    )
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:26px 0 4px;background:${palette.ivory};border:1px solid ${palette.smoke};border-radius:8px;">
    <tr><td style="padding:20px 22px 10px;">${label(panelLabel)}</td></tr>
    <tr><td style="padding:0 22px 10px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${body}</table>
    </td></tr>
  </table>`;
}

function churchBlock(church: ChurchDetails, contactEmail: string) {
  const row = (term: string, value: string) => `<tr>
      <td class="kv-label" style="padding:0 0 10px 0;width:92px;vertical-align:top;font-family:${FONT_UI};font-size:12px;line-height:1.6;letter-spacing:0.04em;color:${palette.stone};">${escapeHtml(term)}</td>
      <td class="kv-value" style="padding:0 0 10px 0;vertical-align:top;font-family:${FONT_DISPLAY};font-size:15px;line-height:1.6;color:${palette.ink};">${value}</td>
    </tr>`;

  return `<h2 style="margin:36px 0 12px;font-family:${FONT_DISPLAY};font-size:20px;font-weight:400;color:${palette.moss};">Find us</h2>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      ${row("Sundays", escapeHtml(church.serviceTimes))}
      ${row("Address", `${escapeHtml(church.address)}<br><span style="color:${palette.stone};">${escapeHtml(church.addressZh)}</span>`)}
      ${row("Email", `<a href="mailto:${escapeHtml(contactEmail)}" style="color:${palette.moss};text-decoration:underline;">${escapeHtml(contactEmail)}</a>`)}
    </table>`;
}

function socialBlock() {
  const links = SOCIAL_LINKS.map(
    (link) =>
      `<a href="${escapeHtml(link.href)}" style="font-family:${FONT_DISPLAY};font-size:16px;color:${palette.moss};text-decoration:underline;">${escapeHtml(link.label)}</a>`
  ).join(`<span style="color:${palette.brass};">&nbsp;&middot;&nbsp;</span>`);

  return `<h2 style="margin:36px 0 10px;font-family:${FONT_DISPLAY};font-size:20px;font-weight:400;color:${palette.moss};">Between Sundays</h2>
    ${paragraph("Stay connected, kindly follow us on social media.", { size: 16 })}
    <p style="margin:0 0 6px;">${links}</p>`;
}

function testBanner(testRecipient: string) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#fdf6e6;border-bottom:1px solid ${palette.brass};">
    <tr><td style="padding:12px 22px;font-family:${FONT_UI};font-size:12px;line-height:1.5;color:${palette.ink};">
      Test message. In normal operation this would go to <strong>${escapeHtml(testRecipient)}</strong>.
    </td></tr>
  </table>`;
}

export function renderWelcomeEmail(input: WelcomeInput): { subject: string; html: string; text: string } {
  const content = contentFor(input);
  const subject = content.testRecipient ? `[Test] ${content.subject}` : content.subject;
  return { subject, html: renderHtml(content), text: renderText(content) };
}

function renderHtml(content: MailContent): string {
  const sections = content.sections
    .map(
      (section) =>
        heading(section.heading) + section.paragraphs.map((text) => paragraph(text)).join("")
    )
    .join("");

  const closing = content.closing
    .split("\n")
    .map(
      (line) =>
        `<div style="font-family:${FONT_DISPLAY};font-size:16px;line-height:1.7;color:${palette.ink};">${escapeHtml(line)}</div>`
    )
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
<title>${escapeHtml(content.subject)}</title>
<style>
  @media only screen and (max-width:480px){
    .pad{padding-left:24px !important;padding-right:24px !important;}
    /* A 118px label column leaves an email address three characters wide.
       On a phone the label sits above its value instead. */
    .kv-label{display:block !important;width:auto !important;padding:0 0 2px 0 !important;}
    .kv-value{display:block !important;padding:0 0 14px 0 !important;}
  }
</style>
</head>
<body style="margin:0;padding:0;background:${palette.ivory};">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;color:${palette.ivory};">${escapeHtml(content.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${palette.ivory};">
  <tr><td align="center" style="padding:32px 16px 40px;">
    <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:${palette.white};border:1px solid ${palette.smoke};border-radius:12px;overflow:hidden;">
      ${content.testRecipient ? `<tr><td>${testBanner(content.testRecipient)}</td></tr>` : ""}
      <tr><td class="pad" style="padding:34px 40px 0;">
        <img src="${LOGO_URL}" width="200" height="75" alt="MOSAIC Christian Community" style="display:block;border:0;outline:none;text-decoration:none;width:200px;height:auto;">
      </td></tr>
      <tr><td class="pad" style="padding:22px 40px 0;">
        <div style="height:1px;background:${palette.brass};line-height:1px;font-size:0;">&nbsp;</div>
      </td></tr>
      <tr><td class="pad" style="padding:30px 40px 0;">
        <h1 style="margin:0 0 14px;font-family:${FONT_DISPLAY};font-size:30px;line-height:1.25;font-weight:400;letter-spacing:-0.01em;color:${palette.moss};">${escapeHtml(content.heading)}</h1>
        ${paragraph(content.lede)}
        ${panel(content.panelLabel, content.rows)}
        ${sections}
        <div style="margin:30px 0 4px;">${closing}</div>
        ${churchBlock(content.church, content.contactEmail)}
        ${socialBlock()}
      </td></tr>
      <tr><td class="pad" style="padding:34px 40px 36px;">
        <div style="height:1px;background:${palette.smoke};line-height:1px;font-size:0;margin-bottom:18px;">&nbsp;</div>
        ${content.fineprint ? `<p style="margin:0 0 6px;font-family:${FONT_UI};font-size:13px;line-height:1.6;color:${palette.stone};">${escapeHtml(content.fineprint)}</p>` : ""}
        <p style="margin:0;font-family:${FONT_UI};font-size:13px;line-height:1.6;color:${palette.stone};">${escapeHtml(content.footer)}</p>
      </td></tr>
    </table>
    <p style="margin:18px 0 0;font-family:${FONT_UI};font-size:12px;line-height:1.6;color:${palette.stone};">MOSAIC Christian Community &middot; ${escapeHtml(content.church.location)}</p>
  </td></tr>
</table>
</body>
</html>`;
}

function renderText(content: MailContent): string {
  const lines: string[] = [];
  if (content.testRecipient) lines.push(`[Test message: this would go to ${content.testRecipient}]`, "");
  lines.push(content.heading, "", content.lede, "", content.panelLabel.toUpperCase());
  for (const row of content.rows) lines.push(`${row.label}: ${row.value}`);
  for (const section of content.sections) {
    lines.push("", section.heading.toUpperCase());
    for (const text of section.paragraphs) lines.push(text);
  }
  lines.push("", ...content.closing.split("\n"), "");
  lines.push("FIND US", `Sundays: ${content.church.serviceTimes}`, `Address: ${content.church.address}`, `         ${content.church.addressZh}`, `Email: ${content.contactEmail}`);
  lines.push("", "BETWEEN SUNDAYS", "Stay connected, kindly follow us on social media.");
  for (const link of SOCIAL_LINKS) lines.push(`${link.label}: ${link.href}`);
  lines.push("");
  if (content.fineprint) lines.push(content.fineprint);
  lines.push(content.footer, "", `MOSAIC Christian Community · ${content.church.location}`);
  return lines.join("\n");
}

/* ------------------------------------------------------------------ */
/* Team notice                                                         */
/* ------------------------------------------------------------------ */

const KIND_LABELS: Record<SubmissionKind, string> = {
  membership: "membership",
  first_timer: "first-timer",
  visit: "visit"
};

function truncate(value: string, max = 1200): string {
  const text = String(value || "").trim();
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

/**
 * The internal copy. Deliberately plainer than the welcome email: the team has
 * one question, which is who to follow up with, and everything else is context.
 */
export function renderTeamNotice(input: TeamNoticeInput): { subject: string; html: string; text: string } {
  const kind = KIND_LABELS[input.kind];
  const submitted = formatSubmittedAt(input.submittedAt);
  const rows: Row[] = [{ label: "Name", value: input.fullName }];
  if (input.email) rows.push({ label: "Email", value: input.email });
  if (input.phone) rows.push({ label: "Phone", value: input.phone });
  if (input.whatsapp) rows.push({ label: "WhatsApp", value: input.whatsapp });
  if (input.kind === "visit" && input.inquiryType) rows.push({ label: "Reason", value: INQUIRY_LABELS[input.inquiryType] || input.inquiryType });
  if (input.kind === "first_timer" && input.preferredContactMethod)
    rows.push({ label: "Contact by", value: CONTACT_LABELS[input.preferredContactMethod] || input.preferredContactMethod });
  if (submitted) rows.push({ label: "Submitted", value: submitted });
  if (input.recordId) rows.push({ label: "Record", value: input.recordId });

  const freeText: string[] = [];
  if (input.message) freeText.push(`Message:\n${truncate(input.message)}`);
  if (input.prayerRequest) freeText.push(`Prayer request:\n${truncate(input.prayerRequest)}`);

  const subject = `New ${kind} submission: ${input.fullName}`;

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>${escapeHtml(subject)}</title>
<style>@media only screen and (max-width:480px){.pad{padding-left:24px !important;padding-right:24px !important;}.kv-label{display:block !important;width:auto !important;padding:0 0 2px 0 !important;}.kv-value{display:block !important;padding:0 0 14px 0 !important;}}</style>
</head>
<body style="margin:0;padding:0;background:${palette.ivory};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${palette.ivory};">
  <tr><td align="center" style="padding:28px 16px 36px;">
    <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:${palette.white};border:1px solid ${palette.smoke};border-radius:12px;">
      <tr><td class="pad" style="padding:28px 32px 0;">
        <img src="${LOGO_URL}" width="150" height="56" alt="MOSAIC Christian Community" style="display:block;border:0;width:150px;height:auto;">
      </td></tr>
      <tr><td class="pad" style="padding:18px 32px 0;"><div style="height:1px;background:${palette.brass};line-height:1px;font-size:0;">&nbsp;</div></td></tr>
      <tr><td class="pad" style="padding:24px 32px 0;">
        <h1 style="margin:0 0 6px;font-family:${FONT_DISPLAY};font-size:24px;line-height:1.3;font-weight:400;color:${palette.moss};">New ${escapeHtml(kind)} submission</h1>
        <p style="margin:0 0 4px;font-family:${FONT_UI};font-size:13px;line-height:1.6;color:${palette.stone};">${escapeHtml(
          input.welcomeSent === false
            ? "No welcome email was sent: this person did not leave an email address."
            : "A welcome email was sent to this person."
        )}</p>
        ${panel("Details", rows)}
        ${
          freeText.length
            ? `<h2 style="margin:26px 0 8px;font-family:${FONT_DISPLAY};font-size:18px;font-weight:400;color:${palette.moss};">In their words</h2>
               ${freeText
                 .map(
                   (block) =>
                     `<p style="margin:0 0 14px;font-family:${FONT_DISPLAY};font-size:15px;line-height:1.65;color:${palette.ink};white-space:pre-wrap;">${escapeHtml(block)}</p>`
                 )
                 .join("")}`
            : ""
        }
        <p style="margin:24px 0 0;font-family:${FONT_UI};font-size:14px;line-height:1.6;">
          <a href="${escapeHtml(`${process.env.NEXT_PUBLIC_SITE_URL || "https://www.mosaiclive.org"}/admin`)}" style="color:${palette.moss};text-decoration:underline;">Open the admin dashboard</a>
        </p>
      </td></tr>
      <tr><td class="pad" style="padding:26px 32px 30px;">
        <div style="height:1px;background:${palette.smoke};line-height:1px;font-size:0;margin-bottom:14px;">&nbsp;</div>
        <p style="margin:0;font-family:${FONT_UI};font-size:12px;line-height:1.6;color:${palette.stone};">Sent automatically by mosaiclive.org. Reply to this email to write to the person who submitted the form.</p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`;

  const text = [
    `New ${kind} submission`,
    input.welcomeSent === false ? "No welcome email was sent: this person did not leave an email address." : "A welcome email was sent to this person.",
    "",
    ...rows.map((row) => `${row.label}: ${row.value}`),
    ...(freeText.length ? ["", ...freeText] : []),
    "",
    `Admin: ${process.env.NEXT_PUBLIC_SITE_URL || "https://www.mosaiclive.org"}/admin`,
    "",
    "Sent automatically by mosaiclive.org."
  ].join("\n");

  return { subject, html, text };
}
