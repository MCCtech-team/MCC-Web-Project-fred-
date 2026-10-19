import { NextResponse } from "next/server";
import { checkRateLimit, limits } from "@/lib/rateLimit";
import { z } from "zod";
import { createVisitorInquiry } from "@/lib/store";
import { crossOriginResponse, looksAutomated, readJsonBody } from "@/lib/http";

const ContactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  phone: z.string().max(40).optional(),
  inquiryType: z.enum(["visit", "prayer", "general"]).default("general"),
  message: z.string().trim().min(5).max(2000),
  // Honeypot. Real users never see this field; bots fill every input.
  website: z.string().max(200).optional()
});

export async function POST(request: Request) {
  const crossOrigin = crossOriginResponse(request);
  if (crossOrigin) return crossOrigin;

  const gate = checkRateLimit(request, "contact", limits.publicWrite);
  if (!gate.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many attempts. Please wait a moment and try again." },
      { status: 429, headers: { "Retry-After": String(gate.retryAfter) } }
    );
  }

  const parsed = await readJsonBody(request, 32 * 1024);
  if (!parsed.ok) return parsed.response;

  const body = ContactSchema.safeParse(parsed.data);
  if (!body.success) return NextResponse.json({ error: "Please complete the visitor form." }, { status: 400 });

  if (looksAutomated(body.data)) {
    // Same shape as a real submission, so a bot cannot tell it was rejected.
    return NextResponse.json({
      ok: true,
      persistence: "stored",
      message: "Thanks for reaching out. Your message has been saved for church follow-up."
    });
  }

  try {
    const { website: _website, ...inquiry } = body.data;
    void _website;
    await createVisitorInquiry(inquiry);
  } catch (error) {
    console.error("[contact] save failed:", error);
    return NextResponse.json(
      { ok: false, persistence: "failed", error: "Your message could not be saved. Please try again or contact the church office." },
      { status: 503 }
    );
  }

  return NextResponse.json({
    ok: true,
    persistence: "stored",
    message: "Thanks for reaching out. Your message has been saved for church follow-up."
  });
}
