import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Replaces `rounded-3xl bg-white p-5 shadow-soft`, which appeared verbatim
 * about forty times across the admin.
 *
 * `interactive` opts into the hover lift. It is deliberately not the default:
 * a card that lifts under the cursor but does nothing when clicked is a lie
 * about affordance, so only clickable cards should set it.
 */
export function Card({
  children,
  className,
  interactive = false,
  as: Tag = "section"
}: {
  children: ReactNode;
  className?: string;
  interactive?: boolean;
  as?: "section" | "div" | "article";
}) {
  return (
    <Tag className={cn("glass-panel rounded-3xl p-5", interactive && "glass-interactive", className)}>
      {children}
    </Tag>
  );
}

/** The inset tile, replacing the flat `rounded-2xl bg-cloud p-4`. */
export function CardInset({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("glass-inset rounded-2xl p-4", className)}>{children}</div>;
}

/** Section heading + optional supporting line, so the pairing stays consistent. */
export function CardHeader({
  title,
  subtitle,
  eyebrow,
  actions
}: {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        {eyebrow && (
          <p className="font-sans-ui text-xs font-black uppercase tracking-[0.18em] text-clay">{eyebrow}</p>
        )}
        <h2 className="mt-1 text-2xl font-bold text-ink">{title}</h2>
        {subtitle && <p className="font-sans-ui mt-1 text-sm leading-6 text-ink/65">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
