import { NextResponse } from "next/server";
import { z } from "zod";
import { changeOwnPassword, currentAdmin } from "@/lib/auth";

const PasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128)
});

export async function POST(request: Request) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: "Admin login required." }, { status: 401 });

  const body = PasswordSchema.safeParse(await request.json());
  if (!body.success) return NextResponse.json({ error: "Use a new password with at least 8 characters." }, { status: 400 });

  const result = await changeOwnPassword(admin, body.data.currentPassword, body.data.newPassword);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
  return NextResponse.json({ user: result.user });
}
