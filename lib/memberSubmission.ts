/**
 * Pure helpers for a public membership submission.
 *
 * Kept out of lib/store.ts so the duplicate rule can be tested without a
 * database, and so the one behaviour that must not regress has a name:
 * a repeat submission is still stored and marked, never collapsed into the
 * existing member. A collapsed submission is invisible in the Members list
 * while the page says it was received.
 */

import type { Member } from "./types";

export type SubmissionIdentity = {
  email?: string;
  phone?: string;
  whatsapp?: string;
};

/** Whitespace only. A number typed as "+231 88 894 2215" and "+231888942215" is the same number. */
export function compactPhone(value: string): string {
  return String(value || "").replace(/\s+/g, "");
}

/**
 * The member this submission appears to repeat, or undefined.
 *
 * Email is compared case-insensitively. Both numbers are checked, because a
 * returning member sometimes gives only a WhatsApp number.
 */
export function findDuplicateMember(
  members: Member[],
  input: SubmissionIdentity
): Member | undefined {
  const email = String(input.email || "").trim().toLowerCase();
  const submitted = [input.phone || "", input.whatsapp || ""]
    .filter(Boolean)
    .map(compactPhone);

  return members.find(
    (member) =>
      (Boolean(email) && member.email.toLowerCase() === email) ||
      (Boolean(member.phone) && submitted.includes(compactPhone(member.phone)))
  );
}

/**
 * The note written onto the new row. The existing member's id is enough for
 * staff to find them; copying their name, phone or email into a second record
 * is exactly the kind of duplication this note exists to resolve.
 */
export function duplicateNote(memberId: string, date: string): string {
  return `Possible duplicate of member ${memberId}. Submitted again on ${date}.`;
}
