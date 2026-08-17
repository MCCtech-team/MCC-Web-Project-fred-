import { NextResponse } from "next/server";
import { checkRateLimit, limits } from "@/lib/rateLimit";
import { z } from "zod";
import { signIn } from "@/lib/auth";

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

export async function POST(request: Request) {
  const gate = checkRateLimit(request, "login", limits.login);
  if (!gate.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many sign-in attempts. Please wait, then try again." },
      { status: 429, headers: { "Retry-After": String(gate.retryAfter) } }
    );
  }

  const body = LoginSchema.safeParse(await request.json());
  if (!body.success) return NextResponse.json({ error: "Invalid login details." }, { status: 400 });
  let user;
  try {
    user = await signIn(body.data.email, body.data.password);
  } catch {
    return NextResponse.json({ error: "Admin authentication is not configured. Contact CreaQ Technologies." }, { status: 503 });
  }
  if (!user) return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401 });
  return NextResponse.json({ user });
}
