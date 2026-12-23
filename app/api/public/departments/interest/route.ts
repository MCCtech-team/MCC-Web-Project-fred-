import { NextResponse } from "next/server";
import { checkRateLimit, limits } from "@/lib/rateLimit";
import { z } from "zod";
import { createVisitorInquiry, readPublishedDepartment } from "@/lib/store";
import { crossOriginResponse, looksAutomated, readJsonBody } from "@/lib/http";

const DepartmentInterestSchema = z
  .object({
    departmentId: z.string().trim().min(1).max(100),
    name: z.string().trim().min(2).max(120),
    phone: z.string().trim().max(50).optional(),
    // The membership form treats an empty email box as "not supplied", so the
    // same shape is kept here rather than making people invent an address.
    email: z.string().trim().email().max(254).optional().or(z.literal("")),
    note: z.string().trim().max(2000).optional(),
    mosaic_check: z.string().max(200).optional(),
    /** Legacy name. Kept for one release so a cached page still parses. */
    website: z.string().max(200).optional()
  })
  .refine((data) => Boolean(data.phone?.trim() || data.email?.trim()), {
    message: "Please add a phone number or an email address.",
    path: ["phone"]
  });

export async function POST(request: Request) {
  const crossOrigin = crossOriginResponse(request);
  if (crossOrigin) return crossOrigin;

  const gate = checkRateLimit(request, "departmentInterest", limits.publicWrite);
  if (!gate.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many attempts. Please wait a moment and try again." },
      { status: 429, headers: { "Retry-After": String(gate.retryAfter) } }
    );
  }

  const parsed = await readJsonBody(request, 32 * 1024);
  if (!parsed.ok) return parsed.response;

  const body = DepartmentInterestSchema.safeParse(parsed.data);
  if (!body.success) {
    return NextResponse.json(
      { ok: false, error: "Please add your name and at least one way to reach you." },
      { status: 400 }
    );
  }

  // Stored and marked, never discarded. Autofill has filled a hidden honeypot
  // for a real person before, so the trap is a signal, not a gate.
  const flagged = looksAutomated(body.data);

  const { website: _website, mosaic_check: _trap, ...submission } = body.data;
  void _website;
  void _trap;

  // The browser sends an id, never a name, so the department the church reads
  // cannot be rewritten by the client.
  let department: Awaited<ReturnType<typeof readPublishedDepartment>>;
  try {
    department = await readPublishedDepartment(submission.departmentId);
  } catch (error) {
    console.error("[department-interest] lookup failed:", error);
    return NextResponse.json(
      { ok: false, error: "We could not check that department just now. Please try again." },
      { status: 503 }
    );
  }

  if (!department) {
    return NextResponse.json(
      {
        ok: false,
        error: "This department is not open for sign-ups right now. Please speak to a leader on Sunday."
      },
      { status: 404 }
    );
  }

  const note = submission.note?.trim() || "";
  const message = `Department interest: ${department.name}${note ? `\n\n${note}` : ""}`;

  try {
    // The response deliberately does not echo the saved row: returning PII in
    // a response body is needless exposure to logs and intermediaries.
    await createVisitorInquiry({
      name: submission.name,
      email: submission.email || "",
      phone: submission.phone?.trim() || undefined,
      inquiryType: "department",
      message,
      flagged
    });
  } catch (error) {
    console.error("[department-interest] save failed:", error);
    return NextResponse.json(
      { ok: false, error: "Your details could not be saved. Please try again or speak to a leader on Sunday." },
      { status: 503 }
    );
  }

  return NextResponse.json({
    ok: true,
    message: "Thank you. Your details are with the church team. Someone will be in touch about joining this department."
  });
}
