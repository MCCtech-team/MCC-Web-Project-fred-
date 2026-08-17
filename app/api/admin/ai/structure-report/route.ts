import { NextResponse } from "next/server";
import { currentAdmin } from "@/lib/auth";
import { adminAiText } from "@/lib/ai";
import { hasPermission } from "@/lib/permissions";
import { readDb } from "@/lib/store";

export async function POST(request: Request) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ ok: false, error: "Admin login required." }, { status: 401 });
  if (!hasPermission(admin.role, "view_ai_insights")) return NextResponse.json({ ok: false, error: "AI insights access required." }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const transcript = String(body.transcript || body.rawVoiceTranscript || body.text || "");
  if (!transcript.trim()) return NextResponse.json({ ok: false, error: "Report text is required." }, { status: 400 });
  const db = await readDb();
  const result = await adminAiText(db, "Structure a department report into activities, attendance, achievements, challenges, testimonies, support needs, next plans, completed tasks, and pending tasks. Keep it draft-only for admin review.", transcript);
  if (!result.ok) return NextResponse.json({ ok: false, error: "AI structuring is not configured. Save the transcript manually." }, { status: 503 });
  return NextResponse.json({ ok: true, data: { summary: result.text, provider: result.provider, reviewRequired: true } });
}
