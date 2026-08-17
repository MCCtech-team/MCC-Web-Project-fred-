"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import type { MemberMetrics } from "@/lib/types";
import { axisTick, chartColors, humanizeStatus, statusColor, tooltipStyle } from "./chartTheme";

function ChartCard({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="min-w-0 rounded-3xl bg-white p-5 shadow-soft">
      <h3 className="text-lg font-bold text-ink">{title}</h3>
      {hint && <p className="mt-1 text-sm text-ink/60">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** Placeholder copy instead of an empty axis frame, which would imply a real zero. */
function ChartNotice({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-[220px] place-items-center rounded-2xl bg-cloud px-4 text-center">
      <p className="text-sm font-semibold text-ink/60">{children}</p>
    </div>
  );
}

export function MemberCharts({ metrics }: { metrics: MemberMetrics | null }) {
  if (!metrics || !metrics.connected) {
    return (
      <div className="grid gap-5 lg:grid-cols-2">
        <ChartCard title="Joins over time">
          <ChartNotice>Charts need live Supabase data. {metrics?.note || ""}</ChartNotice>
        </ChartCard>
        <ChartCard title="Membership status">
          <ChartNotice>Charts need live Supabase data.</ChartNotice>
        </ChartCard>
      </div>
    );
  }

  if ((metrics.total || 0) === 0) {
    return (
      <div className="grid gap-5 lg:grid-cols-2">
        <ChartCard title="Joins over time">
          <ChartNotice>No members yet. Charts appear once people register.</ChartNotice>
        </ChartCard>
        <ChartCard title="Membership status">
          <ChartNotice>No members yet.</ChartNotice>
        </ChartCard>
      </div>
    );
  }

  const buckets = metrics.buckets;
  // A short series makes the sweep animation look broken rather than lively.
  const animate = buckets.length >= 4;
  const noJoinsInWindow = buckets.every((bucket) => bucket.joined === 0);

  const statusData = (metrics.byStatus || []).filter((entry) => entry.value > 0);
  const genderData = metrics.genderSplit || [];
  const engagementData = metrics.engagement || [];
  const genderPalette = [chartColors.moss, chartColors.gold, chartColors.pewter, chartColors.clay, chartColors.stone];

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <ChartCard
        title="Joins over time"
        hint={noJoinsInWindow ? "No joins in the selected window. The running total reflects earlier members." : "Bars are new members; the line is the running total."}
      >
        <ResponsiveContainer width="100%" height={260}>
          <ComposedChart data={buckets} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
            <CartesianGrid stroke={chartColors.smoke} vertical={false} />
            <XAxis dataKey="label" tick={axisTick} stroke={chartColors.smoke} interval="preserveStartEnd" />
            <YAxis yAxisId="left" allowDecimals={false} domain={[0, "auto"]} tick={axisTick} stroke={chartColors.smoke} />
            <YAxis yAxisId="right" orientation="right" allowDecimals={false} domain={[0, "auto"]} tick={axisTick} stroke={chartColors.smoke} />
            <Tooltip contentStyle={tooltipStyle} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar yAxisId="left" name="Joined" dataKey="joined" fill={chartColors.moss} radius={[6, 6, 0, 0]} isAnimationActive={animate} />
            <Line
              yAxisId="right"
              name="Total members"
              type="monotone"
              dataKey="cumulative"
              stroke={chartColors.gold}
              strokeWidth={2}
              dot={false}
              isAnimationActive={animate}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title="Membership status" hint="Every status currently in use.">
        {statusData.length === 0 ? (
          <ChartNotice>No statuses recorded.</ChartNotice>
        ) : (
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={statusData} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
              <CartesianGrid stroke={chartColors.smoke} horizontal={false} />
              <XAxis type="number" allowDecimals={false} domain={[0, "auto"]} tick={axisTick} stroke={chartColors.smoke} />
              <YAxis
                type="category"
                dataKey="name"
                width={122}
                tick={axisTick}
                stroke={chartColors.smoke}
                tickFormatter={humanizeStatus}
              />
              <Tooltip contentStyle={tooltipStyle} labelFormatter={(label) => humanizeStatus(String(label ?? ""))} />
              <Bar name="Members" dataKey="value" radius={[0, 6, 6, 0]} isAnimationActive={statusData.length >= 4}>
                {statusData.map((entry) => (
                  <Cell key={entry.name} fill={statusColor[entry.name as keyof typeof statusColor] || chartColors.stone} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </ChartCard>

      <ChartCard title="Gender split" hint="Only members with gender recorded.">
        {genderData.length === 0 ? (
          <ChartNotice>Gender is not recorded for these members.</ChartNotice>
        ) : (
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie data={genderData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={82} paddingAngle={2} isAnimationActive={false}>
                {genderData.map((entry, index) => (
                  <Cell key={entry.name} fill={genderPalette[index % genderPalette.length]} />
                ))}
              </Pie>
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
            </PieChart>
          </ResponsiveContainer>
        )}
      </ChartCard>

      <ChartCard title="Engagement" hint="How many members are connected to a group or milestone.">
        {engagementData.length === 0 ? (
          <ChartNotice>No engagement data yet.</ChartNotice>
        ) : (
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={engagementData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
              <CartesianGrid stroke={chartColors.smoke} vertical={false} />
              <XAxis dataKey="name" tick={axisTick} stroke={chartColors.smoke} interval={0} />
              <YAxis allowDecimals={false} domain={[0, "auto"]} tick={axisTick} stroke={chartColors.smoke} />
              <Tooltip contentStyle={tooltipStyle} />
              <Bar name="Members" dataKey="value" radius={[6, 6, 0, 0]} isAnimationActive={false}>
                {engagementData.map((entry, index) => (
                  <Cell key={entry.name} fill={[chartColors.moss, chartColors.gold, chartColors.clay, chartColors.stone][index % 4]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </ChartCard>
    </div>
  );
}
