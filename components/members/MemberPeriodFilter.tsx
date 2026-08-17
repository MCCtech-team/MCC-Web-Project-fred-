"use client";

import type { MemberPeriod } from "@/lib/types";

const labels: Record<MemberPeriod, string> = {
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
  yearly: "Yearly"
};

const windowHint: Record<MemberPeriod, string> = {
  daily: "Last 30 days",
  weekly: "Last 12 weeks",
  monthly: "Last 12 months",
  yearly: "Last 5 years"
};

const order: MemberPeriod[] = ["daily", "weekly", "monthly", "yearly"];

export function MemberPeriodFilter({
  value,
  onChange,
  disabled = false
}: {
  value: MemberPeriod;
  onChange: (next: MemberPeriod) => void;
  disabled?: boolean;
}) {
  return (
    <div className="grid gap-2">
      <div role="group" aria-label="Reporting period" className="inline-flex flex-wrap gap-1 rounded-2xl bg-cloud p-1">
        {order.map((period) => {
          const active = value === period;
          return (
            <button
              key={period}
              type="button"
              aria-pressed={active}
              disabled={disabled}
              onClick={() => onChange(period)}
              className={`focus-ring min-h-11 rounded-2xl px-4 py-2 text-sm font-bold transition-[background-color,color,transform] duration-200 disabled:opacity-60 ${
                active ? "bg-ink text-white" : "text-ink/70 hover:-translate-y-0.5 hover:bg-white"
              }`}
            >
              {labels[period]}
            </button>
          );
        })}
      </div>
      <p className="px-1 text-xs font-semibold uppercase tracking-[0.14em] text-ink/45">{windowHint[value]}</p>
    </div>
  );
}
