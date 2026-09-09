/**
 * Masking for the public check-in kiosk.
 *
 * The kiosk is reachable by anyone who can photograph a QR code on a church
 * wall, so its search results are effectively public. Showing full names there
 * would turn the membership roster into a directory that any passer-by could
 * page through two letters at a time. Masked results still let a member
 * recognise themselves -- you know your own name -- while giving a stranger
 * nothing worth harvesting.
 *
 * Pure functions with no I/O, so they are cheap to test exhaustively. There is
 * one rule in one place on purpose: the previous masking lived inline in
 * lib/store.ts, applied only to phone numbers, and only when two members
 * happened to share a name.
 */

/**
 * Characters of each name part left visible.
 *
 * Four, because that is what the church asked for and it is the point at which
 * a member still recognises their own row at a glance. It follows that any part
 * of four characters or fewer is shown in full -- there is nothing left to hide
 * once four are kept -- so short given names like "Wei" or "Ming" are not
 * protected by this. The four-digit phone tail is what distinguishes those
 * rows, and the confirmation dialog is what stops the wrong one being tapped.
 */
const VISIBLE = 4;

/**
 * `"Frederick Johnson"` -> `"Fred***** John***"`.
 *
 * Each whitespace-separated part is masked independently, so the shape of the
 * whole name survives: someone scanning the list can still tell a two-part name
 * from a three-part one, and can still count the letters they expect. The
 * replacement is 1:1 with the hidden characters rather than a fixed run of
 * asterisks, because a fixed run would make every long name look identical.
 */
export function maskName(value: string): string {
  return String(value || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => {
      if (part.length <= VISIBLE) return part;
      return part.slice(0, VISIBLE) + "*".repeat(part.length - VISIBLE);
    })
    .join(" ");
}

/**
 * The last four digits of a phone number, or `""` when there are not four.
 *
 * Returned as bare digits with no separator so the caller decides the
 * presentation. Non-digits are stripped first: `"+86 138 0000 1234"` and
 * `"8613800001234"` must produce the same tail, or the same person's row would
 * look different depending on how their number was typed in.
 */
export function maskPhoneTail(value: string): string {
  const digits = String(value || "").replace(/\D/g, "");
  return digits.length >= 4 ? digits.slice(-4) : "";
}

/** The one shape the kiosk is allowed to send to a browser. */
export type MaskedPerson = {
  /** Signed, short-lived, and meaningless outside the check-in route. */
  handle: string;
  maskedName: string;
  /** Last four digits, or "" -- never the full number. */
  phoneTail: string;
};
