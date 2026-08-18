"use client";

import { ClipboardCheck, LayoutGrid, Table2, Trash2 } from "lucide-react";

export type MembersView = "Overview" | "Approvals" | "Spreadsheet" | "Trash";

export const membersViews: MembersView[] = ["Overview", "Approvals", "Spreadsheet", "Trash"];

const icons = {
  Overview: LayoutGrid,
  Approvals: ClipboardCheck,
  Spreadsheet: Table2,
  Trash: Trash2
} as const;

/** Matches the admin tab-bar styling: active pill is bg-ink, inactive is muted. */
export function MembersSegmentedControl({
  value,
  onChange,
  counts
}: {
  value: MembersView;
  onChange: (next: MembersView) => void;
  counts: { members: number | null; trashed: number | null; pending: number | null };
}) {
  const badgeFor = (view: MembersView) => {
    const value =
      view === "Trash" ? counts.trashed : view === "Approvals" ? counts.pending : view === "Overview" ? counts.members : null;
    return typeof value === "number" ? String(value) : view === "Spreadsheet" ? "" : "—";
  };

  return (
    <div role="tablist" aria-label="Members views" className="inline-flex flex-wrap gap-1 rounded-2xl bg-cloud p-1">
      {membersViews.map((view) => {
        const Icon = icons[view];
        const active = value === view;
        const badge = badgeFor(view);
        return (
          <button
            key={view}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(view)}
            className={`focus-ring inline-flex min-h-11 items-center gap-2 rounded-2xl px-4 py-2 text-sm font-bold transition-[background-color,color,transform] duration-200 ${
              active ? "bg-ink text-white" : "text-ink/70 hover:-translate-y-0.5 hover:bg-white"
            }`}
          >
            <Icon size={16} aria-hidden="true" />
            {view}
            {badge && (
              <span
                className={`font-sans-ui rounded-full px-2 py-0.5 text-xs font-bold tabular-nums ${
                  active
                    ? "bg-white/15 text-white"
                    : view === "Approvals" && counts.pending
                      ? "bg-brass/25 text-[#8a6a26]"
                      : "bg-white text-ink/60"
                }`}
              >
                {badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
