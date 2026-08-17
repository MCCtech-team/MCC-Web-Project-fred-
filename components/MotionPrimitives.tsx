"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";

type RevealProps = {
  children: ReactNode;
  className?: string;
  delay?: number;
};

export function Reveal({ children, className, delay = 0 }: RevealProps) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.div
      className={className}
      initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
      whileInView={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1], delay }}
    >
      {children}
    </motion.div>
  );
}

export function LiftCard({ children, className }: { children: ReactNode; className?: string }) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.div
      className={className}
      whileHover={prefersReducedMotion ? undefined : { y: -5 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}

/**
 * LiftCard animates transform only, so a card using it moves but never picks up
 * light. GlassCard pairs the lift with the .glass-interactive shadow/glow
 * transition from globals.css, which is what makes the surface read as raised
 * rather than merely displaced.
 *
 * Use this for admin cards; keep LiftCard for the public page, which already
 * supplies its own arbitrary shadows.
 */
export function GlassCard({
  children,
  className,
  interactive = true
}: {
  children: ReactNode;
  className?: string;
  interactive?: boolean;
}) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.div
      className={`glass-panel${interactive ? " glass-interactive" : ""}${className ? ` ${className}` : ""}`}
      whileHover={prefersReducedMotion || !interactive ? undefined : { y: -2 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

/**
 * Staggered entrance for lists and grids.
 *
 * Callers were hand-computing `delay={index * 0.04}` on every Reveal. This does
 * the same thing from one place, and caps the total so a hundred-row table does
 * not spend four seconds fading in.
 */
export function Stagger({
  children,
  className,
  index = 0,
  step = 0.04,
  maxDelay = 0.32
}: {
  children: ReactNode;
  className?: string;
  index?: number;
  step?: number;
  maxDelay?: number;
}) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.div
      className={className}
      initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
      animate={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
      transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1], delay: Math.min(index * step, maxDelay) }}
    >
      {children}
    </motion.div>
  );
}
