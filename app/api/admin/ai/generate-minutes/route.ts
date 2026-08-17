import { NextResponse } from "next/server";
import { currentAdmin } from "@/lib/auth";
import { adminAiText } from "@/lib/ai";
import { hasPermission } from "@/lib/permissions";
import { readDb } from "@/lib/store";

export async function POST(request: Request) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ ok: false, error: "Admin login required." }, { status: 401 });
  if (!hasPermission(admin.role, "manage_meeting_minutes")) return NextResponse.json({ ok: false, error: "Meeting minutes access required." }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const transcript = String(body.transcript || body.rawTranscript || body.text || "");
  if (!transcript.trim()) return NextResponse.json({ ok: false, error: "Meeting transcript is required." }, { status: 400 });
  const db = await readDb();
  const result = await adminAiText(db, "Convert this transcript into structured meeting minutes with attendees if present, agenda, discussions, resolutions, and action items. Keep it draft-only for admin review.", transcript);
  if (!result.ok) return NextResponse.json({ ok: false, error: "AI minutes generation is not configured. Enter minutes manually." }, { status: 503 });
  return NextResponse.json({ ok: true, data: { minutes: result.text, provider: result.provider, reviewRequired: true } });
}
