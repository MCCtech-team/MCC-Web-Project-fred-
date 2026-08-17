import type { ButtonHTMLAttributes, AnchorHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * The admin had three unrelated button recipes -- a solid `bg-ink rounded-2xl`,
 * a `rounded-full border border-moss/20` ghost, and a `rounded-full bg-white
 * ring-1 ring-moss/20` toolbar variant that differed from the ghost only in
 * using ring instead of border for the same visual. None of them had a hover
 * state. These are those three, reconciled, with the house hover applied.
 */
export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md";

const base =
  "focus-ring font-sans-ui inline-flex items-center justify-center gap-2 rounded-2xl font-semibold " +
  "transition-[background-color,box-shadow,transform,border-color,color] duration-200 ease-house " +
  "hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.97] " +
  "disabled:pointer-events-none disabled:opacity-60";

const variants: Record<ButtonVariant, string> = {
  primary:
    "bg-ink text-white shadow-lip hover:bg-charcoal hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_16px_38px_rgba(33,29,22,0.28)]",
  secondary:
    "bg-moss text-white shadow-lip hover:bg-cedar hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_16px_38px_rgba(48,75,67,0.3)]",
  ghost:
    "border border-moss/20 bg-white/70 text-ink backdrop-blur hover:border-brass/45 hover:bg-white hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_14px_32px_rgba(33,29,22,0.12),0_0_26px_rgba(198,161,91,0.18)]",
  danger:
    "bg-wine text-white shadow-lip hover:bg-[#7d3a3c] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_16px_38px_rgba(109,49,51,0.32)]"
};

// min-h-11 is the existing touch-target floor used throughout the app.
const sizes: Record<ButtonSize, string> = {
  sm: "min-h-9 px-3 py-1.5 text-sm",
  md: "min-h-11 px-5 py-3 text-sm"
};

type ButtonProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
} & ButtonHTMLAttributes<HTMLButtonElement>;

export function Button({ variant = "primary", size = "md", className, children, ...rest }: ButtonProps) {
  return (
    <button className={cn(base, variants[variant], sizes[size], className)} {...rest}>
      {children}
    </button>
  );
}

type LinkButtonProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
} & AnchorHTMLAttributes<HTMLAnchorElement>;

export function LinkButton({ variant = "primary", size = "md", className, children, ...rest }: LinkButtonProps) {
  return (
    <a className={cn(base, variants[variant], sizes[size], className)} {...rest}>
      {children}
    </a>
  );
}
