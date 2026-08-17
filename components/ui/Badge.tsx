import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type BadgeTone = "neutral" | "success" | "warning" | "danger" | "info";

const tones: Record<BadgeTone, string> = {
  neutral: "bg-ink/8 text-ink/70 ring-ink/10",
  success: "bg-moss/12 text-moss ring-moss/20",
  warning: "bg-brass/18 text-[#8a6a26] ring-brass/30",
  danger: "bg-wine/12 text-wine ring-wine/20",
  info: "bg-clay/12 text-clay ring-clay/20"
};

export function Badge({
  children,
  tone = "neutral",
  className
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "font-sans-ui inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-black uppercase tracking-[0.12em] ring-1",
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

/**
 * Maps the app's record statuses onto tones. Mirrors the logic that was inline
 * in components/StatusBadge.tsx so both agree on what "draft" looks like.
 */
export function toneForStatus(status: string): BadgeTone {
  const value = status.toLowerCase();
  if (["published", "active", "completed", "present", "approved", "green"].includes(value)) return "success";
  if (["draft", "pending", "prepared", "new", "in_progress", "pending_review", "yellow"].includes(value)) return "warning";
  if (["archived", "cancelled", "overdue", "voided", "rejected", "inactive", "red"].includes(value)) return "danger";
  return "neutral";
}
