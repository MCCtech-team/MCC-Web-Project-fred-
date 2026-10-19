import { NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/adminGuard";
import { adminAiText } from "@/lib/ai";
import type { AiRouterResult } from "@/lib/ai/aiRouter";
import { aiTokenBudget, consumeAiQuota } from "@/lib/aiQuota";
import { auditAdmin } from "@/lib/audit";
import { readDb, saveRecordItem } from "@/lib/store";
import { sanitizeSupabaseError } from "@/lib/supabase";
import { readJsonBody } from "@/lib/http";

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

export async function POST(request: Request) {
  const gate = await requireAdminAccess("manage_secretariat_reports", "generate consolidated reports");
  if (gate.error) return gate.error;

  const parsed = await readJsonBody(request, 16 * 1024);
  if (!parsed.ok) return parsed.response;

  const body = (parsed.data && typeof parsed.data === "object" && !Array.isArray(parsed.data))
    ? parsed.data as Record<string, unknown>
    : {};
  const reportingMonth = String(body.reportingMonth || new Date().toISOString().slice(0, 7));
  if (!MONTH_PATTERN.test(reportingMonth)) {
    return NextResponse.json({ ok: false, error: "Choose a valid reporting month." }, { status: 400 });
  }
  const reportCycleId = String(body.reportCycleId || "").slice(0, 100);

  try {
    const db = await readDb();
    // The id is stored on the generated report; an arbitrary client string
    // would point the report at a cycle that does not exist in this workspace.
    if (reportCycleId && !db.secretariatReportCycles.some((cycle) => cycle.id === reportCycleId)) {
      return NextResponse.json({ ok: false, error: "Unknown report cycle." }, { status: 400 });
    }
    const reports = db.departmentReports.filter((report) => report.reportingMonth === reportingMonth);
    const summary = reports.length
      ? reports.map((report) => `${report.departmentName}: ${report.achievements || report.activitiesCompleted || "Report submitted."}`).join("\n")
      : "No department reports submitted for this period yet.";

    let ai: AiRouterResult | null = null;
    if (reports.length) {
      // AI calls are metered per admin and globally. A report-generation loop
      // used to be able to spend the church's provider credit without bound.
      const budget = aiTokenBudget(gate.admin.id);
      if (!budget.allowed) {
        return NextResponse.json({ ok: false, error: budget.reason }, { status: 429 });
      }
      const quota = consumeAiQuota(gate.admin.id);
      if (!quota.allowed) {
        return NextResponse.json({ ok: false, error: quota.reason }, { status: 429 });
      }
      ai = await adminAiText(db, "Synthesize department reports into a consolidated leadership insight with comparisons and action recommendations. Keep it draft-only for admin review.", summary, gate.admin.id);
      await auditAdmin(gate.admin, "ai.generated", "consolidatedReports", reportingMonth, {
        provider: ai && ai.ok ? "configured" : "fallback",
        inputTokens: ai?.usage?.inputTokens ?? null,
        outputTokens: ai?.usage?.outputTokens ?? null
      });
    }

    const saved = await saveRecordItem("consolidatedReports", "create", undefined, {
      title: `Consolidated Report ${reportingMonth}`,
      reportCycleId,
      periodStart: `${reportingMonth}-01`,
      periodEnd: "",
      summary,
      departmentComparisonJson: { submitted: reports.length, totalDepartments: db.departments.length },
      insights: ai?.ok ? ai.text : "AI insights not configured. Manual report summary was created.",
      recommendations: "Review missing department reports and convert action items into tasks. AI output is draft-only and must be reviewed before final use.",
      generatedBy: gate.admin.id,
      createdAt: new Date().toISOString()
    });

    // The saved record only. `db: nextDb` returned every collection, including
    // members and health snapshots, to a report-generating caller.
    return NextResponse.json({ ok: true, data: saved?.item ?? null, reviewRequired: true });
  } catch (error) {
    return NextResponse.json({ ok: false, error: `Failed to generate consolidated report: ${sanitizeSupabaseError(error)}` }, { status: 500 });
  }
}
