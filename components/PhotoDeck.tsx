"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { AlbumPhoto } from "@/lib/album";

const EASE = [0.22, 1, 0.36, 1] as const;

const variants = {
  // The next card is already visible in the stack. It rises from that
  // position instead of fading in over the card that is leaving, so two
  // photographs are never blended in the same place.
  enter: { y: 28, scale: 0.94, opacity: 1, zIndex: 1 },
  center: { x: 0, y: 0, scale: 1, opacity: 1, rotate: 0, zIndex: 2 },
  exit: (direction: number) => ({
    x: direction > 0 ? -340 : 340,
    rotate: direction > 0 ? -8 : 8,
    opacity: 0,
    zIndex: 3,
    transition: {
      duration: 0.36,
      ease: EASE,
      opacity: { delay: 0.2, duration: 0.16 }
    }
  })
};

/**
 * One photograph at a time, with the next two waiting behind it.
 *
 * The deck moves both ways: drag left or press next, drag right or press
 * previous. Arrow keys do the same when the card or a control has focus, so a
 * keyboard user never needs a pointer, and a tap still advances one card.
 * With fifty photographs it wraps at both ends.
 */
export function PhotoDeck({ photos }: { photos: AlbumPhoto[] }) {
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const reduced = useReducedMotion();
  const pointerStart = useRef<{ x: number; y: number } | null>(null);

  if (!photos.length) return null;

  const count = photos.length;
  const top = photos[index];
  const next = count > 1 ? photos[(index + 1) % count] : null;
  const afterNext = count > 2 ? photos[(index + 2) % count] : null;

  function go(delta: number) {
    if (count < 2) return;
    setDirection(delta >= 0 ? 1 : -1);
    setIndex((current) => (current + delta + count) % count);
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      go(-1);
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      go(1);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[26rem]">
      <div className="relative aspect-[4/5]">
        {afterNext && (
          <img
            src={afterNext.thumb}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full translate-y-14 scale-x-[0.90] rounded-[1.4rem] border border-white/60 object-cover opacity-70"
          />
        )}
        {next && (
          <img
            src={next.thumb}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full translate-y-7 scale-x-[0.94] rounded-[1.4rem] border border-white/70 object-cover opacity-90"
          />
        )}

        <AnimatePresence initial={false} custom={direction}>
          <motion.button
            key={top.src}
            type="button"
            custom={direction}
            variants={reduced ? undefined : variants}
            initial={reduced ? false : "enter"}
            animate={reduced ? { opacity: 1 } : "center"}
            exit={reduced ? { opacity: 0 } : "exit"}
            transition={{ duration: reduced ? 0 : 0.34, ease: EASE }}
            drag={count > 1 ? "x" : false}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.6}
            dragSnapToOrigin
            onPointerDown={(event) => {
              pointerStart.current = { x: event.clientX, y: event.clientY };
            }}
            onDragEnd={(_, info) => {
              if (info.offset.x < -70) go(1);
              else if (info.offset.x > 70) go(-1);
            }}
            onClick={(event) => {
              // A pointer that travelled is a drag, not a tap. Keyboard clicks
              // report detail 0 and are never suppressed.
              const start = pointerStart.current;
              if (event.detail > 0 && start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 6) return;
              go(1);
            }}
            onKeyDown={onKeyDown}
            aria-label="Show next photograph. Drag left or right, or use the arrow keys."
            className="focus-ring absolute inset-0 block cursor-grab touch-pan-y overflow-hidden rounded-[1.4rem] bg-smoke shadow-[0_14px_30px_rgba(23,23,23,0.14)] active:cursor-grabbing"
          >
            <img
              src={top.src}
              alt={top.alt}
              width={top.width}
              height={top.height}
              draggable={false}
              className="pointer-events-none h-full w-full select-none object-cover"
            />
          </motion.button>
        </AnimatePresence>
      </div>

      <div className="mt-12 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => go(-1)}
          onKeyDown={onKeyDown}
          aria-label="Previous photograph"
          className="focus-ring grid h-11 w-11 place-items-center rounded-full border border-moss/20 text-moss transition-colors duration-200 hover:bg-moss hover:text-white"
        >
          <ChevronLeft size={20} aria-hidden="true" />
        </button>
        <p aria-live="polite" className="font-sans-ui text-xs uppercase tracking-[0.12em] text-stone">
          Photograph {index + 1} of {count}
        </p>
        <button
          type="button"
          onClick={() => go(1)}
          onKeyDown={onKeyDown}
          aria-label="Next photograph"
          className="focus-ring grid h-11 w-11 place-items-center rounded-full border border-moss/20 text-moss transition-colors duration-200 hover:bg-moss hover:text-white"
        >
          <ChevronRight size={20} aria-hidden="true" />
        </button>
      </div>

      <p className="font-sans-ui mt-3 text-center text-sm leading-6 text-stone">Drag left or right, or use the arrows.</p>
    </div>
  );
}
