"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { albumGroups, type AlbumPhoto } from "@/lib/album";

/**
 * The full album, grouped by gathering, with a keyboard-operable lightbox.
 *
 * Two photographs today. The layout is built for more: the masonry columns
 * take any number without leaving a gap, and the lightbox steps through the
 * whole set in order.
 */
export function AlbumGallery({ photos }: { photos: AlbumPhoto[] }) {
  const groups = albumGroups(photos);
  const [openAt, setOpenAt] = useState<number | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLButtonElement | null>(null);

  const close = useCallback(() => {
    setOpenAt(null);
    openerRef.current?.focus();
  }, []);

  const step = useCallback(
    (delta: number) => {
      setOpenAt((current) => {
        if (current === null) return current;
        return (current + delta + photos.length) % photos.length;
      });
    },
    [photos.length]
  );

  useEffect(() => {
    if (openAt === null) return;
    closeRef.current?.focus();
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") close();
      if (event.key === "ArrowRight") step(1);
      if (event.key === "ArrowLeft") step(-1);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [openAt, close, step]);

  const current = openAt === null ? null : photos[openAt];

  return (
    <>
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        {groups.map((group) => (
          <section key={group.event} className="mb-14">
            <div className="flex items-baseline justify-between gap-4 border-b border-moss/15 pb-3">
              <h2 className="text-2xl font-black text-ink md:text-3xl">{group.event}</h2>
              <p className="font-sans-ui text-xs uppercase tracking-[0.12em] text-stone">
                {group.photos.length} {group.photos.length === 1 ? "photograph" : "photographs"}
              </p>
            </div>
            <div
              className={
                group.photos.length === 1
                  ? "mt-5 grid max-w-2xl gap-4"
                  : group.photos.length === 2
                    ? "mt-5 grid gap-4 sm:grid-cols-2"
                    : "mt-5 columns-2 gap-4 md:columns-3"
              }
            >
              {group.photos.map((photo) => {
                const index = photos.indexOf(photo);
                return (
                  <figure key={photo.src} className="mb-4 break-inside-avoid">
                    <button
                      type="button"
                      onClick={(event) => {
                        openerRef.current = event.currentTarget;
                        setOpenAt(index);
                      }}
                      className="focus-ring block w-full rounded-[1.2rem]"
                      aria-label={`Open photograph: ${photo.caption}`}
                    >
                      <img
                        src={photo.thumb}
                        alt={photo.alt}
                        width={photo.width}
                        height={photo.height}
                        loading="lazy"
                        className="w-full rounded-[1.2rem] object-cover transition-transform duration-200 hover:scale-[1.01]"
                      />
                    </button>
                    <figcaption className="font-sans-ui mt-2 px-1 text-xs leading-5 text-stone">
                      {photo.caption}
                    </figcaption>
                  </figure>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      {current && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/95 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Photograph"
          onClick={close}
        >
          <button
            ref={closeRef}
            type="button"
            onClick={close}
            className="focus-ring absolute right-4 top-4 grid h-12 w-12 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25"
            aria-label="Close photograph"
          >
            <X size={20} aria-hidden="true" />
          </button>
          <figure className="max-h-full max-w-4xl" onClick={(event) => event.stopPropagation()}>
            <img
              src={current.src}
              alt={current.alt}
              width={current.width}
              height={current.height}
              className="max-h-[78vh] w-auto max-w-full rounded-[1rem] object-contain"
            />
            <figcaption className="font-sans-ui mt-4 text-center text-sm leading-6 text-white/85">
              {current.caption}
              <span className="mt-1 block text-xs uppercase tracking-[0.12em] text-white/55">
                {current.event} · {current.date}
              </span>
            </figcaption>
          </figure>
          {photos.length > 1 && (
            <>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  step(-1);
                }}
                className="focus-ring absolute left-3 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25"
                aria-label="Previous photograph"
              >
                ‹
              </button>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  step(1);
                }}
                className="focus-ring absolute right-3 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25"
                aria-label="Next photograph"
              >
                ›
              </button>
            </>
          )}
        </div>
      )}
    </>
  );
}
