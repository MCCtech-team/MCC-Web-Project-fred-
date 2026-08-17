import { NextResponse } from "next/server";
import { checkRateLimit, limits } from "@/lib/rateLimit";
import { z } from "zod";
import { createVisitorInquiry } from "@/lib/store";
import { sanitizeSupabaseError } from "@/lib/supabase";

const ContactSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  phone: z.string().max(40).optional(),
  inquiryType: z.enum(["visit", "prayer", "general"]).default("general"),
  message: z.string().min(5)
});

export async function POST(request: Request) {
  const gate = checkRateLimit(request, "contact", limits.publicWrite);
  if (!gate.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many attempts. Please wait a moment and try again." },
      { status: 429, headers: { "Retry-After": String(gate.retryAfter) } }
    );
  }

  const body = ContactSchema.safeParse(await request.json());
  if (!body.success) return NextResponse.json({ error: "Please complete the visitor form." }, { status: 400 });

  try {
    await createVisitorInquiry(body.data);
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        persistence: "failed",
        error: `Failed to save visitor follow-up: ${sanitizeSupabaseError(error)}`
      },
      { status: 503 }
    );
  }

  return NextResponse.json({
    ok: true,
    persistence: "stored",
    message: "Thanks for reaching out. Your message has been saved for church follow-up."
  });
}
