import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminAccess } from "@/lib/adminGuard";
import { adminAiText } from "@/lib/ai";
import { aiTokenBudget, consumeAiQuota } from "@/lib/aiQuota";
import { auditAdmin } from "@/lib/audit";
import { readJsonBody } from "@/lib/http";
import { readDb } from "@/lib/store";

const ReportSchema = z.object({
  transcript: z.string().trim().min(20).max(100_000).optional(),
  rawVoiceTranscript: z.string().trim().min(20).max(100_000).optional(),
  text: z.string().trim().min(20).max(100_000).optional()
});

export async function POST(request: Request) {
  const gate = await requireAdminAccess("view_ai_insights", "structure reports");
  if (gate.error) return gate.error;

  const parsed = await readJsonBody(request, 256 * 1024);
  if (!parsed.ok) return parsed.response;

  const body = ReportSchema.safeParse(parsed.data);
  if (!body.success) return NextResponse.json({ ok: false, error: "Report text is required." }, { status: 400 });

  const transcript = body.data.transcript || body.data.rawVoiceTranscript || body.data.text || "";
  if (!transcript) return NextResponse.json({ ok: false, error: "Report text is required." }, { status: 400 });

  const budget = aiTokenBudget(gate.admin.id);
  if (!budget.allowed) return NextResponse.json({ ok: false, error: budget.reason }, { status: 429 });

  const quota = consumeAiQuota(gate.admin.id);
  if (!quota.allowed) return NextResponse.json({ ok: false, error: quota.reason }, { status: 429 });

  const db = await readDb();
  const result = await adminAiText(db, "Structure a department report into activities, attendance, achievements, challenges, testimonies, support needs, next plans, completed tasks, and pending tasks. Keep it draft-only for admin review.", transcript, gate.admin.id);
  await auditAdmin(gate.admin, "ai.generated", "departmentReports", "structure-report", {
    source: result.ok ? result.provider : "unavailable",
    inputChars: transcript.length,
    inputTokens: result.usage?.inputTokens ?? null,
    outputTokens: result.usage?.outputTokens ?? null
  });
  if (!result.ok) return NextResponse.json({ ok: false, error: "AI structuring is not configured. Save the transcript manually." }, { status: 503 });
  return NextResponse.json({ ok: true, data: { summary: result.text, provider: result.provider, reviewRequired: true } });
}
