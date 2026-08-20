"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";

const IDLE_MS = 2000;

/**
 * A floating back control, bottom-left, that fades out when nothing is happening.
 *
 * The site had no back control anywhere. On a phone that left the secondary
 * pages with no navigation at all: the header nav is `lg:flex`, so below 1024px
 * only the logo was clickable, and a visitor's only route out was the browser's
 * own chrome -- which an in-app browser such as WeChat's may not show.
 *
 * Bottom-LEFT because the Q&A launcher and the back-to-top control both live on
 * the right; three floating controls in one corner would fight on a phone.
 *
 * The fallback is not decoration. Several of these pages are reached by scanning
 * a QR code in the building, which opens a fresh tab with no history, so
 * `router.back()` would take the visitor out of the site entirely. With no
 * in-app history to return to, this navigates to `fallbackHref` instead.
 */
export function BackButton({ fallbackHref = "/" }: { fallbackHref?: string }) {
  const router = useRouter();
  const [hasHistory, setHasHistory] = useState(false);
  const [visible, setVisible] = useState(true);
  const idleTimer = useRef<number | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    // Client-only: history is unavailable while rendering on the server, and
    // guessing either way would flash the wrong destination.
    setHasHistory(window.history.length > 1);
  }, []);

  const wake = useCallback(() => {
    setVisible(true);
    if (idleTimer.current) window.clearTimeout(idleTimer.current);
    idleTimer.current = window.setTimeout(() => {
      // Never fade out from under a keyboard user who has it focused.
      if (document.activeElement === buttonRef.current) return;
      setVisible(false);
    }, IDLE_MS);
  }, []);

  useEffect(() => {
    wake();
    const events: Array<keyof WindowEventMap> = ["scroll", "pointermove", "pointerdown", "touchstart", "keydown"];
    events.forEach((event) => window.addEventListener(event, wake, { passive: true }));
    return () => {
      events.forEach((event) => window.removeEventListener(event, wake));
      if (idleTimer.current) window.clearTimeout(idleTimer.current);
    };
  }, [wake]);

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={() => {
        if (hasHistory) router.back();
        else router.push(fallbackHref);
      }}
      onFocus={wake}
      aria-label="Go back"
      className={`focus-ring fixed left-4 z-40 grid h-12 w-12 place-items-center rounded-full border border-white/22 bg-[linear-gradient(135deg,rgba(255,255,255,0.9),rgba(238,216,170,0.9))] text-charcoal shadow-[0_18px_48px_rgba(0,0,0,0.24),inset_0_1px_0_rgba(255,255,255,0.72)] backdrop-blur-xl transition-[opacity,transform,box-shadow] duration-300 ease-house hover:-translate-y-1 hover:shadow-[0_22px_58px_rgba(0,0,0,0.3),0_0_28px_rgba(198,161,91,0.24)] active:scale-[0.96] md:left-6 md:h-14 md:w-14 ${
        visible ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"
      } bottom-[calc(env(safe-area-inset-bottom)+1rem)] md:bottom-6`}
    >
      <ChevronLeft size={22} aria-hidden="true" />
    </button>
  );
}
