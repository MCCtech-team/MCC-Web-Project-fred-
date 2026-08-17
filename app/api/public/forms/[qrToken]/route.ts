import { NextResponse } from "next/server";
import { checkRateLimit, limits } from "@/lib/rateLimit";
import { z } from "zod";
import { createCustomFormSubmission } from "@/lib/store";
import { sanitizeSupabaseError } from "@/lib/supabase";

const FormResponseSchema = z.object({
  respondentName: z.string().max(120).optional(),
  respondentEmail: z.string().email().optional().or(z.literal("")),
  respondentPhone: z.string().max(50).optional(),
  responseJson: z.record(z.any()).default({})
});

export async function POST(request: Request, context: { params: Promise<{ qrToken: string }> }) {
  const gate = checkRateLimit(request, "customForm", limits.publicWrite);
  if (!gate.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many attempts. Please wait a moment and try again." },
      { status: 429, headers: { "Retry-After": String(gate.retryAfter) } }
    );
  }

  const { qrToken } = await context.params;
  const body = FormResponseSchema.safeParse(await request.json());
  if (!body.success) return NextResponse.json({ ok: false, error: "Please complete the form." }, { status: 400 });

  try {
    const response = await createCustomFormSubmission(qrToken, body.data);
    return NextResponse.json({ ok: true, data: response, message: "Your response has been submitted." });
  } catch (error) {
    return NextResponse.json({ ok: false, error: `Failed to submit form: ${sanitizeSupabaseError(error)}` }, { status: 503 });
  }
}
