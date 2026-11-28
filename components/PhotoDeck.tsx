"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { AlbumPhoto } from "@/lib/album";

const EASE = [0.22, 1, 0.36, 1] as const;
const OUT_MS = 260;
const IN_MS = 260;

function preloadImage(src: string) {
  if (typeof window === "undefined") return;
  const image = new window.Image();
  image.src = src;
  if (typeof image.decode === "function") void image.decode().catch(() => {});
}

type Phase = "idle" | "out" | "return";

/**
 * One photograph at a time, with the next two waiting behind it.
 *
 * There is a single card, not two animated ones. It leaves in the direction
 * of travel, the photograph changes while it is out of sight, and the new card
 * rises from the position the stack already showed. That way two full-size
 * photographs are never on screen at once, which is what made the swap look
 * like a double exposure.
 */
export function PhotoDeck({ photos }: { photos: AlbumPhoto[] }) {
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [phase, setPhase] = useState<Phase>("idle");
  const reduced = useReducedMotion();
  const pointerStart = useRef<{ x: number; y: number } | null>(null);
  const cardRef = useRef<HTMLButtonElement>(null);
  const busy = useRef(false);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      timers.current.forEach((timer) => window.clearTimeout(timer));
    };
  }, []);

  // Warm the next three photographs as soon as a card is in place, so a
  // swap never has to fetch or decode a large WebP mid-animation.
  useEffect(() => {
    if (!photos.length) return;
    const total = photos.length;
    for (let step = 1; step <= 3; step += 1) {
      const photo = photos[(index + step) % total];
      preloadImage(photo.src);
      preloadImage(photo.thumb);
    }
  }, [index, photos]);

  useEffect(() => {
    if (phase === "return") {
      const timer = window.setTimeout(() => {
        setPhase("idle");
        busy.current = false;
      }, 320);
      return () => window.clearTimeout(timer);
    }
  }, [phase]);

  if (!photos.length) return null;

  const count = photos.length;
  const top = photos[index];
  const next = count > 1 ? photos[(index + 1) % count] : null;
  const afterNext = count > 2 ? photos[(index + 2) % count] : null;

  function refocusCard() {
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => cardRef.current?.focus());
    });
  }

  function go(delta: number) {
    if (busy.current || count < 2) return;
    // The card remounts at the swap, which drops focus. Put it back if the
    // person was driving with the arrow keys.
    const keepFocus = document.activeElement === cardRef.current;

    if (reduced) {
      setIndex((current) => (current + delta + count) % count);
      if (keepFocus) refocusCard();
      return;
    }

    busy.current = true;
    setDirection(delta >= 0 ? 1 : -1);
    setPhase("out");
    const swap = window.setTimeout(() => {
      // Changing the key remounts the card at the stack position, so the new
      // photograph can only enter from there.
      setIndex((current) => (current + delta + count) % count);
      setPhase("idle");
      if (keepFocus) refocusCard();
    }, OUT_MS);
    const release = window.setTimeout(() => {
      busy.current = false;
    }, OUT_MS + IN_MS);
    timers.current.push(swap, release);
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

  const animate =
    phase === "out"
      ? { x: direction > 0 ? -340 : 340, y: 0, scale: 1, rotate: direction > 0 ? -8 : 8, opacity: 0 }
      : { x: 0, y: 0, scale: 1, rotate: 0, opacity: 1 };

  const transition =
    phase === "out"
      ? {
          duration: reduced ? 0 : 0.24,
          ease: EASE,
          opacity: { delay: reduced ? 0 : 0.12, duration: reduced ? 0 : 0.12 }
        }
      : phase === "return"
        ? { duration: reduced ? 0 : 0.3, ease: EASE }
        : { duration: reduced ? 0 : 0.24, ease: EASE };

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
          ref={cardRef}
          key={index}
          type="button"
          initial={reduced ? false : { x: 0, y: 28, scale: 0.94, rotate: 0, opacity: 1 }}
          animate={animate}
          transition={transition}
          drag={count > 1 ? "x" : false}
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.6}
          dragSnapToOrigin={false}
          onPointerDown={(event) => {
            pointerStart.current = { x: event.clientX, y: event.clientY };
          }}
          onDragEnd={(_, info) => {
            if (info.offset.x < -70) {
              go(1);
            } else if (info.offset.x > 70) {
              go(-1);
            } else if (!busy.current) {
              busy.current = true;
              setPhase("return");
            }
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
          style={{ backgroundImage: `url(${top.thumb})`, backgroundSize: "cover", backgroundPosition: "top center" }}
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
