"use client";

import { ArrowUp } from "lucide-react";
import { ReactNode, useEffect, useRef, useState } from "react";

export function ScrollHeader({ children }: { children: ReactNode }) {
  const [isScrolling, setIsScrolling] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const stopTimer = useRef<number | null>(null);

  useEffect(() => {
    // Scroll fires many times per second. Previously each event called setState
    // twice, re-rendering the whole nav subtree mid-scroll. Coalesce into one
    // rAF and only set state when a value actually changes.
    let frame: number | null = null;
    let scrolling = false;
    let pastThreshold = window.scrollY > 400;

    function update() {
      frame = null;

      const nextPastThreshold = window.scrollY > 400;
      if (nextPastThreshold !== pastThreshold) {
        pastThreshold = nextPastThreshold;
        setShowBackToTop(nextPastThreshold);
      }

      if (!scrolling) {
        scrolling = true;
        setIsScrolling(true);
      }

      if (stopTimer.current) window.clearTimeout(stopTimer.current);
      stopTimer.current = window.setTimeout(() => {
        scrolling = false;
        setIsScrolling(false);
      }, 1200);
    }

    function handleScroll() {
      if (frame === null) frame = window.requestAnimationFrame(update);
    }

    setShowBackToTop(pastThreshold);
    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (frame !== null) window.cancelAnimationFrame(frame);
      if (stopTimer.current) window.clearTimeout(stopTimer.current);
    };
  }, []);

  function scrollToTop() {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <>
      <header className="font-sans-ui fixed inset-x-0 top-0 z-40 text-white">
        <div
          className={`pointer-events-none absolute inset-0 border-b border-white/12 bg-charcoal/72 shadow-glass backdrop-blur-2xl transition-[opacity] duration-500 ease-out ${
            isScrolling ? "opacity-100" : "opacity-0"
          }`}
          aria-hidden="true"
        />
        <div className="relative z-10 mx-auto flex max-w-7xl items-center justify-between px-4 py-3 md:px-6">
          {children}
        </div>
      </header>

      <button
        type="button"
        onClick={scrollToTop}
        aria-label="Back to top"
        // Faded out still sits in the tab order, so a keyboard user could focus
        // an invisible button. Remove it from tabbing while hidden.
        tabIndex={showBackToTop ? 0 : -1}
        aria-hidden={!showBackToTop}
        className={`focus-ring fixed right-4 z-50 grid h-12 w-12 place-items-center rounded-full border border-white/22 bg-[linear-gradient(135deg,rgba(255,255,255,0.9),rgba(238,216,170,0.9))] text-charcoal shadow-[0_18px_48px_rgba(0,0,0,0.24),inset_0_1px_0_rgba(255,255,255,0.72)] backdrop-blur-xl transition-[opacity,transform,box-shadow] duration-300 ease-out hover:-translate-y-1 hover:shadow-[0_22px_58px_rgba(0,0,0,0.3),0_0_28px_rgba(198,161,91,0.24)] active:scale-[0.96] md:right-6 md:h-14 md:w-14 ${
          showBackToTop ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"
        } bottom-[calc(env(safe-area-inset-bottom)+1rem)] md:bottom-6`}
      >
        <ArrowUp size={20} aria-hidden="true" />
      </button>
    </>
  );
}
