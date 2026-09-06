"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, HeartHandshake, MapPin, MessageCircle, X } from "lucide-react";
import { PointerEvent, useEffect, useRef, useState } from "react";

const menuItems = [
  { label: "Home", href: "/", detail: "Return to the cinematic welcome." },
  { label: "Events", href: "/events", detail: "Services, prayer, meetings, and church calendar." },
  { label: "Departments", href: "/departments", detail: "Choir, media, welfare, and ministry teams." },
  { label: "Bible Plan", href: "/bible-plan", detail: "Daily readings, affirmation, and action rhythm." },
  { label: "Resources", href: "/resources", detail: "Books, notes, and approved resources." },
  { label: "Giving", href: "/giving", detail: "External QR guidance and partnership notes." },
  { label: "Visit", href: "/visit", detail: "Service times, location, and visitor follow-up." }
];

const navPreview = menuItems.slice(0, 7);

export function HeroBackdrop() {
  const prefersReducedMotion = useReducedMotion();
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [scrollOffset, setScrollOffset] = useState(0);
  const frame = useRef<number | null>(null);
  const pointerFrame = useRef<number | null>(null);
  const pendingPointer = useRef<{ x: number; y: number } | null>(null);

  // pointermove fires far more often than the screen refreshes. This used to
  // call setState on every event, re-rendering the hero continuously while the
  // cursor moved. Coalesce into one frame, matching the scroll handler below.
  function handlePointerMove(event: PointerEvent<HTMLElement>) {
    if (prefersReducedMotion || window.matchMedia("(max-width: 767px)").matches) return;
    const rect = event.currentTarget.getBoundingClientRect();
    pendingPointer.current = {
      x: ((event.clientX - rect.left) / rect.width - 0.5) * 14,
      y: ((event.clientY - rect.top) / rect.height - 0.5) * 10
    };
    if (pointerFrame.current !== null) return;
    pointerFrame.current = window.requestAnimationFrame(() => {
      pointerFrame.current = null;
      if (pendingPointer.current) setPosition(pendingPointer.current);
    });
  }

  useEffect(() => () => {
    if (pointerFrame.current !== null) window.cancelAnimationFrame(pointerFrame.current);
  }, []);

  useEffect(() => {
    if (prefersReducedMotion) return;

    function update() {
      const nextOffset = window.innerWidth < 768 ? 0 : Math.max(-18, Math.min(18, window.scrollY * 0.032));
      setScrollOffset(nextOffset);
      frame.current = null;
    }

    function handleScroll() {
      if (frame.current === null) frame.current = window.requestAnimationFrame(update);
    }

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (frame.current !== null) window.cancelAnimationFrame(frame.current);
    };
  }, [prefersReducedMotion]);

  return (
    <div className="absolute inset-0" onPointerMove={handlePointerMove} aria-hidden="true">
      {/* Unblurred. The photo carried blur-[3px] here and a further
          backdrop-blur-[1px] on the scrim below, which together softened the
          building into a texture. Sharp, it reads as the church it is. */}
      {/* Full bleed at every size. A previous attempt put the photo in a band
          across the top of the phone hero so the whole building fit; it left a
          tall black void underneath with the title floating in it, which read
          as broken. The hero is short on mobile instead (see app/page.tsx), so
          `cover` keeps far more of the building in frame than it did at full
          screen height, and the title sits on the church rather than below it. */}
      <motion.div
        className="absolute inset-0 scale-[1.06] bg-cover bg-center will-change-transform"
        style={{ backgroundImage: "url('/website-bg4.png')" }}
        animate={prefersReducedMotion ? undefined : { x: -position.x, y: -position.y + scrollOffset }}
        transition={{ type: "spring", stiffness: 44, damping: 32, mass: 0.9 }}
      />
      <motion.div
        className="absolute inset-[-3%] bg-[radial-gradient(circle_at_50%_28%,rgba(214,163,61,0.24),transparent_28%)]"
        animate={prefersReducedMotion ? undefined : { x: position.x * 0.35, y: position.y * 0.35 }}
        transition={{ type: "spring", stiffness: 42, damping: 30, mass: 0.9 }}
      />
      <div className="absolute inset-0 bg-black/32" />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(18,18,17,0.18)_0%,rgba(28,24,18,0.28)_42%,rgba(10,10,9,0.72)_100%),linear-gradient(90deg,rgba(8,10,10,0.34)_0%,rgba(214,163,61,0.08)_48%,rgba(8,10,10,0.34)_100%)]" />
      <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-white/10 to-transparent" />
    </div>
  );
}

export function HeroNav() {
  return (
    <div className="relative hidden items-center gap-1 lg:flex">
      {navPreview.map((item) => (
        <a
          key={item.href}
          href={item.href}
          title={item.detail}
          className="focus-ring min-h-10 rounded-full px-3 py-2 text-sm font-semibold text-white/74 transition-[background-color,color,transform,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:bg-white/10 hover:text-white hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] active:scale-[0.96]"
        >
          {item.label}
        </a>
      ))}
    </div>
  );
}

export function HeroMenu() {
  const prefersReducedMotion = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(menuItems[1]);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  /**
   * Lock the page while the menu is open.
   *
   * Without this the overlay had no scroll of its own and no lock beneath it, so
   * a drag inside the menu scrolled the page behind instead. Same treatment as
   * AdminSidebar's drawer and members/Modal: remember the previous overflow
   * rather than assuming "visible", since something else may already have set it.
   */
  useEffect(() => {
    if (!open) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.stopPropagation();
        setOpen(false);
      }
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);
    panelRef.current?.querySelector<HTMLElement>("a, button")?.focus();

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      triggerRef.current?.focus();
    };
  }, [open]);

  return (
    <div className="relative z-20 mt-6 flex flex-col items-center gap-1.5 md:mt-8">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        className="focus-ring group flex min-h-12 min-w-16 flex-col items-center justify-center gap-1.5 text-white/88"
        aria-label="Open navigation menu"
        aria-expanded={open}
      >
        <span className="flex h-11 w-16 flex-col items-center justify-center gap-[7px] rounded-full transition-transform duration-300 group-hover:scale-[1.04] group-active:scale-[0.96]">
          <span className="h-[3px] w-11 rounded-full bg-white shadow-[0_0_16px_rgba(255,255,255,0.28)] transition-[width,background-color,box-shadow] duration-300 group-hover:w-14 group-hover:bg-brass group-hover:shadow-[0_0_22px_rgba(198,161,91,0.72)]" />
          <span className="h-[3px] w-9 rounded-full bg-brass shadow-[0_0_22px_rgba(198,161,91,0.62)] transition-[width,background-color,box-shadow] duration-300 group-hover:w-8" />
          <span className="h-[3px] w-11 rounded-full bg-white shadow-[0_0_16px_rgba(255,255,255,0.28)] transition-[width,background-color,box-shadow] duration-300 group-hover:w-14 group-hover:bg-brass group-hover:shadow-[0_0_22px_rgba(198,161,91,0.72)]" />
        </span>
        <span className="font-sans-ui text-xs uppercase tracking-[0.14em] md:text-sm">Menu</span>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            onClick={() => setOpen(false)}
            // overscroll-contain is the part that stops a scroll reaching the end
            // of the panel from chaining into the page behind it. items-start
            // rather than centred so a panel taller than the phone can scroll
            // instead of being clipped at both ends.
            className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto overscroll-contain bg-charcoal/70 px-4 py-6 backdrop-blur-xl"
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={prefersReducedMotion ? undefined : { opacity: 1 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <motion.div
              ref={panelRef}
              onClick={(event) => event.stopPropagation()}
              className="my-auto w-full max-w-lg rounded-[2rem] bg-[linear-gradient(145deg,rgba(255,250,239,0.94),rgba(227,209,171,0.9))] p-4 text-ink shadow-[0_26px_90px_rgba(0,0,0,0.38)]"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 18, scale: 0.98 }}
              animate={prefersReducedMotion ? undefined : { opacity: 1, y: 0, scale: 1 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: 10, scale: 0.98 }}
              transition={{ type: "spring", duration: 0.3, bounce: 0 }}
            >
              <div className="flex items-center justify-between gap-4 px-2 pb-3">
                <div>
                  <p className="font-sans-ui text-xs font-black uppercase tracking-[0.2em] text-cedar">MCC</p>
                  <p className="mt-1 text-2xl font-black">Go where you need.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="focus-ring grid h-11 w-11 place-items-center rounded-full bg-charcoal text-white transition-transform duration-200 hover:scale-105 active:scale-[0.96]"
                  aria-label="Close navigation menu"
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>
              <div className="grid gap-3 md:grid-cols-[1fr_0.85fr]">
                <div className="grid gap-2">
                {menuItems.map((item, index) => (
                  <motion.a
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    onMouseEnter={() => setActive(item)}
                    onFocus={() => setActive(item)}
                    className="focus-ring flex min-h-12 items-center justify-between rounded-[1.35rem] bg-white/56 px-4 text-left font-sans-ui font-bold text-charcoal shadow-[inset_0_1px_0_rgba(255,255,255,0.7)] transition-[background-color,transform,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:bg-white hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.82),0_10px_28px_rgba(33,29,22,0.11)] active:scale-[0.96]"
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                    animate={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
                    transition={{ duration: 0.24, delay: index * 0.035 }}
                  >
                    <span>{item.label}</span>
                    <span className="tabular-nums text-sm text-brass">{String(index + 1).padStart(2, "0")}</span>
                  </motion.a>
                ))}
                </div>
                <motion.div
                  className="hidden min-h-full rounded-[1.45rem] bg-charcoal p-5 text-left text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] md:block"
                  initial={false}
                  animate={prefersReducedMotion ? undefined : { opacity: 1, x: 0 }}
                  transition={{ type: "spring", duration: 0.28, bounce: 0 }}
                >
                  <p className="text-xs font-black uppercase tracking-[0.2em] text-brass">Preview</p>
                  <h3 className="mt-3 text-3xl font-black">{active.label}</h3>
                  <p className="mt-3 font-sans-ui text-sm leading-6 text-white/70">{active.detail}</p>
                  <div className="mt-6 flex items-center gap-2 font-sans-ui text-sm font-bold text-brass">
                    Open section <ArrowUpRight size={16} aria-hidden="true" />
                  </div>
                </motion.div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

type HeroAction = {
  label: string;
  href: string;
  icon: "visit" | "ministry" | "prayer";
};

export function HeroQuickActions({ actions }: { actions?: HeroAction[] }) {
  const items = actions?.length
    ? actions
    : [
        { label: "Visit Sunday", href: "/visit", icon: "visit" as const },
        { label: "Join a ministry", href: "/departments", icon: "ministry" as const },
        { label: "Ask for prayer", href: "/visit", icon: "prayer" as const }
      ];
  const iconByType = {
    visit: MapPin,
    ministry: HeartHandshake,
    prayer: MessageCircle
  };

  return (
    <div className="font-sans-ui mt-6 flex flex-wrap items-center justify-center gap-2">
      {items.map((item) => {
        const Icon = iconByType[item.icon];
        return (
          <a
            key={`${item.href}-${item.label}`}
            href={item.href}
            className="focus-ring group inline-flex min-h-10 items-center gap-2 rounded-full bg-white/14 px-4 text-sm font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_12px_32px_rgba(0,0,0,0.16)] backdrop-blur-xl transition-[transform,background-color,color,box-shadow] duration-200 hover:-translate-y-0.5 hover:bg-white hover:text-charcoal hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_16px_38px_rgba(198,161,91,0.22)] active:scale-[0.96]"
          >
            <Icon size={16} className="transition-transform duration-200 group-hover:scale-110" aria-hidden="true" />
            {item.label}
          </a>
        );
      })}
    </div>
  );
}
