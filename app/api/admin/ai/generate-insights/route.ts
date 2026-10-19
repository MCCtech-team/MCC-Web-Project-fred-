import { NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/adminGuard";
import { adminAiText } from "@/lib/ai";
import { aiTokenBudget, consumeAiQuota } from "@/lib/aiQuota";
import { auditAdmin } from "@/lib/audit";
import { readDb } from "@/lib/store";

function tally(values: Array<string | undefined | null>) {
  const counts: Record<string, number> = {};
  for (const value of values) {
    const key = String(value || "unknown");
    counts[key] = (counts[key] || 0) + 1;
  }
  return counts;
}

export async function POST() {
  const gate = await requireAdminAccess("view_ai_insights", "generate AI insights");
  if (gate.error) return gate.error;

  const budget = aiTokenBudget(gate.admin.id);
  if (!budget.allowed) return NextResponse.json({ ok: false, error: budget.reason }, { status: 429 });

  const quota = consumeAiQuota(gate.admin.id);
  if (!quota.allowed) return NextResponse.json({ ok: false, error: quota.reason }, { status: 429 });

  const db = await readDb();

  // Aggregates only. This used to send the first 50 health snapshots, 100
  // attendance rows, 50 first-timers and 50 follow-up actions -- names, phone
  // numbers and prayer requests -- to the model provider for a leadership
  // summary that needs none of them. Counts answer the same question.
  const attendanceBySession = db.attendanceSessions.slice(0, 20).map((session) => ({
    type: session.sessionType,
    status: session.status,
    checkIns: db.attendanceRecords.filter((record) => record.sessionId === session.id && record.attendanceStatus === "present").length
  }));

  const prompt = JSON.stringify({
    departmentReports: {
      total: db.departmentReports.length,
      byStatus: tally(db.departmentReports.map((report) => report.status)),
      reportingMonths: tally(db.departmentReports.map((report) => report.reportingMonth))
    },
    tasks: {
      total: db.churchTasks.length,
      byStatus: tally(db.churchTasks.map((task) => task.status)),
      byPriority: tally(db.churchTasks.map((task) => task.priority))
    },
    memberHealth: {
      total: db.memberHealthSnapshots.length,
      byStatus: tally(db.memberHealthSnapshots.map((snapshot) => snapshot.healthStatus))
    },
    attendance: {
      sessions: attendanceBySession.length,
      totalCheckIns: db.attendanceRecords.filter((record) => record.attendanceStatus === "present").length,
      bySession: attendanceBySession
    },
    firstTimers: {
      total: db.firstTimers.length,
      byFollowUpStatus: tally(db.firstTimers.map((item) => item.followUpStatus))
    },
    followUp: {
      total: db.followUpActions.length,
      byStatus: tally(db.followUpActions.map((action) => action.status))
    }
  });

  const result = await adminAiText(db, "Summarize leadership-facing attendance trends, report gaps, follow-up gaps, task risks, and recommended action points. Use only the aggregate counts supplied. Do not expose this outside the admin dashboard. Mark as draft for admin review.", prompt, gate.admin.id);
  await auditAdmin(gate.admin, "ai.generated", "aiInsights", "generate-insights", {
    source: result.ok ? result.provider : "unavailable",
    inputTokens: result.usage?.inputTokens ?? null,
    outputTokens: result.usage?.outputTokens ?? null
  });
  if (!result.ok) return NextResponse.json({ ok: false, error: "AI insights are not configured. Manual reports still work." }, { status: 503 });
  return NextResponse.json({
    ok: true,
    data: {
      summary: result.text,
      provider: result.provider,
      reviewRequired: true
    }
  });
}
