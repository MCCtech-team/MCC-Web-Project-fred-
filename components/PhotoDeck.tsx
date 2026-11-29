"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { AnimatePresence, motion, useReducedMotion, type Variants } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { AlbumPhoto } from "@/lib/album";

/** The soft bounce: enough overshoot to feel like a card, not a wobble. */
const SPRING = { type: "spring", stiffness: 260, damping: 18, mass: 0.9 } as const;

function preloadImage(src: string) {
  if (typeof window === "undefined") return;
  const image = new window.Image();
  image.src = src;
  if (typeof image.decode === "function") void image.decode().catch(() => {});
}

const cardVariants: Variants = {
  top: { x: 0, y: 0, scale: 1, opacity: 1, rotate: 0, zIndex: 3 },
  one: { x: 0, y: 28, scale: 0.94, opacity: 0.9, rotate: 0, zIndex: 2 },
  two: { x: 0, y: 56, scale: 0.9, opacity: 0.7, rotate: 0, zIndex: 1 },
  /** Where a newly added back card starts before fading in. */
  back: { x: 0, y: 56, scale: 0.9, opacity: 0, rotate: 0, zIndex: 1 },
  leave: (direction: number) => ({
    x: direction > 0 ? -380 : 380,
    y: -6,
    rotate: direction > 0 ? -10 : 10,
    opacity: 0,
    zIndex: 4,
    transition: {
      type: "spring",
      stiffness: 220,
      damping: 22,
      mass: 0.9,
      opacity: { delay: 0.16, duration: 0.18 }
    }
  })
};

/**
 * One photograph at a time, with the next two waiting behind it.
 *
 * Three cards stay mounted and spring between stack positions. The top card
 * leaves; the card that was behind it keeps its element and its loaded image,
 * and rises to the front with a soft overshoot. Nothing is remounted mid-swap,
 * so the deck never flickers or grows a blank card.
 */
export function PhotoDeck({ photos }: { photos: AlbumPhoto[] }) {
  const [order, setOrder] = useState<number[]>(() => photos.map((_, index) => index));
  const [direction, setDirection] = useState(1);
  const reduced = useReducedMotion();
  const cardRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const pointerStart = useRef<{ x: number; y: number } | null>(null);
  const keepFocus = useRef(false);

  // Warm the next photographs as the stack rotates.
  useEffect(() => {
    if (!photos.length) return;
    const total = photos.length;
    for (let step = 0; step < 4; step += 1) {
      const photo = photos[order[step] % total];
      preloadImage(photo.src);
      preloadImage(photo.thumb);
    }
  }, [order, photos]);

  // The card at the top is a different element after a rotation. If the person
  // was driving with the keyboard, move focus to the new top card.
  useEffect(() => {
    if (!keepFocus.current) return;
    keepFocus.current = false;
    const frame = window.requestAnimationFrame(() => {
      const next = photos[order[0]];
      cardRefs.current.get(next.src)?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [order, photos]);

  if (!photos.length) return null;

  const count = photos.length;

  function go(delta: number) {
    if (count < 2) return;
    const current = photos[order[0]];
    keepFocus.current = document.activeElement === cardRefs.current.get(current.src);
    setDirection(delta >= 0 ? 1 : -1);
    setOrder((current) =>
      delta >= 0
        ? [...current.slice(1), current[0]]
        : [current[current.length - 1], ...current.slice(0, -1)]
    );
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

  const topPosition = order[0];

  return (
    <div className="mx-auto w-full max-w-[26rem]">
      <div className="relative aspect-[4/5]">
        <AnimatePresence initial={false} custom={direction}>
          {order.slice(0, 3).map((photoIndex, position) => {
            const photo = photos[photoIndex];
            const isTop = position === 0;
            return (
              <motion.button
                key={photo.src}
                ref={(element) => {
                  if (element) cardRefs.current.set(photo.src, element);
                  else cardRefs.current.delete(photo.src);
                }}
                type="button"
                custom={direction}
                variants={cardVariants}
                initial={reduced ? false : "back"}
                animate={reduced ? { x: 0, y: position * 28, scale: 1 - position * 0.06, opacity: position === 0 ? 1 : position === 1 ? 0.9 : 0.7, rotate: 0, zIndex: 3 - position } : position === 0 ? "top" : position === 1 ? "one" : "two"}
                exit={reduced ? { opacity: 0 } : "leave"}
                transition={reduced ? { duration: 0 } : SPRING}
                drag={isTop && count > 1 ? "x" : false}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.6}
                dragSnapToOrigin
                onPointerDown={
                  isTop
                    ? (event) => {
                        pointerStart.current = { x: event.clientX, y: event.clientY };
                      }
                    : undefined
                }
                onDragEnd={
                  isTop
                    ? (_, info) => {
                        if (info.offset.x < -80) go(1);
                        else if (info.offset.x > 80) go(-1);
                      }
                    : undefined
                }
                onClick={
                  isTop
                    ? (event) => {
                        const start = pointerStart.current;
                        if (event.detail > 0 && start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 6) return;
                        go(1);
                      }
                    : undefined
                }
                onKeyDown={isTop ? onKeyDown : undefined}
                tabIndex={isTop ? 0 : -1}
                aria-hidden={isTop ? undefined : true}
                aria-label={isTop ? "Show next photograph. Drag left or right, or use the arrow keys." : undefined}
                style={{ backgroundImage: `url(${photo.thumb})`, backgroundSize: "cover", backgroundPosition: "top center" }}
                className={`focus-ring absolute inset-0 block overflow-hidden rounded-[1.4rem] bg-smoke shadow-[0_14px_30px_rgba(23,23,23,0.14)] ${
                  isTop ? "cursor-grab touch-pan-y active:cursor-grabbing" : "pointer-events-none"
                }`}
              >
                <img
                  src={photo.src}
                  alt={isTop ? photo.alt : ""}
                  width={photo.width}
                  height={photo.height}
                  draggable={false}
                  className="pointer-events-none h-full w-full select-none object-cover"
                />
              </motion.button>
            );
          })}
        </AnimatePresence>
      </div>

      <div className="mt-16 flex items-center justify-between gap-3">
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
          Photograph {topPosition + 1} of {count}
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
