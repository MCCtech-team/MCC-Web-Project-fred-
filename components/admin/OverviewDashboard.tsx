"use client";

import { useMemo, type FormEvent, type ReactNode } from "react";
import {
  AlertTriangle,
  Bot,
  CalendarDays,
  ClipboardList,
  HeartPulse,
  Send,
  Sparkles,
  UserPlus,
  Users
} from "lucide-react";
import type { DashboardCounts } from "@/lib/types";
import { Card, CardHeader, CardInset } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Stagger } from "@/components/MotionPrimitives";
import { cn } from "@/lib/cn";

/**
 * The Overview tab.
 *
 * It used to be a flat 5-tile grid, then a flat 4-tile grid, then the AI box --
 * fourteen equally-weighted numbers with no story and no indication of where
 * any of them came from. This gives it a hierarchy: the five figures a pastor
 * actually opens the dashboard for, then health, then operations, then the AI
 * drafting tool.
 *
 * Every tile states its source table. That is deliberate: the complaint that
 * the dashboard "doesn't feed from true data" was partly that a null count and
 * a real zero rendered identically as an em-dash with no explanation.
 */

type Metric = {
  label: string;
  value: number | null | undefined;
  source: string;
  icon?: ReactNode;
  tone?: "default" | "good" | "warn" | "bad";
};

const toneRing: Record<NonNullable<Metric["tone"]>, string> = {
  default: "",
  good: "ring-1 ring-moss/25",
  warn: "ring-1 ring-brass/35",
  bad: "ring-1 ring-wine/25"
};

const toneText: Record<NonNullable<Metric["tone"]>, string> = {
  default: "text-ink",
  good: "text-moss",
  warn: "text-[#8a6a26]",
  bad: "text-wine"
};

function HeroMetric({ metric, index }: { metric: Metric; index: number }) {
  const unavailable = metric.value === null || metric.value === undefined;
  return (
    <Stagger index={index}>
      <div
        className={cn(
          "glass-panel glass-interactive h-full rounded-3xl p-5",
          metric.tone && toneRing[metric.tone]
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <p className="font-sans-ui text-xs font-black uppercase tracking-[0.16em] text-ink/50">{metric.label}</p>
          {metric.icon && <span className="shrink-0 text-brass">{metric.icon}</span>}
        </div>
        <p
          className={cn(
            "font-sans-ui mt-3 text-4xl font-black tabular-nums",
            unavailable ? "text-ink/25" : toneText[metric.tone || "default"]
          )}
        >
          {unavailable ? "—" : metric.value}
        </p>
        <p className="font-sans-ui mt-2 text-[0.7rem] leading-4 text-ink/40">
          {unavailable ? "Count unavailable — query failed" : `from ${metric.source}`}
        </p>
      </div>
    </Stagger>
  );
}

function SmallMetric({ metric }: { metric: Metric }) {
  const unavailable = metric.value === null || metric.value === undefined;
  return (
    <CardInset className="min-w-0">
      <p className="font-sans-ui text-xs font-bold uppercase tracking-[0.12em] text-ink/50">{metric.label}</p>
      <p
        className={cn(
          "font-sans-ui mt-1.5 text-2xl font-black tabular-nums",
          unavailable ? "text-ink/25" : toneText[metric.tone || "default"]
        )}
      >
        {unavailable ? "—" : metric.value}
      </p>
      <p className="font-sans-ui mt-1 text-[0.65rem] text-ink/40">
        {unavailable ? "unavailable" : metric.source}
      </p>
    </CardInset>
  );
}

export function OverviewDashboard({
  counts,
  countsConnected,
  aiPrompt,
  aiDraft,
  loading,
  onAiPromptChange,
  onAiSubmit
}: {
  counts: DashboardCounts;
  countsConnected: boolean;
  aiPrompt: string;
  aiDraft: string;
  loading: boolean;
  onAiPromptChange: (value: string) => void;
  onAiSubmit: (event: FormEvent) => void;
}) {
  const hero = useMemo<Metric[]>(
    () => [
      { label: "Members", value: counts.members, source: "members", icon: <Users size={18} /> },
      { label: "Active members", value: counts.activeMembers, source: "members", icon: <Users size={18} />, tone: "good" },
      {
        label: "First-timers this month",
        value: counts.firstTimersThisMonth,
        source: "first_timers",
        icon: <UserPlus size={18} />
      },
      {
        label: "Attendance this week",
        value: counts.attendanceThisWeek,
        source: "attendance_records",
        icon: <CalendarDays size={18} />
      },
      {
        label: "Pending follow-ups",
        value: counts.pendingFollowUps,
        source: "follow_up_actions",
        icon: <AlertTriangle size={18} />,
        tone: "warn"
      }
    ],
    [counts]
  );

  const health = useMemo<Metric[]>(
    () => [
      { label: "Green", value: counts.healthGreen, source: "member_health_snapshots", tone: "good" },
      { label: "Yellow", value: counts.healthYellow, source: "member_health_snapshots", tone: "warn" },
      { label: "Red", value: counts.healthRed, source: "member_health_snapshots", tone: "bad" }
    ],
    [counts]
  );

  const operations = useMemo<Metric[]>(
    () => [
      { label: "Open tasks", value: counts.openTasks, source: "church_tasks" },
      { label: "Overdue tasks", value: counts.overdueTasks, source: "church_tasks", tone: "bad" },
      { label: "Reports submitted", value: counts.submittedDepartmentReports, source: "department_reports" },
      { label: "Missing reports", value: counts.missingDepartmentReports, source: "derived", tone: "warn" },
      { label: "Active forms", value: counts.activeForms, source: "custom_forms" },
      { label: "Attendance sessions", value: counts.attendanceSessions, source: "attendance_sessions" }
    ],
    [counts]
  );

  const content = useMemo<Metric[]>(
    () => [
      { label: "Events", value: counts.events, source: "events" },
      { label: "Departments", value: counts.departments, source: "departments" },
      { label: "New visitors", value: counts.newVisitors, source: "visitors", tone: "warn" },
      { label: "Unread AI", value: counts.unreadAi, source: "ai_chat_logs" },
      { label: "Admins", value: counts.admins, source: "admin_users" }
    ],
    [counts]
  );

  return (
    <>
      {!countsConnected && (
        <div role="alert" className="glass-panel rounded-3xl p-4 ring-1 ring-wine/25">
          <p className="font-sans-ui text-sm font-black uppercase tracking-[0.14em] text-wine">Counts unavailable</p>
          <p className="font-sans-ui mt-1 text-sm leading-6 text-ink">
            The dashboard could not reach the counting queries. The figures below are not zero — they are unknown.
          </p>
        </div>
      )}

      <section aria-label="Key figures" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {hero.map((metric, index) => (
          <HeroMetric key={metric.label} metric={metric} index={index} />
        ))}
      </section>

      <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <Card>
          <CardHeader
            eyebrow="Care"
            title="Member health"
            subtitle="Green: consistent. Yellow: irregular. Red: missed 3+ expected meetings or inactive."
          />
          <div className="grid gap-3 sm:grid-cols-3">
            {health.map((metric) => (
              <SmallMetric key={metric.label} metric={metric} />
            ))}
          </div>
          <p className="font-sans-ui mt-4 flex items-center gap-2 text-xs text-ink/45">
            <HeartPulse size={14} aria-hidden="true" className="text-clay" />
            Counted server-side across every snapshot, not the page&rsquo;s loaded window.
          </p>
        </Card>

        <Card>
          <CardHeader eyebrow="Operations" title="Church operations" subtitle="Live counts from Supabase." />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {operations.map((metric) => (
              <SmallMetric key={metric.label} metric={metric} />
            ))}
          </div>
          <p className="font-sans-ui mt-4 flex items-center gap-2 text-xs text-ink/45">
            <ClipboardList size={14} aria-hidden="true" className="text-clay" />
            &ldquo;Missing reports&rdquo; is derived: departments minus submitted reports.
          </p>
        </Card>
      </div>

      <Card>
        <CardHeader eyebrow="Public site" title="Content and engagement" />
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {content.map((metric) => (
            <SmallMetric key={metric.label} metric={metric} />
          ))}
        </div>
      </Card>

      <Card>
        <CardHeader
          eyebrow="Assistant"
          title="Admin AI assistant"
          subtitle="Drafts only. Admin approval still controls publishing and sending."
          actions={<Bot className="text-brass" aria-hidden="true" />}
        />
        <form onSubmit={onAiSubmit} className="grid gap-3">
          <textarea
            className="focus-ring font-sans-ui min-h-28 w-full rounded-2xl border border-moss/15 bg-white/80 px-4 py-3 text-sm leading-6 text-ink backdrop-blur transition-[border-color,box-shadow,background-color] duration-200 ease-house placeholder:text-ink/60 hover:border-moss/30 focus:border-brass/60 focus:bg-white focus:shadow-[0_0_0_4px_rgba(198,161,91,0.14)]"
            value={aiPrompt}
            onChange={(event) => onAiPromptChange(event.target.value)}
            aria-label="Prompt for the admin AI assistant"
          />
          <div>
            <Button type="submit" disabled={loading}>
              <Send size={18} aria-hidden="true" /> {loading ? "Drafting..." : "Generate draft"}
            </Button>
          </div>
        </form>
        {aiDraft && (
          <div className="glass-inset mt-4 rounded-2xl p-4">
            <p className="font-sans-ui mb-2 flex items-center gap-2 text-xs font-black uppercase tracking-[0.14em] text-clay">
              <Sparkles size={13} aria-hidden="true" /> Draft
            </p>
            <pre className="font-sans-ui whitespace-pre-wrap text-sm leading-6 text-ink">{aiDraft}</pre>
          </div>
        )}
      </Card>
    </>
  );
}
