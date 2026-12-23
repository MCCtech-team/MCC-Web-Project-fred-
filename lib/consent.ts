/**
 * The visitor's choice about third-party tracking.
 *
 * Kept in this browser, never in the database: the decision belongs to the
 * device it was made on, and waiting on a network round trip to decide whether
 * a script may run would be both slower and a privacy problem of its own.
 *
 * Changes are broadcast as an event. The banner, the script gate and any other
 * open tab subscribe once and react when the choice changes; nothing polls.
 *
 * One key, one shape. There is no legacy key read and no migration: the old
 * value, if there ever was one, is replaced outright.
 */

export type TrackingConsent = "granted" | "denied";

export type ConsentRecord = {
  tracking: TrackingConsent;
  /** When the choice was made, kept as the record of consent. */
  decidedAt: string;
};

export const CONSENT_STORAGE_KEY = "mosaic-consent";
export const CONSENT_EVENT = "mosaic:consent-change";

/** Reads the stored JSON without trusting it. Anything unrecognised is no choice. */
export function parseConsent(raw: string | null): ConsentRecord | null {
  if (!raw) return null;

  try {
    const value = JSON.parse(raw) as Partial<ConsentRecord> | null;
    if (!value || (value.tracking !== "granted" && value.tracking !== "denied")) return null;
    if (typeof value.decidedAt !== "string" || Number.isNaN(Date.parse(value.decidedAt))) return null;
    return { tracking: value.tracking, decidedAt: value.decidedAt };
  } catch {
    return null;
  }
}

export function readConsent(): ConsentRecord | null {
  if (typeof window === "undefined") return null;
  try {
    return parseConsent(window.localStorage.getItem(CONSENT_STORAGE_KEY));
  } catch {
    // Storage can be blocked entirely (some in-app browsers). No stored choice
    // means no consent, which is the safe direction.
    return null;
  }
}

export function consentAllowsTracking(record: ConsentRecord | null = readConsent()): boolean {
  return record?.tracking === "granted";
}

export function writeConsent(tracking: TrackingConsent): ConsentRecord {
  const record: ConsentRecord = { tracking, decidedAt: new Date().toISOString() };

  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(record));
    } catch {
      // If it cannot be stored, the banner will appear again next visit and the
      // scripts will not load. Failing closed is correct.
    }
    window.dispatchEvent(new CustomEvent<ConsentRecord>(CONSENT_EVENT, { detail: record }));
  }

  return record;
}

/** Withdrawal, and how the footer's "Cookie settings" brings the banner back. */
export function clearConsent(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(CONSENT_STORAGE_KEY);
  } catch {
    // Nothing stored means nothing to remove.
  }
  window.dispatchEvent(new CustomEvent<null>(CONSENT_EVENT, { detail: null }));
}

/**
 * Fires on a choice in this tab (the custom event) and on a choice made in
 * another tab (the browser's storage event). The listener always receives the
 * value that is now stored, so it does not have to trust the event payload.
 */
export function subscribeConsent(listener: (record: ConsentRecord | null) => void): () => void {
  if (typeof window === "undefined") return () => {};

  const onChoice = () => listener(readConsent());
  const onStorage = (event: StorageEvent) => {
    // `key === null` is a full clear, which also removes this choice.
    if (event.key === CONSENT_STORAGE_KEY || event.key === null) listener(readConsent());
  };

  window.addEventListener(CONSENT_EVENT, onChoice);
  window.addEventListener("storage", onStorage);

  return () => {
    window.removeEventListener(CONSENT_EVENT, onChoice);
    window.removeEventListener("storage", onStorage);
  };
}
