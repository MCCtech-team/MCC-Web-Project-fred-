/**
 * One HTTPS call to Resend. No SDK.
 *
 * The SDK would add a dependency for a single POST, and this project's
 * dependency list is small on purpose. What matters here is that the function
 * never throws and never puts the API key, or a recipient address, into a log.
 */

import { emailApiKey, mailFrom, replyTo } from "./config";

export type SendResult = { ok: true; id: string } | { ok: false; error: string };

const ENDPOINT = "https://api.resend.com/emails";
const TIMEOUT_MS = 8000;

export async function sendEmail(input: {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}): Promise<SendResult> {
  const key = emailApiKey();
  if (!key) return { ok: false, error: "Email is not configured." };

  const to = String(input.to || "").trim();
  if (!to) return { ok: false, error: "No recipient address." };

  try {
    const response = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: mailFrom(),
        to: [to],
        reply_to: input.replyTo || replyTo(),
        subject: input.subject,
        html: input.html,
        text: input.text
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS)
    });

    if (!response.ok) {
      // The provider's message is the useful part ("domain is not verified",
      // "rate limit exceeded"), but it can echo an address, so it is logged in
      // short form and never returned to the caller.
      const detail = await response.text().catch(() => "");
      console.error(`[email] provider rejected the message (${response.status}): ${detail.slice(0, 200)}`);
      return { ok: false, error: `Send failed (${response.status}).` };
    }

    const body = (await response.json().catch(() => ({}))) as { id?: unknown };
    return { ok: true, id: String(body.id || "") };
  } catch (error) {
    const name = error instanceof Error ? error.name : "UnknownError";
    // A timeout is worth distinguishing from a refused connection, because the
    // first may have been accepted anyway.
    console.error(`[email] send failed: ${name}`);
    return { ok: false, error: name === "TimeoutError" ? "Send timed out." : "Send failed." };
  }
}
