import { NextResponse } from "next/server";
import { checkRateLimit, limits } from "@/lib/rateLimit";
import { z } from "zod";
import { createCustomFormSubmission } from "@/lib/store";
import { crossOriginResponse, jsonDepth, looksAutomated, readJsonBody } from "@/lib/http";

const FormResponseSchema = z.object({
  respondentName: z.string().trim().max(120).optional(),
  respondentEmail: z.string().trim().email().max(254).optional().or(z.literal("")),
  respondentPhone: z.string().max(50).optional(),
  responseJson: z.record(z.any()).default({}),
  mosaic_check: z.string().max(200).optional(),
  /** Legacy name. Kept for one release so a cached page still parses. */
  website: z.string().max(200).optional()
});

const MAX_RESPONSE_JSON_BYTES = 20 * 1024;
const MAX_RESPONSE_JSON_DEPTH = 6;

export async function POST(request: Request, context: { params: Promise<{ qrToken: string }> }) {
  const crossOrigin = crossOriginResponse(request);
  if (crossOrigin) return crossOrigin;

  const gate = checkRateLimit(request, "customForm", limits.publicWrite);
  if (!gate.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many attempts. Please wait a moment and try again." },
      { status: 429, headers: { "Retry-After": String(gate.retryAfter) } }
    );
  }

  const { qrToken } = await context.params;
  if (!qrToken || qrToken.length > 200) {
    return NextResponse.json({ ok: false, error: "Please complete the form." }, { status: 400 });
  }

  const parsed = await readJsonBody(request, 128 * 1024);
  if (!parsed.ok) return parsed.response;

  const body = FormResponseSchema.safeParse(parsed.data);
  if (!body.success) return NextResponse.json({ ok: false, error: "Please complete the form." }, { status: 400 });

  // The response tree is admin-defined. Bound its size and depth before it is
  // persisted or walked by any consumer.
  if (
    JSON.stringify(body.data.responseJson).length > MAX_RESPONSE_JSON_BYTES
    || jsonDepth(body.data.responseJson) > MAX_RESPONSE_JSON_DEPTH
  ) {
    return NextResponse.json({ ok: false, error: "This form response is too large or too deeply nested." }, { status: 413 });
  }

  // Stored and marked, never discarded. See the membership route for why.
  const flagged = looksAutomated(body.data);

  try {
    const { website: _website, mosaic_check: _trap, ...submission } = body.data;
    void _website;
    void _trap;
    // The submitted answers are not echoed back. The respondent already knows
    // them; returning them needlessly copies form content into response logs.
    await createCustomFormSubmission(
      qrToken,
      flagged ? { ...submission, responseJson: { ...submission.responseJson, _flagged: true } } : submission
    );
    return NextResponse.json({ ok: true, message: "Your response has been submitted." });
  } catch (error) {
    console.error("[custom-form] save failed:", error);
    return NextResponse.json(
      { ok: false, error: "Your response could not be submitted. Please try again or contact the church office." },
      { status: 503 }
    );
  }
}
