import { createHash } from "crypto";

/**
 * Password policy: length first, then a breach check.
 *
 * The previous minimum was 8 characters and nothing else. Length is the only
 * rule that reliably buys entropy, and a password already in a breach corpus is
 * compromised no matter how long it is. The breach check uses the HIBP
 * k-anonymity range API: only the first five hex characters of the SHA-1 hash
 * leave the server, and the password itself never does. A network failure fails
 * open -- an outage at HIBP must not stop the owner changing a password.
 */

export const MIN_PASSWORD_LENGTH = 12;
export const MAX_PASSWORD_LENGTH = 128;

export function passwordPolicyError(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) return `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  if (password.length > MAX_PASSWORD_LENGTH) return `Use no more than ${MAX_PASSWORD_LENGTH} characters.`;
  return null;
}

export async function isBreachedPassword(password: string): Promise<boolean> {
  try {
    const digest = createHash("sha1").update(password).digest("hex").toUpperCase();
    const prefix = digest.slice(0, 5);
    const suffix = digest.slice(5);
    const response = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: { "Add-Padding": "true", "User-Agent": "mosaic-live-password-check" },
      signal: AbortSignal.timeout(2500),
      cache: "no-store"
    });
    if (!response.ok) return false;
    const body = await response.text();
    return body.split("\n").some((line) => line.split(":")[0]?.trim().toUpperCase() === suffix);
  } catch {
    return false;
  }
}

/** Policy error text, or null when the password is acceptable. */
export async function passwordProblem(password: string): Promise<string | null> {
  const policy = passwordPolicyError(password);
  if (policy) return policy;
  if (await isBreachedPassword(password)) {
    return "That password appears in a known breach. Choose a different one.";
  }
  return null;
}
