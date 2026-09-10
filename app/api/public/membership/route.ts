import { NextResponse } from "next/server";
import { checkRateLimit, limits } from "@/lib/rateLimit";
import { z } from "zod";
import { sanitizeSupabaseError } from "@/lib/supabase";
import { createMemberProfileSubmission } from "@/lib/store";

const MemberProfileSchema = z.object({
  profileType: z.enum(["existing_member", "first_timer", "visitor", "new_member"]).default("new_member"),
  fullName: z.string().min(2).max(120),
  phone: z.string().max(50).optional(),
  whatsapp: z.string().max(50).optional(),
  email: z.string().email().optional().or(z.literal("")),
  gender: z.string().max(40).optional(),
  address: z.string().max(240).optional(),
  departmentInterest: z.string().max(120).optional(),
  growthGroupInterest: z.string().max(120).optional(),
  baptismStatus: z.string().max(80).optional(),
  notes: z.string().max(1500).optional()
}).refine((data) => Boolean(data.phone || data.whatsapp || data.email), {
  // Any one of the three. Requiring `phone` specifically would turn away
  // someone who gave only a WhatsApp number, which is the commoner of the two
  // in this congregation.
  message: "Please add a phone number, a WhatsApp number, or an email address.",
  path: ["phone"]
});

export async function POST(request: Request) {
  const gate = checkRateLimit(request, "membership", limits.publicWrite);
  if (!gate.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many attempts. Please wait a moment and try again." },
      { status: 429, headers: { "Retry-After": String(gate.retryAfter) } }
    );
  }

  const body = MemberProfileSchema.safeParse(await request.json());
  if (!body.success) return NextResponse.json({ ok: false, error: "Please complete the member profile form." }, { status: 400 });

  try {
    const result = await createMemberProfileSubmission(body.data);
    if (result.duplicate) {
      return NextResponse.json({
        ok: true,
        duplicate: true,
        message: "It looks like a profile may already exist for you. The church team has been notified and will review it."
      });
    }
    return NextResponse.json({
      ok: true,
      duplicate: false,
      message: "Your profile has been submitted. The church team will review and follow up if needed."
    });
  } catch (error) {
    return NextResponse.json({ ok: false, error: `Failed to save member profile: ${sanitizeSupabaseError(error)}` }, { status: 503 });
  }
}
