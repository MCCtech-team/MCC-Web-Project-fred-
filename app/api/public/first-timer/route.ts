import { NextResponse } from "next/server";
import { checkRateLimit, limits } from "@/lib/rateLimit";
import { z } from "zod";
import { createFirstTimerSubmission } from "@/lib/store";
import { sanitizeSupabaseError } from "@/lib/supabase";

const FirstTimerSchema = z.object({
  fullName: z.string().min(2).max(120),
  phone: z.string().max(50).optional(),
  email: z.string().email().optional().or(z.literal("")),
  preferredContactMethod: z.enum(["whatsapp", "email", "phone", "none"]).default("whatsapp"),
  prayerRequest: z.string().max(2000).optional(),
  departmentInterest: z.string().max(120).optional(),
  location: z.string().max(120).optional(),
  invitedBy: z.string().max(120).optional(),
  eventId: z.string().optional(),
  serviceDate: z.string().optional()
});

export async function POST(request: Request) {
  const gate = checkRateLimit(request, "firstTimer", limits.publicWrite);
  if (!gate.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many attempts. Please wait a moment and try again." },
      { status: 429, headers: { "Retry-After": String(gate.retryAfter) } }
    );
  }

  const body = FirstTimerSchema.safeParse(await request.json());
  if (!body.success) return NextResponse.json({ ok: false, error: "Please complete the first-timer form." }, { status: 400 });

  try {
    const firstTimer = await createFirstTimerSubmission(body.data);
    return NextResponse.json({
      ok: true,
      data: firstTimer,
      message: "Thank you. Your details have been sent to the Mosaic Live follow-up team."
    });
  } catch (error) {
    return NextResponse.json({ ok: false, error: `Failed to save first-timer details: ${sanitizeSupabaseError(error)}` }, { status: 503 });
  }
}
