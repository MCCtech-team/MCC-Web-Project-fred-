import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FALLBACK_CHURCH } from "@/lib/email/brand";

/**
 * The routing around the templates: who gets a message, who does not, and what
 * happens when the provider refuses one.
 *
 * The provider, the database and the settings read are all replaced. What is
 * left is the decision logic that decides whether a person hears from the
 * church at all, which is exactly the part that fails silently.
 */

type SendCall = { to: string; subject: string; html: string; text: string };
const sendEmail = vi.fn(async (_input: SendCall): Promise<{ ok: boolean; id?: string; error?: string }> => ({ ok: true, id: "test" }));
const logCommunication = vi.fn(async (_input: Record<string, unknown>) => ({}));

vi.mock("@/lib/email/churchDetails", () => ({ getChurchDetails: async () => FALLBACK_CHURCH }));
vi.mock("@/lib/email/send", () => ({ sendEmail: (input: SendCall) => sendEmail(input) }));
vi.mock("@/lib/communication", () => ({
  logCommunication: (input: Record<string, unknown>) => logCommunication(input)
}));

const { sendSubmissionEmails } = await import("@/lib/email/afterSubmit");

const person = {
  kind: "membership" as const,
  recordId: "member-1",
  fullName: "Grace Lin",
  email: "grace@example.com",
  phone: "+86 138 0000 0000",
  submittedAt: "2026-10-23T02:42:00.000Z"
};

beforeEach(() => {
  sendEmail.mockClear();
  logCommunication.mockClear();
  process.env.RESEND_API_KEY = "test-key";
  process.env.MAIL_ENABLED = "true";
  delete process.env.MAIL_TEST_REDIRECT;
  process.env.TEAM_NOTIFICATION_EMAIL = "team@mosaiclive.org";
  delete process.env.MAIL_REPLY_TO;
});

afterEach(() => {
  delete process.env.RESEND_API_KEY;
});

describe("sendSubmissionEmails", () => {
  it("sends the welcome to the person and the notice to the team", async () => {
    await sendSubmissionEmails(person);

    expect(sendEmail).toHaveBeenCalledTimes(2);
    expect(sendEmail.mock.calls[0][0]).toMatchObject({ to: "grace@example.com", subject: "Welcome to the Mosaic family" });
    expect(sendEmail.mock.calls[1][0]).toMatchObject({ to: "team@mosaiclive.org", subject: "New membership submission: Grace Lin" });
    expect(logCommunication).toHaveBeenCalledTimes(2);
    expect(logCommunication.mock.calls.every(([entry]) => entry.status === "sent")).toBe(true);
  });

  it("still tells the team when there is no email address to reply to", async () => {
    await sendSubmissionEmails({ ...person, email: undefined });

    expect(sendEmail).toHaveBeenCalledTimes(1);
    const [notice] = sendEmail.mock.calls[0];
    expect(notice.to).toBe("team@mosaiclive.org");
    expect(String((sendEmail.mock.calls[0][0] as { text?: string }).text)).toContain("No welcome email was sent");
  });

  it("keeps the approved membership welcome on the real address while a redirect is set", async () => {
    process.env.MAIL_TEST_REDIRECT = "owner@example.com";
    await sendSubmissionEmails(person);

    // The person gets the real message; the internal notice stays on the
    // redirect, because the team inbox has never been part of the approval.
    expect(sendEmail.mock.calls.map(([input]) => input.to)).toEqual(["grace@example.com", "owner@example.com"]);
    expect(sendEmail.mock.calls[0][0].subject.startsWith("[Test] ")).toBe(false);
    expect(sendEmail.mock.calls[0][0].html).not.toContain("Test message.");
  });

  it("still redirects the templates that were not approved", async () => {
    process.env.MAIL_TEST_REDIRECT = "owner@example.com";
    await sendSubmissionEmails({ ...person, kind: "first_timer" });

    expect(sendEmail.mock.calls.map(([input]) => input.to)).toEqual(["owner@example.com", "owner@example.com"]);
    expect(sendEmail.mock.calls[0][0].subject.startsWith("[Test] ")).toBe(true);
  });

  it("does nothing at all when mail is switched off", async () => {
    process.env.MAIL_ENABLED = "false";
    await sendSubmissionEmails(person);

    expect(sendEmail).not.toHaveBeenCalled();
    expect(logCommunication).not.toHaveBeenCalled();
  });

  it("records a failed send without throwing at the caller", async () => {
    sendEmail.mockResolvedValueOnce({ ok: false, error: "Send failed (422)." });

    await expect(sendSubmissionEmails(person)).resolves.toBeUndefined();
    expect(logCommunication.mock.calls[0][0].status).toBe("failed");
    // The team notice is still attempted after the welcome fails.
    expect(sendEmail).toHaveBeenCalledTimes(2);
  });
});
