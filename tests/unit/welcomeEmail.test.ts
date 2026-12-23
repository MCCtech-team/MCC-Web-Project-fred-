import { describe, expect, it } from "vitest";
import { FALLBACK_CHURCH, LOGO_URL, SOCIAL_LINKS } from "@/lib/email/brand";
import { firstNameOf, renderTeamNotice, renderWelcomeEmail } from "@/lib/email/welcome";

/**
 * What these guard:
 * - a name is user input and lands inside HTML, so it is escaped, not trusted;
 * - the plain-text part is genuinely plain, because a text/plain part that
 *   contains tags is worse than no text part at all;
 * - the three forms do not share one subject line;
 * - the team notice may quote the message, the submitter's email may not.
 */

const base = {
  fullName: "Grace Lin",
  email: "grace@example.com",
  contactEmail: "info@mosaiclive.org",
  church: FALLBACK_CHURCH,
  submittedAt: "2026-10-23T02:42:00.000Z"
};

describe("renderWelcomeEmail", () => {
  it("greets by first name and gives each form its own subject", () => {
    expect(firstNameOf("  Grace   Lin ")).toBe("Grace");

    const membership = renderWelcomeEmail({ ...base, kind: "membership", profileType: "new_member" });
    const firstTimer = renderWelcomeEmail({ ...base, kind: "first_timer", preferredContactMethod: "email" });
    const visit = renderWelcomeEmail({ ...base, kind: "visit", inquiryType: "visit" });

    expect(membership.subject).toBe("Welcome to the Mosaic family");
    expect(firstTimer.subject).toBe("We're glad you joined us at MOSAIC");
    expect(visit.subject).toBe("Thank you for reaching out to MOSAIC");
    expect(new Set([membership.subject, firstTimer.subject, visit.subject]).size).toBe(3);
  });

  it("escapes a name instead of letting it into the markup", () => {
    const rendered = renderWelcomeEmail({ ...base, kind: "membership", fullName: `<img src=x onerror="alert(1)"> Grace` });
    expect(rendered.html).not.toContain("<img src=x");
    expect(rendered.html).toContain("&lt;img src=x");
    expect(rendered.text).toContain("<img src=x");
  });

  it("keeps the plain-text part free of markup", () => {
    const rendered = renderWelcomeEmail({ ...base, kind: "visit", inquiryType: "prayer" });
    expect(rendered.text).not.toMatch(/<[a-z][^>]*>/i);
    expect(rendered.text).toContain("WHAT YOU SENT");
  });

  it("carries the logo as an absolute URL and every social link", () => {
    const rendered = renderWelcomeEmail({ ...base, kind: "membership" });
    expect(rendered.html).toContain(`src="${LOGO_URL}"`);
    expect(LOGO_URL).toMatch(/^https:\/\//);
    for (const link of SOCIAL_LINKS) {
      expect(rendered.html).toContain(link.href);
      expect(rendered.text).toContain(link.href);
    }
  });

  it("never echoes the free-text message back to the submitter", () => {
    const message = "Please pray for my mother, she is in hospital.";
    const rendered = renderWelcomeEmail({ ...base, kind: "visit", inquiryType: "prayer", message } as never);
    expect(rendered.html).not.toContain("in hospital");
    expect(rendered.text).not.toContain("in hospital");
  });

  it("promises the prayer request only went to the pastoral team when one was given", () => {
    const without = renderWelcomeEmail({ ...base, kind: "first_timer" });
    const with_ = renderWelcomeEmail({ ...base, kind: "first_timer", hasPrayerRequest: true });

    expect(without.html).not.toContain("Your prayer request");
    expect(with_.html).toContain("Your prayer request");
  });

  it("marks a redirected message as a test and names the real recipient", () => {
    const rendered = renderWelcomeEmail({ ...base, kind: "membership", testRecipient: "grace@example.com" });
    expect(rendered.subject.startsWith("[Test] ")).toBe(true);
    expect(rendered.html).toContain("grace@example.com");
    expect(rendered.text).toContain("this would go to grace@example.com");
  });
});

describe("renderTeamNotice", () => {
  it("quotes what the person wrote and says whether the welcome went out", () => {
    const notice = renderTeamNotice({
      ...base,
      kind: "visit",
      inquiryType: "prayer",
      message: "Please pray for my mother.",
      recordId: "abc-123",
      welcomeSent: true
    });

    expect(notice.subject).toBe("New visit submission: Grace Lin");
    expect(notice.html).toContain("Please pray for my mother.");
    expect(notice.text).toContain("Record: abc-123");
    expect(notice.text).toContain("A welcome email was sent");
  });

  it("records that no welcome could be sent when there is no email address", () => {
    const notice = renderTeamNotice({ ...base, kind: "membership", email: undefined, welcomeSent: false });
    expect(notice.text).toContain("No welcome email was sent");
  });

  it("truncates a very long message rather than sending the whole thing", () => {
    const notice = renderTeamNotice({ ...base, kind: "visit", message: "x".repeat(5000) });
    expect(notice.html.length).toBeLessThan(120_000);
    expect(notice.html).toContain("…");
  });
});
