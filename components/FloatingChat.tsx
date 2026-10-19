"use client";

import { FormEvent, memo, useCallback, useEffect, useRef, useState } from "react";
import { animate, AnimatePresence, motion, useDragControls, useMotionValue, useReducedMotion } from "framer-motion";
import { MessageCircleQuestion, Send, X } from "lucide-react";

/**
 * Draggable floating "Q&A" launcher.
 *
 * The assistant used to be a wide bar inside the homepage hero, with three
 * quick-action buttons under it. That took the whole lower half of the first
 * screen and pushed the church's own welcome out of the way. As a launcher it
 * is available on every page instead of just the homepage.
 *
 * It rests above the ScrollHeader's back-to-top control (fixed right-4/bottom-4,
 * 48-56px across) so the two never overlap, and it can be dragged anywhere on
 * screen from there. The chosen spot is remembered per device and clamped back
 * inside the viewport on resize and rotate, so it can never end up stranded off
 * the edge of a phone.
 *
 * The ask/answer behaviour, the API contract and the copy are unchanged from
 * PublicChat -- only the shell around them is different.
 */

const defaultPrompt = "Ask about services, departments, or visiting MCC.";
const POSITION_KEY = "mosaic-qa-position";
// Pointer travel past which a gesture is a drag, not a tap. Below this a touch
// that wobbles by a pixel or two still opens the panel.
const DRAG_THRESHOLD = 6;

type ChatCta = { label: string; href: string };
type Offset = { x: number; y: number };

export function FloatingChat({ prompt = defaultPrompt }: { prompt?: string }) {
  const prefersReducedMotion = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [answer, setAnswer] = useState("");
  const [ctas, setCtas] = useState<ChatCta[]>([]);
  const [dragging, setDragging] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const launcherRef = useRef<HTMLButtonElement | null>(null);
  const shellRef = useRef<HTMLDivElement | null>(null);
  // Set while a drag is in flight so the click it generates does not toggle the
  // panel. Cleared on the next pointer down.
  const draggedRef = useRef(false);
  const pointerStart = useRef<Offset | null>(null);

  // The shell's displacement from its resting corner. Motion values rather than
  // state so dragging does not re-render the tree on every pointer move.
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  // Drag is started by hand from the launcher: the shell is pointer-events-none
  // so it cannot pick up a gesture itself, and the launcher doubles as the
  // drag handle.
  const dragControls = useDragControls();

  /**
   * Clamp a displacement so the launcher stays on screen.
   *
   * The stored value is relative to the resting corner, so a position saved on a
   * desktop window would push it off a phone. Clamping on restore and on every
   * resize is what makes a remembered position safe across rotation and across
   * devices sharing a browser profile.
   */
  const clamp = useCallback((next: Offset): Offset => {
    const el = shellRef.current;
    if (!el || typeof window === "undefined") return next;
    const rect = el.getBoundingClientRect();
    // Back the current displacement out of the measured box to find where the
    // shell rests, then work out how far it may travel from there.
    const restLeft = rect.left - x.get();
    const restTop = rect.top - y.get();
    const margin = 8;
    const bounds = (min: number, max: number, value: number) =>
      Math.min(Math.max(value, Math.min(min, max)), Math.max(min, max));
    return {
      x: bounds(margin - restLeft, window.innerWidth - margin - rect.width - restLeft, next.x),
      y: bounds(margin - restTop, window.innerHeight - margin - rect.height - restTop, next.y)
    };
  }, [x, y]);

  const persist = useCallback((next: Offset) => {
    try {
      window.localStorage.setItem(POSITION_KEY, JSON.stringify(next));
    } catch {
      // Private mode or quota: the position still applies for this session.
    }
  }, []);

  const moveTo = useCallback(
    (next: Offset, smooth = true) => {
      const safe = clamp(next);
      if (smooth && !prefersReducedMotion) {
        animate(x, safe.x, { type: "spring", stiffness: 420, damping: 38 });
        animate(y, safe.y, { type: "spring", stiffness: 420, damping: 38 });
      } else {
        x.set(safe.x);
        y.set(safe.y);
      }
      persist(safe);
    },
    [clamp, persist, prefersReducedMotion, x, y]
  );

  // Restore the remembered spot once the shell has been measured.
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(POSITION_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as Offset;
      if (typeof saved?.x === "number" && typeof saved?.y === "number") {
        const safe = clamp(saved);
        x.set(safe.x);
        y.set(safe.y);
      }
    } catch {
      // Corrupt or unreadable storage simply leaves the launcher at rest.
    }
    // Once, on mount. Re-running would fight the user's own drags.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    function onResize() {
      const safe = clamp({ x: x.get(), y: y.get() });
      x.set(safe.x);
      y.set(safe.y);
    }
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
    };
  }, [clamp, x, y]);

  // Escape closes, and focus returns to the launcher rather than being dropped
  // at the top of the document -- same handling as components/members/Modal.tsx
  // and AdminSidebar's drawer. Tab is trapped inside the dialog while it is
  // open, so keyboard focus cannot wander into the page behind it.
  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    const focusables = () =>
      Array.from(
        panel?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
        ) || []
      );
    // Move focus into the panel when it opens.
    window.setTimeout(() => focusables()[0]?.focus(), 0);

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        launcherRef.current?.focus();
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusables();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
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
    <motion.div
      ref={shellRef}
      // The whole stack moves together, so the panel stays attached to the
      // launcher wherever it is dropped.
      style={{ x, y }}
      drag
      dragListener={false}
      dragControls={dragControls}
      dragMomentum={false}
      dragElastic={0}
      onDragEnd={() => {
        setDragging(false);
        // Snap back inside the viewport if it was dragged past an edge.
        moveTo({ x: x.get(), y: y.get() });
      }}
      className="font-sans-ui pointer-events-none fixed right-4 z-40 flex flex-col items-end gap-3 bottom-[calc(env(safe-area-inset-bottom)+4.75rem)] md:right-6 md:bottom-[6.25rem]"
    >
      <AnimatePresence>
        {open && (
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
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
                  <p aria-live="polite">{loading ? "MCC AI is listening..." : answer}</p>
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
        // The launcher is the drag handle for the shell above it.
        onPointerDown={(event) => {
          draggedRef.current = false;
          pointerStart.current = { x: event.clientX, y: event.clientY };
          dragControls.start(event);
        }}
        onPointerMove={(event) => {
          const start = pointerStart.current;
          if (!start || draggedRef.current) return;
          if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > DRAG_THRESHOLD) {
            draggedRef.current = true;
            setDragging(true);
          }
        }}
        onClick={() => {
          // A drag ends with a click event. Without this guard, letting go after
          // moving the launcher would also open or close the panel.
          if (draggedRef.current) {
            draggedRef.current = false;
            return;
          }
          setOpen((value) => !value);
        }}
        onKeyDown={(event) => {
          // Keyboard users get the same freedom: arrows nudge it, and the
          // position persists exactly as a drag would.
          const step = event.shiftKey ? 32 : 8;
          const moves: Record<string, Offset> = {
            ArrowUp: { x: 0, y: -step },
            ArrowDown: { x: 0, y: step },
            ArrowLeft: { x: -step, y: 0 },
            ArrowRight: { x: step, y: 0 }
          };
          const move = moves[event.key];
          if (!move) return;
          event.preventDefault();
          moveTo({ x: x.get() + move.x, y: y.get() + move.y }, false);
        }}
        aria-expanded={open}
        aria-label={open ? "Close the question panel" : "Open the question panel. Drag, or use arrow keys, to move it."}
        className={`focus-ring pointer-events-auto inline-flex min-h-12 touch-none select-none items-center gap-2.5 rounded-full bg-[linear-gradient(135deg,rgba(255,244,221,0.94),rgba(221,190,132,0.88))] py-2 pl-2 pr-5 text-ink shadow-[0_16px_44px_rgba(198,161,91,0.38),inset_0_1px_0_rgba(255,255,255,0.66)] backdrop-blur-xl ${
          dragging ? "cursor-grabbing" : "cursor-grab"
        }`}
        whileHover={prefersReducedMotion || dragging ? undefined : { y: -3, scale: 1.02 }}
        whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
        animate={dragging ? { scale: 1.06 } : { scale: 1 }}
        transition={{ type: "spring", duration: 0.32, bounce: 0 }}
      >
        <span className="grid h-9 w-9 place-items-center rounded-full bg-[radial-gradient(circle_at_35%_25%,#f6d58b,#c48520)] shadow-[0_10px_30px_rgba(129,84,17,0.28)]">
          <MessageCircleQuestion size={18} aria-hidden="true" className="text-white" />
        </span>
        <span className="text-base font-bold tracking-[-0.01em]">Q&amp;A</span>
      </motion.button>
    </motion.div>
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
          className="focus-ring min-h-11 min-w-0 flex-1 rounded-[1rem] bg-transparent px-3 text-sm text-ink outline-none placeholder:text-stone"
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
