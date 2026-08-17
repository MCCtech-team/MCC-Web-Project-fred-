import { NextResponse } from "next/server";
import { currentAdmin } from "@/lib/auth";
import { adminAiText } from "@/lib/ai";
import { hasPermission } from "@/lib/permissions";
import { readDb } from "@/lib/store";

export async function POST() {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ ok: false, error: "Admin login required." }, { status: 401 });
  if (!hasPermission(admin.role, "view_ai_insights")) return NextResponse.json({ ok: false, error: "AI insights access required." }, { status: 403 });
  const db = await readDb();
  const prompt = JSON.stringify({
    departmentReports: db.departmentReports.slice(0, 30),
    tasks: db.churchTasks.slice(0, 50),
    memberHealthSnapshots: db.memberHealthSnapshots.slice(0, 50),
    attendanceSessions: db.attendanceSessions.slice(0, 20),
    attendanceRecords: db.attendanceRecords.slice(0, 100),
    firstTimers: db.firstTimers.slice(0, 50),
    followUpActions: db.followUpActions.slice(0, 50)
  });
  const result = await adminAiText(db, "Summarize leadership-facing attendance trends, report gaps, follow-up gaps, task risks, and recommended action points. Do not expose this outside the admin dashboard. Mark as draft for admin review.", prompt);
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
