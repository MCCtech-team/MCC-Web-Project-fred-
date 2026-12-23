"use client";

import { useEffect, useState } from "react";
import { readConsent, subscribeConsent, writeConsent, type ConsentRecord } from "@/lib/consent";

/**
 * The consent banner.
 *
 * `undefined` means "not read yet": the first render is server-side and has no
 * access to storage, so showing the banner there would flash it in front of
 * someone who decided months ago. It appears only once the stored choice is
 * known to be absent.
 *
 * No dismiss button: closing without choosing is the same as accepting by
 * accident of UI. There are two outcomes, and both are explicit.
 */
export function CookieConsent() {
  const [record, setRecord] = useState<ConsentRecord | null | undefined>(undefined);

  useEffect(() => {
    setRecord(readConsent());
    return subscribeConsent(setRecord);
  }, []);

  if (record !== null) return null;

  return (
    <div
      role="region"
      aria-labelledby="cookie-consent-title"
      className="fixed inset-x-0 bottom-0 z-[70] p-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] md:p-4"
    >
      <div className="mx-auto flex max-w-5xl flex-col gap-4 rounded-2xl border border-white/15 bg-charcoal/95 p-4 text-white shadow-glass backdrop-blur-xl md:flex-row md:items-center md:justify-between md:px-6 md:py-5">
        <div className="max-w-2xl">
          <h2 id="cookie-consent-title" className="font-sans-ui text-sm font-black uppercase tracking-[0.16em]">
            Cookies and tracking
          </h2>
          <p className="font-sans-ui mt-1 text-sm leading-6 text-white/75">
            Analytics, tracking pixels and other third-party tools stay switched off until you accept. The site
            works either way.
          </p>
        </div>
        <div className="grid shrink-0 grid-cols-2 gap-2 sm:flex">
          <button
            type="button"
            onClick={() => writeConsent("denied")}
            className="focus-ring min-h-11 rounded-full border border-white/30 px-5 font-sans-ui text-sm font-bold text-white transition-[background-color,transform] hover:bg-white/10 active:scale-[0.97]"
          >
            Decline
          </button>
          <button
            type="button"
            onClick={() => writeConsent("granted")}
            className="focus-ring min-h-11 rounded-full bg-ivory px-5 font-sans-ui text-sm font-bold text-charcoal transition-[background-color,transform] hover:bg-white active:scale-[0.97]"
          >
            Accept
          </button>
        </div>
      </div>
    </div>
  );
}
