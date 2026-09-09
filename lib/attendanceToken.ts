import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";

/**
 * Short-lived, opaque handles for the attendance name picker.
 *
 * The public lookup endpoint must never hand a member's UUID, phone or email to
 * a browser: anyone holding a live QR code can query it, and a raw UUID is a
 * stable identifier that lets an observer follow one person across responses.
 * Instead it returns one of these, which is only meaningful to the check-in
 * route, only for the scope it was minted for, and only for a few minutes.
 *
 * Encrypted, not merely signed. The first version of this was
 * base64url(payload) + "." + hmac(payload), which cannot be forged -- but
 * base64url is an encoding, not a secret, so the member id was readable by
 * anyone who pasted the handle into a decoder. The module claimed no id crossed
 * the boundary while every id crossed it in plain sight. AES-256-GCM makes that
 * claim true: the ciphertext reveals nothing, and the auth tag still rejects
 * anything tampered with.
 */

const TTL_MS = 15 * 60 * 1000;
const IV_BYTES = 12;

/**
 * The scope a handle from the permanent kiosk is minted against.
 *
 * Session-scoped handles cannot work there: the kiosk's QR never changes and
 * the gathering it belongs to does not exist until someone actually checks in,
 * so there is no session id at search time. Binding to a fixed scope keeps the
 * two properties that matter -- the handle carries no readable member id, and
 * it cannot be forged -- and gives up only the ability to stop someone replaying
 * their OWN handle against a different gathering within fifteen minutes. That is
 * not an attack: they could reach the same result by typing their name again.
 */
export const KIOSK_SCOPE = "kiosk";

function secret() {
  const value = process.env.SESSION_SECRET || process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  if (!value) throw new Error("SESSION_SECRET is required for attendance check-in.");
  return value;
}

/**
 * A 32-byte key from whatever length the deployment's secret happens to be.
 *
 * Domain-separated by the label, so a handle key can never coincide with a key
 * derived from the same secret for anything else.
 */
function key() {
  return createHash("sha256").update(`attendance-handle:${secret()}`).digest();
}

/**
 * Mint a handle for one member, bound to one scope.
 *
 * `now` is injectable so expiry can be tested without waiting fifteen minutes.
 */
export function signMemberHandle(memberId: string, scope: string, now = Date.now()) {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  // The scope goes in as additional authenticated data rather than into the
  // ciphertext: it is checked on the way out, and binding it here means a
  // handle minted for one gathering cannot be replayed against another even
  // though the scope itself is never stored in the token.
  cipher.setAAD(Buffer.from(scope));
  const payload = Buffer.concat([
    cipher.update(`${memberId}.${now + TTL_MS}`, "utf8"),
    cipher.final()
  ]);
  return [iv, cipher.getAuthTag(), payload].map((part) => part.toString("base64url")).join(".");
}

/**
 * The member id, or null for anything tampered with, expired, or minted for a
 * different scope.
 *
 * Every failure returns null and none of them is distinguishable from another,
 * so nothing here confirms whether a given handle was ever valid.
 */
export function verifyMemberHandle(handle: string, scope: string, now = Date.now()): string | null {
  const parts = String(handle || "").split(".");
  if (parts.length !== 3) return null;

  try {
    const [iv, tag, payload] = parts.map((part) => Buffer.from(part, "base64url"));
    if (iv.length !== IV_BYTES || tag.length !== 16 || !payload.length) return null;

    const decipher = createDecipheriv("aes-256-gcm", key(), iv);
    decipher.setAAD(Buffer.from(scope));
    // Wrong key, wrong scope, or a single flipped bit anywhere: final() throws.
    decipher.setAuthTag(tag);
    const plain = Buffer.concat([decipher.update(payload), decipher.final()]).toString("utf8");

    const separator = plain.lastIndexOf(".");
    if (separator <= 0) return null;
    const memberId = plain.slice(0, separator);
    const expiresAt = Number(plain.slice(separator + 1));
    if (!memberId || !Number.isFinite(expiresAt) || expiresAt < now) return null;
    return memberId;
  } catch {
    return null;
  }
}
