"use client";

import { FormEvent, memo, useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Send } from "lucide-react";

const defaultPrompt = "Ask about services, departments, or visiting MCC.";
type ChatCta = { label: string; href: string };

export function PublicChat({ prompt = defaultPrompt }: { prompt?: string }) {
  const prefersReducedMotion = useReducedMotion();
  const prompts = [prompt || defaultPrompt];
  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [promptIndex, setPromptIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [ctas, setCtas] = useState<ChatCta[]>([]);
  const [inputFocused, setInputFocused] = useState(false);
  const [interacting, setInteracting] = useState(false);
  // Whether the composer holds text. A boolean rather than the text itself, so
  // typing re-renders the composer and not the layout-animated shell.
  const [typing, setTyping] = useState(false);
  const collapseTimer = useRef<number | null>(null);

  useEffect(() => {
    if (prefersReducedMotion || prompts.length <= 1) return;
    const timer = window.setInterval(() => {
      setPromptIndex((index) => (index + 1) % prompts.length);
    }, 3200);
    return () => window.clearInterval(timer);
  }, [prefersReducedMotion]);

  function resetAutoCollapse() {
    if (collapseTimer.current) window.clearTimeout(collapseTimer.current);
    collapseTimer.current = null;
  }

  // Only auto-collapse an untouched panel. Never while an answer is on screen:
  // the reader is mid-sentence, and on touch devices `interacting` stays false
  // because mouseenter/mouseleave do not fire.
  useEffect(() => {
    resetAutoCollapse();
    if (!expanded || loading || inputFocused || interacting || answer || typing) return;
    collapseTimer.current = window.setTimeout(() => {
      setExpanded(false);
    }, 5000);
    return resetAutoCollapse;
  }, [answer, expanded, inputFocused, interacting, loading, typing]);

  const ask = useCallback(async function ask(trimmed: string) {
    if (!trimmed) return;
    resetAutoCollapse();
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
      // Network drop, offline, aborted request. Without this the widget used to
      // stay stuck on "listening" forever and reject every later question.
      setAnswer("I could not reach the church service desk. Check your connection and try again.");
      setCtas([{ label: "Speak to church admin", href: "/visit" }]);
    } finally {
      setLoading(false);
    }
  }, []);

  return (
    <motion.div
      id="mosaic-ai-chat"
      className="font-sans-ui mx-auto w-full max-w-[650px]"
      onPointerEnter={() => setInteracting(true)}
      onPointerLeave={() => setInteracting(false)}
      onPointerDown={() => setInteracting(true)}
      onFocusCapture={() => setInteracting(true)}
      onBlurCapture={() => setInteracting(false)}
      initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
      animate={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
      transition={{ duration: 0.62, ease: [0.22, 1, 0.36, 1], delay: 0.7 }}
    >
      <motion.div
        layout
        className={`relative overflow-hidden bg-[linear-gradient(135deg,rgba(255,244,221,0.88),rgba(221,190,132,0.74),rgba(255,255,255,0.58))] p-1.5 text-ink shadow-[0_18px_70px_rgba(198,161,91,0.3)] backdrop-blur-2xl transition-[border-radius,box-shadow,transform] duration-300 ease-out ${expanded ? "rounded-[2rem] shadow-[0_22px_86px_rgba(198,161,91,0.36)]" : "rounded-full"}`}
        whileHover={prefersReducedMotion ? undefined : { y: -3, scale: 1.01 }}
        transition={{ type: "spring", duration: 0.32, bounce: 0 }}
      >
        <div className="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_1px_0_rgba(255,255,255,0.62),inset_0_-18px_34px_rgba(118,77,22,0.08)]" />
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          className="focus-ring relative grid min-h-[66px] w-full grid-cols-[48px_1fr] items-center gap-3 rounded-full bg-white/26 px-3 text-left shadow-[inset_0_1px_18px_rgba(255,255,255,0.34)] md:min-h-[72px] md:grid-cols-[52px_1fr] md:gap-4 md:px-4"
          aria-expanded={expanded}
          aria-controls="mosaic-chat-panel"
        >
          <span className="grid h-11 w-11 place-items-center rounded-full bg-[radial-gradient(circle_at_35%_25%,#f6d58b,#c48520)] shadow-[0_10px_30px_rgba(129,84,17,0.28)] md:h-12 md:w-12">
            <span className="grid h-5 w-5 grid-cols-5 gap-[2px] md:h-6 md:w-6" aria-hidden="true">
              {Array.from({ length: 25 }).map((_, index) => {
                const row = Math.floor(index / 5);
                const col = index % 5;
                const visible = row === 2 || col === 2 || (row === 1 && col === 1) || (row === 1 && col === 3) || (row === 3 && col === 1) || (row === 3 && col === 3);
                return <span key={index} className={visible ? "bg-white" : "bg-transparent"} />;
              })}
            </span>
          </span>

          <span className="relative block h-7 overflow-hidden text-base font-medium tracking-[-0.01em] text-[#221d16] md:text-xl">
            <AnimatePresence mode="wait">
              <motion.span
                key={promptIndex}
                className="absolute inset-0 flex items-center truncate"
                initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
                animate={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, y: -18 }}
                transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
              >
                {prompts[promptIndex]}
              </motion.span>
            </AnimatePresence>
          </span>
        </button>

        <AnimatePresence initial={false}>
          {expanded && (
            <motion.div
              id="mosaic-chat-panel"
              className="grid gap-3 overflow-hidden px-4"
              initial={prefersReducedMotion ? false : { height: 0, opacity: 0, y: -4 }}
              animate={prefersReducedMotion ? undefined : { height: "auto", opacity: 1, y: 0, paddingBottom: 16, paddingTop: 8 }}
              exit={prefersReducedMotion ? undefined : { height: 0, opacity: 0, y: -4, paddingBottom: 0, paddingTop: 0 }}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            >
              <ChatComposer
                loading={loading}
                onAsk={ask}
                onFocusChange={setInputFocused}
                onTypingChange={setTyping}
              />
              {(loading || answer) && (
                <div className="grid gap-3 px-3 text-sm leading-6 text-[#3a3024]">
                  <p role="status" aria-live="polite">{loading ? "MCC AI is listening..." : answer}</p>
                  {!loading && ctas.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {ctas.map((cta) => (
                        <a key={`${cta.label}-${cta.href}`} href={cta.href} className="focus-ring rounded-full bg-white/70 px-3 py-2 text-xs font-bold text-ink transition-colors hover:bg-white">
                          {cta.label}
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
}

type ChatComposerProps = {
  loading: boolean;
  onAsk: (question: string) => void;
  onFocusChange: (focused: boolean) => void;
  onTypingChange: (typing: boolean) => void;
};

/**
 * Owns the input text so each keystroke re-renders only this subtree. The shell
 * above carries framer-motion `layout`, which re-measures on every render of its
 * owner -- keeping the text out of that owner stops the box from being measured
 * and animated while someone types.
 *
 * The parent still needs to know whether there is text, to decide whether the
 * panel may auto-collapse, so it gets a boolean on the transitions only.
 */
const ChatComposer = memo(function ChatComposer({ loading, onAsk, onFocusChange, onTypingChange }: ChatComposerProps) {
  const [question, setQuestion] = useState("");
  const hadText = useRef(false);

  function handleChange(value: string) {
    setQuestion(value);
    const hasText = value.trim().length > 0;
    if (hasText !== hadText.current) {
      hadText.current = hasText;
      onTypingChange(hasText);
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || loading) return;
    setQuestion("");
    hadText.current = false;
    onTypingChange(false);
    onAsk(trimmed);
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="flex gap-2 rounded-[1.35rem] bg-white/62 p-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]">
        <input
          className="focus-ring min-h-11 min-w-0 flex-1 rounded-[1rem] bg-transparent px-3 text-sm text-ink outline-none placeholder:text-stone md:px-4 md:text-base"
          value={question}
          onFocus={() => onFocusChange(true)}
          onBlur={() => onFocusChange(false)}
          onChange={(event) => handleChange(event.target.value)}
          placeholder="Ask about service times, prayer, ministries..."
          aria-label="Your question"
        />
        <button className="focus-ring grid min-h-11 w-11 shrink-0 place-items-center rounded-full bg-ink text-white transition-colors hover:bg-cedar active:scale-[0.96]" disabled={loading} aria-label="Send question">
          <Send size={17} aria-hidden="true" />
        </button>
      </div>
    </form>
  );
});
