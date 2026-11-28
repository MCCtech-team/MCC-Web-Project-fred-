"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { motion, useAnimationControls, useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { AlbumPhoto } from "@/lib/album";

const EASE = [0.22, 1, 0.36, 1] as const;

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
  const reduced = useReducedMotion();
  const controls = useAnimationControls();
  const animating = useRef(false);
  const pointerStart = useRef<{ x: number; y: number } | null>(null);

  if (!photos.length) return null;

  const count = photos.length;
  const top = photos[index];
  const next = count > 1 ? photos[(index + 1) % count] : null;
  const afterNext = count > 2 ? photos[(index + 2) % count] : null;

  async function go(delta: number) {
    if (animating.current || count < 2) return;
    animating.current = true;

    if (!reduced) {
      await controls.start({
        x: delta > 0 ? -300 : 300,
        rotate: delta > 0 ? -8 : 8,
        opacity: 0,
        transition: { duration: 0.24, ease: EASE }
      });
    }

    setIndex((current) => (current + delta + count) % count);

    if (!reduced) {
      controls.set({ x: delta > 0 ? 150 : -150, rotate: 0, opacity: 0 });
      await controls.start({ x: 0, opacity: 1, transition: { duration: 0.24, ease: EASE } });
    }

    animating.current = false;
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      void go(-1);
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      void go(1);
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

        <motion.button
          type="button"
          animate={controls}
          drag={count > 1 ? "x" : false}
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.6}
          dragSnapToOrigin={false}
          onPointerDown={(event) => {
            pointerStart.current = { x: event.clientX, y: event.clientY };
          }}
          onDragEnd={(_, info) => {
            if (info.offset.x < -70) {
              void go(1);
            } else if (info.offset.x > 70) {
              void go(-1);
            } else {
              void controls.start({ x: 0, transition: { type: "spring", stiffness: 340, damping: 32 } });
            }
          }}
          onClick={(event) => {
            // A pointer that travelled is a drag, not a tap. Keyboard clicks
            // report detail 0 and are never suppressed.
            const start = pointerStart.current;
            if (event.detail > 0 && start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 6) return;
            void go(1);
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
      </div>

      <div className="mt-12 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => void go(-1)}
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
          onClick={() => void go(1)}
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
