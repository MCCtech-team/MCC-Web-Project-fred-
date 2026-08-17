import { createHmac, timingSafeEqual } from "crypto";

/**
 * Short-lived, signed handles for the attendance name picker.
 *
 * The public lookup endpoint must never hand a member's UUID, phone or email to
 * a browser: anyone holding a live QR code can query it, and a raw UUID would be
 * replayable against other endpoints. Instead it returns one of these, which is
 * only meaningful to the check-in route, only for the gathering it was minted
 * for, and only for a few minutes.
 */

const TTL_MS = 15 * 60 * 1000;

function secret() {
  const value = process.env.SESSION_SECRET || process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  if (!value) throw new Error("SESSION_SECRET is required for attendance check-in.");
  return value;
}

function sign(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function signMemberHandle(memberId: string, sessionId: string, now = Date.now()) {
  const payload = `${memberId}.${sessionId}.${now + TTL_MS}`;
  return `${Buffer.from(payload).toString("base64url")}.${sign(payload)}`;
}

/** Returns the member id, or null for anything tampered with, expired, or minted for a different gathering. */
export function verifyMemberHandle(handle: string, sessionId: string, now = Date.now()): string | null {
  const parts = String(handle || "").split(".");
  if (parts.length !== 2) return null;
  const [encoded, signature] = parts;

  let payload = "";
  try {
    payload = Buffer.from(encoded, "base64url").toString("utf8");
  } catch {
    return null;
  }

  // Compare in constant time, and only when the lengths match — timingSafeEqual
  // throws on a length mismatch rather than returning false.
  const expected = Buffer.from(sign(payload));
  const provided = Buffer.from(signature);
  if (expected.length !== provided.length || !timingSafeEqual(expected, provided)) return null;

  const [memberId, tokenSessionId, expiresAt] = payload.split(".");
  if (!memberId || tokenSessionId !== sessionId) return null;
  if (!Number(expiresAt) || Number(expiresAt) < now) return null;
  return memberId;
}
