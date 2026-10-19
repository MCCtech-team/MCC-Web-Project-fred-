import { NextResponse } from "next/server";
import { checkRateLimit, limits } from "@/lib/rateLimit";
import { z } from "zod";
import { publicChurchAnswer } from "@/lib/ai";
import { readDb, recordAiChat } from "@/lib/store";
import { crossOriginResponse, readJsonBody } from "@/lib/http";

const ChatSchema = z.object({
  question: z.string().trim().min(2).max(1000)
});

export async function POST(request: Request) {
  const crossOrigin = crossOriginResponse(request);
  if (crossOrigin) return crossOrigin;

  const gate = checkRateLimit(request, "chat", limits.publicWrite);
  if (!gate.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many attempts. Please wait a moment and try again." },
      { status: 429, headers: { "Retry-After": String(gate.retryAfter) } }
    );
  }

  const parsed = await readJsonBody(request, 16 * 1024);
  if (!parsed.ok) return parsed.response;

  const body = ChatSchema.safeParse(parsed.data);
  if (!body.success) {
    return NextResponse.json({ error: "Ask a clear church-related question." }, { status: 400 });
  }

  const db = await readDb();
  const result = await publicChurchAnswer(db, body.data.question);
  const logResult = await recordAiChat({
    visitorName: "",
    visitorContact: "",
    userMessage: body.data.question,
    botResponse: result.answer,
    confidence: result.confidence,
    source: result.source,
    routed: result.routed,
    answered: !result.routed,
    status: result.routed ? "unread" : "answered",
    adminNotes: "",
    adminResponse: ""
  });

  const answer = result.routed && !logResult.ok
    ? `${result.answer} The admin alert could not be saved right now, so please use the visitor follow-up form as well.`
    : result.answer;

  return NextResponse.json({ answer, routed: result.routed, ctas: result.ctas || [], routingSaved: logResult.ok });
}
