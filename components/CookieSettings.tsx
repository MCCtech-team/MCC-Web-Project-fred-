"use client";

import { clearConsent } from "@/lib/consent";

/**
 * Withdrawal, from the footer.
 *
 * Clearing the choice is what brings the banner back, so withdrawing is as easy
 * as giving: one click, in the same place on every public page.
 */
export function CookieSettings({ className = "" }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={() => clearConsent()}
      className={`focus-ring inline-flex min-h-11 items-center font-semibold text-white/80 transition-colors duration-200 hover:text-white ${className}`}
    >
      Cookie settings
    </button>
  );
}
