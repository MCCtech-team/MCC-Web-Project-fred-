"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export type SidebarGroup = {
  label: string;
  tabs: string[];
};

type AdminSidebarProps = {
  /** Already permission-filtered by the caller, so gating stays in one place. */
  groups: SidebarGroup[];
  activeTab: string;
  onSelect: (tab: string) => void;
};

/**
 * Admin navigation. A sticky column with its own scroll on desktop; on phones it
 * collapses behind a menu button into a slide-in drawer, because a fixed column
 * would take most of a small screen.
 *
 * The Escape / body-scroll-lock / focus-restore handling mirrors
 * components/members/Modal.tsx -- an open drawer is a modal overlay, so it needs
 * the same treatment.
 */
export function AdminSidebar({ groups, activeTab, onSelect }: AdminSidebarProps) {
  const prefersReducedMotion = useReducedMotion();
  const [open, setOpen] = useState(false);
  const drawerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  // Escape closes, and focus returns to the button that opened it.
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

    const firstLink = drawerRef.current?.querySelector<HTMLElement>("button, a");
    firstLink?.focus();

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      triggerRef.current?.focus();
    };
  }, [open]);

  function handleSelect(tab: string) {
    onSelect(tab);
    setOpen(false);
  }

  const navList = (
    <div className="grid gap-5">
      {groups.map((group) => (
        <div key={group.label} className="grid gap-2">
          <span className="px-2 text-[0.65rem] font-black uppercase tracking-[0.18em] text-ink/35">{group.label}</span>
          <div className="grid gap-1">
            {group.tabs.map((tab) => {
              const isActive = activeTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => handleSelect(tab)}
                  aria-current={isActive ? "page" : undefined}
                  className={`focus-ring font-sans-ui relative isolate min-h-10 rounded-2xl px-4 py-2 text-left text-sm font-bold transition-[color,transform,background-color,box-shadow] duration-200 ease-house ${
                    isActive
                      ? "text-white"
                      : "text-ink/70 hover:-translate-y-0.5 hover:bg-white/70 hover:text-ink hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_10px_24px_rgba(33,29,22,0.1)]"
                  }`}
                >
                  {/* The active pill is a single shared element that slides between
                      items rather than one box per item fading in and out. */}
                  {isActive && (
                    <motion.span
                      layoutId="admin-nav-active"
                      className="absolute inset-0 -z-10 rounded-2xl bg-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_10px_26px_rgba(33,29,22,0.26)]"
                      transition={
                        prefersReducedMotion
                          ? { duration: 0 }
                          : { type: "spring", stiffness: 420, damping: 36, mass: 0.7 }
                      }
                    />
                  )}
                  {tab}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <>
      {/* Mobile: menu button. Hidden once the sidebar is permanently visible. */}
      <div className="lg:hidden">
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={open}
          aria-controls="admin-nav-drawer"
          className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-2xl bg-white px-4 font-bold text-ink shadow-soft"
        >
          <Menu size={18} aria-hidden="true" />
          <span>Menu</span>
          <span className="text-ink/45">/ {activeTab}</span>
        </button>
      </div>

      {/* Desktop: sticky column that scrolls independently of the content. */}
      <nav
        aria-label="Admin sections"
        className="scrollbar-thin sticky top-6 hidden max-h-[calc(100vh-3rem)] overflow-y-auto glass-panel rounded-3xl p-4 lg:block"
      >
        {navList}
      </nav>

      {/* Mobile drawer */}
      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              className="absolute inset-0 bg-ink/45"
              onClick={() => setOpen(false)}
              initial={prefersReducedMotion ? false : { opacity: 0 }}
              animate={prefersReducedMotion ? undefined : { opacity: 1 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0 }}
              transition={{ duration: 0.2 }}
              aria-hidden="true"
            />
            <motion.div
              id="admin-nav-drawer"
              ref={drawerRef}
              role="dialog"
              aria-modal="true"
              aria-label="Admin sections"
              className="scrollbar-thin absolute inset-y-0 left-0 w-[82%] max-w-xs overflow-y-auto bg-white p-4 shadow-[0_24px_70px_rgba(0,0,0,0.28)]"
              initial={prefersReducedMotion ? false : { x: "-100%" }}
              animate={prefersReducedMotion ? undefined : { x: 0 }}
              exit={prefersReducedMotion ? undefined : { x: "-100%" }}
              transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="mb-4 flex items-center justify-between">
                <span className="text-sm font-black uppercase tracking-[0.18em] text-clay">Sections</span>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close menu"
                  className="focus-ring grid h-10 w-10 place-items-center rounded-full border border-moss/20 text-ink"
                >
                  <X size={17} aria-hidden="true" />
                </button>
              </div>
              {navList}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
