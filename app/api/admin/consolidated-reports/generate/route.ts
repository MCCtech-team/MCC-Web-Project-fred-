import { NextResponse } from "next/server";
import { currentAdmin } from "@/lib/auth";
import { adminAiText } from "@/lib/ai";
import { hasPermission } from "@/lib/permissions";
import { readDb, saveRecord } from "@/lib/store";
import { sanitizeSupabaseError } from "@/lib/supabase";

export async function POST(request: Request) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ ok: false, error: "Admin login required." }, { status: 401 });
  if (!hasPermission(admin.role, "manage_secretariat_reports")) return NextResponse.json({ ok: false, error: "Secretariat report access required." }, { status: 403 });

  try {
    const body = await request.json().catch(() => ({}));
    const db = await readDb();
    const reportingMonth = String(body.reportingMonth || new Date().toISOString().slice(0, 7));
    const reports = db.departmentReports.filter((report) => report.reportingMonth === reportingMonth);
    const summary = reports.length
      ? reports.map((report) => `${report.departmentName}: ${report.achievements || report.activitiesCompleted || "Report submitted."}`).join("\n")
      : "No department reports submitted for this period yet.";
    const ai = reports.length
      ? await adminAiText(db, "Synthesize department reports into a consolidated leadership insight with comparisons and action recommendations. Keep it draft-only for admin review.", summary)
      : null;
    const nextDb = await saveRecord("consolidatedReports", "create", undefined, {
      title: `Consolidated Report ${reportingMonth}`,
      reportCycleId: String(body.reportCycleId || ""),
      periodStart: `${reportingMonth}-01`,
      periodEnd: "",
      summary,
      departmentComparisonJson: { submitted: reports.length, totalDepartments: db.departments.length },
      insights: ai?.ok ? ai.text : "AI insights not configured. Manual report summary was created.",
      recommendations: "Review missing department reports and convert action items into tasks. AI output is draft-only and must be reviewed before final use.",
      generatedBy: admin.id,
      createdAt: new Date().toISOString()
    });
    return NextResponse.json({ ok: true, db: nextDb });
  } catch (error) {
    return NextResponse.json({ ok: false, error: `Failed to generate consolidated report: ${sanitizeSupabaseError(error)}` }, { status: 500 });
  }
}
