"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { AlbumPhoto } from "@/lib/album";

/**
 * One photograph at a time, with the next two waiting behind it.
 *
 * Tapping the top card sends it to the back and brings the next one up. The
 * same swap is available from a real button, so a keyboard or switch user is
 * not asked to drag anything. With two photographs it alternates; with the
 * full album it cycles every picture.
 */
export function PhotoDeck({ photos }: { photos: AlbumPhoto[] }) {
  const [index, setIndex] = useState(0);
  const reduced = useReducedMotion();

  if (!photos.length) return null;

  const count = photos.length;
  const top = photos[index];
  const next = count > 1 ? photos[(index + 1) % count] : null;
  const afterNext = count > 2 ? photos[(index + 2) % count] : null;
  const advance = () => setIndex((current) => (current + 1) % count);
  const duration = reduced ? 0 : 0.42;

  return (
    <div className="mx-auto w-full max-w-[26rem]">
      <div className="relative aspect-[4/5]">
        {afterNext && (
          <img
            src={afterNext.thumb}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full translate-y-10 scale-x-[0.90] rounded-[1.4rem] border border-white/60 object-cover opacity-70"
          />
        )}
        {next && (
          <img
            src={next.thumb}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full translate-y-5 scale-x-[0.94] rounded-[1.4rem] border border-white/70 object-cover opacity-90"
          />
        )}

        <AnimatePresence initial={false}>
          <motion.button
            key={top.src}
            type="button"
            onClick={advance}
            aria-label="Show next photograph"
            className="focus-ring absolute inset-0 block overflow-hidden rounded-[1.4rem] bg-smoke shadow-[0_20px_45px_rgba(23,23,23,0.18)]"
            initial={reduced ? false : { opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1, x: 0, y: 0, rotate: 0 }}
            exit={reduced ? { opacity: 0 } : { x: 240, y: -8, rotate: 7, opacity: 0 }}
            transition={{ duration, ease: [0.22, 1, 0.36, 1] }}
          >
            <img src={top.src} alt={top.alt} width={top.width} height={top.height} className="h-full w-full object-cover" />
          </motion.button>
        </AnimatePresence>
      </div>

      <div className="mt-12 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={advance}
          className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-full border border-moss/20 px-5 font-sans-ui text-sm font-bold text-moss transition-colors duration-200 hover:bg-moss hover:text-white"
        >
          Next photograph
        </button>
        <p aria-live="polite" className="font-sans-ui text-xs uppercase tracking-[0.12em] text-stone">
          Photograph {index + 1} of {count}
        </p>
      </div>

      <p className="font-sans-ui mt-3 text-sm leading-6 text-stone">Tap the photograph for the next one.</p>
    </div>
  );
}
