import { NextResponse } from "next/server";
import { z } from "zod";
import { adminDraft } from "@/lib/ai";
import { requireAdminAccess } from "@/lib/adminGuard";
import { aiTokenBudget, consumeAiQuota } from "@/lib/aiQuota";
import { auditAdmin } from "@/lib/audit";
import { readJsonBody } from "@/lib/http";
import { readDb } from "@/lib/store";

const DraftSchema = z.object({
  prompt: z.string().trim().min(3).max(1500)
});

export async function POST(request: Request) {
  // Drafting is a public-content task, and the only roles that can act on the
  // result are the ones that can manage that content. Gating on an AI
  // permission rather than text-editing permission stops a content-only role
  // spending the church's provider quota.
  const gate = await requireAdminAccess("view_ai_insights", "use AI drafting");
  if (gate.error) return gate.error;

  const parsed = await readJsonBody(request, 16 * 1024);
  if (!parsed.ok) return parsed.response;

  const body = DraftSchema.safeParse(parsed.data);
  if (!body.success) return NextResponse.json({ error: "Add a clear drafting request." }, { status: 400 });

  // Requests and tokens are metered separately: a request count cannot bound
  // spend when one request can carry a very large transcript.
  const budget = aiTokenBudget(gate.admin.id);
  if (!budget.allowed) return NextResponse.json({ error: budget.reason }, { status: 429 });

  const quota = consumeAiQuota(gate.admin.id);
  if (!quota.allowed) return NextResponse.json({ error: quota.reason }, { status: 429 });

  const db = await readDb();
  const draft = await adminDraft(db, body.data.prompt, gate.admin.id);
  await auditAdmin(gate.admin, "ai.generated", "adminDraft", undefined, {
    inputChars: body.data.prompt.length,
    inputTokens: draft.usage?.inputTokens ?? null,
    outputTokens: draft.usage?.outputTokens ?? null
  });
  return NextResponse.json({ draft: draft.text, reviewRequired: true });
}
