"use client";

import { FormEvent, memo, useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { MessageCircleQuestion, Send, X } from "lucide-react";

/**
 * Floating "Q&A" launcher, bottom-left.
 *
 * The assistant used to be a wide bar inside the homepage hero, with three
 * quick-action buttons under it. That took the whole lower half of the first
 * screen and pushed the church's own welcome up out of the way. As a launcher it
 * is available on every page instead of just the homepage, and the hero is left
 * to say what the church is.
 *
 * Bottom-right, sitting directly above the ScrollHeader's back-to-top control
 * rather than on top of it: that button is `fixed right-4 bottom-4` (right-6 /
 * bottom-6 from md) and 48-56px across, so the offsets below clear it with a
 * gap. Both controls share the same right edge so they read as one stack.
 *
 * The ask/answer behaviour, the API contract and the copy are unchanged from
 * PublicChat -- only the shell around them is different.
 */

const defaultPrompt = "Ask about services, departments, or visiting Mosaic Live.";
type ChatCta = { label: string; href: string };

export function FloatingChat({ prompt = defaultPrompt }: { prompt?: string }) {
  const prefersReducedMotion = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [answer, setAnswer] = useState("");
  const [ctas, setCtas] = useState<ChatCta[]>([]);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const launcherRef = useRef<HTMLButtonElement | null>(null);

  // Escape closes, and focus returns to the launcher rather than being dropped
  // at the top of the document -- same handling as components/members/Modal.tsx
  // and AdminSidebar's drawer.
  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        launcherRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const ask = useCallback(async function ask(trimmed: string) {
    if (!trimmed) return;
    setLoading(true);
    setAnswer("");
    setCtas([]);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: trimmed })
      });

      // An error response is often HTML, not JSON, so check before parsing.
      if (!response.ok) {
        let message = "";
        try {
          const errorBody = await response.json();
          message = typeof errorBody?.error === "string" ? errorBody.error : "";
        } catch {
          message = "";
        }
        setAnswer(message || "The service desk is unavailable right now. Please try again, or leave a note on the visit page.");
        setCtas([{ label: "Speak to church admin", href: "/visit" }]);
        return;
      }

      const data = await response.json();
      setAnswer(data.answer || data.error || "I could not answer that yet.");
      setCtas(Array.isArray(data.ctas) ? data.ctas.slice(0, 3) : []);
    } catch {
      // Network drop, offline, aborted request. Without this the widget stays
      // stuck on "listening" forever and rejects every later question.
      setAnswer("I could not reach the church service desk. Check your connection and try again.");
      setCtas([{ label: "Speak to church admin", href: "/visit" }]);
    } finally {
      setLoading(false);
    }
  }, []);

  return (
    <div className="font-sans-ui pointer-events-none fixed right-4 z-40 flex flex-col items-end gap-3 bottom-[calc(env(safe-area-inset-bottom)+4.75rem)] md:right-6 md:bottom-[6.25rem]">
      <AnimatePresence>
        {open && (
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-label="Ask the church a question"
            className="pointer-events-auto w-[min(23rem,calc(100vw-2.5rem))] overflow-hidden rounded-[1.75rem] bg-[linear-gradient(135deg,rgba(255,244,221,0.94),rgba(221,190,132,0.86),rgba(255,255,255,0.72))] p-1.5 text-ink shadow-[0_22px_86px_rgba(198,161,91,0.36)] backdrop-blur-2xl"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12, scale: 0.96 }}
            animate={prefersReducedMotion ? undefined : { opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_1px_0_rgba(255,255,255,0.62),inset_0_-18px_34px_rgba(118,77,22,0.08)]" />
            <div className="relative grid gap-3 p-3">
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-medium leading-6 tracking-[-0.01em] text-[#221d16]">{prompt || defaultPrompt}</p>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    launcherRef.current?.focus();
                  }}
                  aria-label="Close"
                  className="focus-ring grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/60 text-ink transition-colors hover:bg-white"
                >
                  <X size={15} aria-hidden="true" />
                </button>
              </div>

              <ChatComposer loading={loading} onAsk={ask} />

              {(loading || answer) && (
                <div className="grid gap-3 px-1 text-sm leading-6 text-[#3a3024]">
                  <p aria-live="polite">{loading ? "Mosaic Live AI is listening..." : answer}</p>
                  {!loading && ctas.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {ctas.map((cta) => (
                        <a
                          key={`${cta.label}-${cta.href}`}
                          href={cta.href}
                          className="focus-ring rounded-full bg-white/70 px-3 py-2 text-xs font-bold text-ink transition-colors hover:bg-white"
                        >
                          {cta.label}
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        ref={launcherRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={open ? "Close the question panel" : "Open the question panel"}
        className="focus-ring pointer-events-auto inline-flex min-h-12 items-center gap-2.5 rounded-full bg-[linear-gradient(135deg,rgba(255,244,221,0.94),rgba(221,190,132,0.88))] py-2 pl-2 pr-5 text-ink shadow-[0_16px_44px_rgba(198,161,91,0.38),inset_0_1px_0_rgba(255,255,255,0.66)] backdrop-blur-xl"
        whileHover={prefersReducedMotion ? undefined : { y: -3, scale: 1.02 }}
        whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
        transition={{ type: "spring", duration: 0.32, bounce: 0 }}
      >
        <span className="grid h-9 w-9 place-items-center rounded-full bg-[radial-gradient(circle_at_35%_25%,#f6d58b,#c48520)] shadow-[0_10px_30px_rgba(129,84,17,0.28)]">
          <MessageCircleQuestion size={18} aria-hidden="true" className="text-white" />
        </span>
        <span className="text-base font-bold tracking-[-0.01em]">Q&amp;A</span>
      </motion.button>
    </div>
  );
}

/**
 * Owns the input text so each keystroke re-renders only this subtree, not the
 * animated shell above it.
 */
const ChatComposer = memo(function ChatComposer({
  loading,
  onAsk
}: {
  loading: boolean;
  onAsk: (question: string) => void;
}) {
  const [question, setQuestion] = useState("");

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || loading) return;
    setQuestion("");
    onAsk(trimmed);
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="flex gap-2 rounded-[1.35rem] bg-white/62 p-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]">
        <input
          className="min-h-11 min-w-0 flex-1 rounded-[1rem] bg-transparent px-3 text-sm text-ink outline-none placeholder:text-stone"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="Ask about service times, prayer, ministries..."
          aria-label="Your question"
        />
        <button
          className="focus-ring grid min-h-11 w-11 shrink-0 place-items-center rounded-full bg-ink text-white transition-colors hover:bg-cedar active:scale-[0.96]"
          disabled={loading}
          aria-label="Send question"
        >
          <Send size={17} aria-hidden="true" />
        </button>
      </div>
    </form>
  );
});
