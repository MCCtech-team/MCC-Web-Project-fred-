import type { Member } from "@/lib/types";

/**
 * Recharts needs literal colours, not Tailwind class names, so these mirror
 * tailwind.config.ts. Keep them in sync if the palette changes.
 */
export const chartColors = {
  ink: "#171717",
  moss: "#304b43",
  gold: "#c6a15b",
  clay: "#8f5b49",
  wine: "#6d3133",
  stone: "#6f6b63",
  pewter: "#a6a198",
  smoke: "#e8e3d8",
  cloud: "#ebe6dc",
  cream: "#f7f3ea"
} as const;

/** One colour per membership status, warm-to-cool by how engaged the status is. */
export const statusColor: Record<Member["membershipStatus"], string> = {
  active: chartColors.moss,
  pending_review: chartColors.gold,
  inconsistent: chartColors.pewter,
  relocated: chartColors.stone,
  graduated: chartColors.clay,
  transferred: chartColors.stone,
  inactive: chartColors.wine,
  archived: chartColors.ink
};

/** "pending_review" -> "Pending review" */
export function humanizeStatus(status: string) {
  const text = status.replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export const axisTick = { fill: chartColors.stone, fontSize: 12 } as const;

export const tooltipStyle = {
  borderRadius: 16,
  border: `1px solid ${chartColors.smoke}`,
  fontSize: 13,
  boxShadow: "0 18px 52px rgba(33, 29, 22, 0.1)"
} as const;
