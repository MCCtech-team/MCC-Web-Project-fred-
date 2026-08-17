"use client";

import type { MemberMetrics, MemberPeriod } from "@/lib/types";

const newLabel: Record<MemberPeriod, string> = {
  daily: "Joined (30 days)",
  weekly: "Joined (12 weeks)",
  monthly: "Joined (12 months)",
  yearly: "Joined (5 years)"
};

/**
 * Missing data renders as an em dash, never a zero — the same rule the Overview
 * tab follows, so an unreachable database can't be mistaken for an empty church.
 */
function formatMetricValue(value: number | null | undefined) {
  return typeof value === "number" ? String(value) : "—";
}

export function MemberMetricsBoard({ metrics, loading }: { metrics: MemberMetrics | null; loading: boolean }) {
  const tiles: Array<[string, number | null | undefined]> = [
    ["Total members", metrics?.total],
    [newLabel[metrics?.period || "monthly"], metrics?.newInPeriod],
    ["Active", metrics?.byStatus?.find((entry) => entry.name === "active")?.value],
    ["Pending review", metrics?.byStatus?.find((entry) => entry.name === "pending_review")?.value],
    ["In a department", metrics?.withDepartment],
    ["In a growth group", metrics?.withGrowthGroup],
    ["Baptism recorded", metrics?.baptized],
    ["In Trash", metrics?.trashed]
  ];

  return (
    <section className="rounded-3xl bg-white p-5 shadow-soft">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-2xl font-bold text-ink">Membership overview</h2>
        {loading ? (
          <p className="text-sm font-semibold text-ink/50">Loading live counts...</p>
        ) : metrics && !metrics.connected ? (
          <p className="text-sm font-semibold text-clay">{metrics.note || "Live counts unavailable"}</p>
        ) : (
          <p className="text-sm text-ink/65">Live Supabase counts. Trashed members are excluded from every total.</p>
        )}
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map(([label, value]) => (
          <div key={label} className="min-w-0 rounded-2xl bg-cloud p-4">
            <p className="text-sm font-semibold text-moss">{label}</p>
            <p className="font-sans-ui mt-2 text-3xl font-bold tabular-nums text-ink">{formatMetricValue(value)}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
