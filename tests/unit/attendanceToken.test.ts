import { beforeAll, describe, expect, it } from "vitest";
import { KIOSK_SCOPE, signMemberHandle, verifyMemberHandle } from "@/lib/attendanceToken";

beforeAll(() => {
  process.env.SESSION_SECRET = "test-secret-for-attendance-handles";
});

const MEMBER = "11111111-1111-4111-8111-111111111111";
const SESSION = "22222222-2222-4222-8222-222222222222";

describe("member handles", () => {
  it("round-trips within its scope", () => {
    expect(verifyMemberHandle(signMemberHandle(MEMBER, SESSION), SESSION)).toBe(MEMBER);
  });

  it("carries no readable member id, not even base64-decoded", () => {
    // The whole point: this string is handed to a public browser. The first
    // version of this module base64url-encoded the payload and signed it, so
    // the id could not be forged but could be read by anyone who pasted the
    // handle into a decoder -- a stable identifier for one person, in public.
    const handle = signMemberHandle(MEMBER, SESSION);
    expect(handle).not.toContain(MEMBER);
    for (const part of handle.split(".")) {
      const decoded = Buffer.from(part, "base64url").toString("utf8");
      expect(decoded).not.toContain(MEMBER);
      // Not even the first block of the UUID, which would be enough to
      // correlate one person's rows across responses.
      expect(decoded).not.toContain(MEMBER.slice(0, 8));
    }
  });

  it("mints a different handle every time for the same member", () => {
    // A deterministic handle is itself a stable identifier: two responses
    // carrying the same string tell an observer they are the same person.
    expect(signMemberHandle(MEMBER, SESSION)).not.toBe(signMemberHandle(MEMBER, SESSION));
  });

  it("refuses a handle minted for a different gathering", () => {
    const handle = signMemberHandle(MEMBER, SESSION);
    expect(verifyMemberHandle(handle, "33333333-3333-4333-8333-333333333333")).toBeNull();
  });

  it("refuses an expired handle", () => {
    const twentyMinutesAgo = Date.now() - 20 * 60 * 1000;
    const handle = signMemberHandle(MEMBER, SESSION, twentyMinutesAgo);
    expect(verifyMemberHandle(handle, SESSION)).toBeNull();
  });

  it("accepts a handle that has not quite expired", () => {
    const tenMinutesAgo = Date.now() - 10 * 60 * 1000;
    expect(verifyMemberHandle(signMemberHandle(MEMBER, SESSION, tenMinutesAgo), SESSION)).toBe(MEMBER);
  });

  /**
   * Tamper with the BYTES, not with the base64 text.
   *
   * These used to flip the last base64url character. That is not reliably a
   * change at all: a 16-byte auth tag encodes to 22 characters and the final
   * one carries only two significant bits, so several different characters
   * decode to the identical buffer. Measured at 24% -- roughly one run in four
   * "tampered" with nothing, verification correctly succeeded, and the test
   * failed for a reason that had nothing to do with the code under test.
   */
  function flipByte(part: string, index = 0) {
    const bytes = Buffer.from(part, "base64url");
    bytes[index] ^= 0xff;
    return bytes.toString("base64url");
  }

  it("refuses a tampered auth tag", () => {
    const [iv, tag, payload] = signMemberHandle(MEMBER, SESSION).split(".");
    expect(verifyMemberHandle(`${iv}.${flipByte(tag)}.${payload}`, SESSION)).toBeNull();
  });

  it("refuses a tampered ciphertext", () => {
    const [iv, tag, payload] = signMemberHandle(MEMBER, SESSION).split(".");
    expect(verifyMemberHandle(`${iv}.${tag}.${flipByte(payload)}`, SESSION)).toBeNull();
  });

  it("tampering actually changes the bytes", () => {
    // Guards the guard: if flipByte ever became a no-op the two tests above
    // would pass while asserting nothing.
    const [, tag] = signMemberHandle(MEMBER, SESSION).split(".");
    expect(Buffer.from(flipByte(tag), "base64url").equals(Buffer.from(tag, "base64url"))).toBe(false);
  });

  it("refuses a swapped nonce", () => {
    const mine = signMemberHandle(MEMBER, SESSION).split(".");
    const theirs = signMemberHandle("99999999-9999-4999-8999-999999999999", SESSION).split(".");
    expect(verifyMemberHandle(`${theirs[0]}.${mine[1]}.${mine[2]}`, SESSION)).toBeNull();
  });

  it("refuses malformed input without throwing", () => {
    // Decryption throws on a bad tag rather than returning false, so every one
    // of these has to be caught before it escapes.
    for (const bad of ["", ".", "a", "a.b", "a.b.c", "!!!.???.@@@", "x".repeat(400), "a.b.c.d"]) {
      expect(verifyMemberHandle(bad, SESSION)).toBeNull();
    }
  });

  it("scopes kiosk handles to the kiosk, not to a gathering", () => {
    // At search time on the permanent kiosk the gathering does not exist yet,
    // so there is no session id to bind to.
    const handle = signMemberHandle(MEMBER, KIOSK_SCOPE);
    expect(verifyMemberHandle(handle, KIOSK_SCOPE)).toBe(MEMBER);
    expect(verifyMemberHandle(handle, SESSION)).toBeNull();
  });
});
