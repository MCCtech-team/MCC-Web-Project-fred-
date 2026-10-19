import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminAccess } from "@/lib/adminGuard";
import { adminAiText } from "@/lib/ai";
import { aiTokenBudget, consumeAiQuota } from "@/lib/aiQuota";
import { auditAdmin } from "@/lib/audit";
import { readJsonBody } from "@/lib/http";
import { readDb } from "@/lib/store";

const MinutesSchema = z.object({
  transcript: z.string().trim().min(20).max(200_000).optional(),
  rawTranscript: z.string().trim().min(20).max(200_000).optional(),
  text: z.string().trim().min(20).max(200_000).optional()
});

export async function POST(request: Request) {
  const gate = await requireAdminAccess("manage_meeting_minutes", "generate meeting minutes");
  if (gate.error) return gate.error;

  const parsed = await readJsonBody(request, 256 * 1024);
  if (!parsed.ok) return parsed.response;

  const body = MinutesSchema.safeParse(parsed.data);
  if (!body.success) return NextResponse.json({ ok: false, error: "Meeting transcript is required." }, { status: 400 });

  const transcript = body.data.transcript || body.data.rawTranscript || body.data.text || "";
  if (!transcript) return NextResponse.json({ ok: false, error: "Meeting transcript is required." }, { status: 400 });

  const budget = aiTokenBudget(gate.admin.id);
  if (!budget.allowed) return NextResponse.json({ ok: false, error: budget.reason }, { status: 429 });

  const quota = consumeAiQuota(gate.admin.id);
  if (!quota.allowed) return NextResponse.json({ ok: false, error: quota.reason }, { status: 429 });

  const db = await readDb();
  const result = await adminAiText(db, "Convert this transcript into structured meeting minutes with attendees if present, agenda, discussions, resolutions, and action items. Keep it draft-only for admin review.", transcript, gate.admin.id);
  await auditAdmin(gate.admin, "ai.generated", "meetingMinutes", "generate-minutes", {
    source: result.ok ? result.provider : "unavailable",
    inputChars: transcript.length,
    inputTokens: result.usage?.inputTokens ?? null,
    outputTokens: result.usage?.outputTokens ?? null
  });
  if (!result.ok) return NextResponse.json({ ok: false, error: "AI minutes generation is not configured. Enter minutes manually." }, { status: 503 });
  return NextResponse.json({ ok: true, data: { minutes: result.text, provider: result.provider, reviewRequired: true } });
}
