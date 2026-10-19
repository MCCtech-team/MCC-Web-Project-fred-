import { NextResponse } from "next/server";
import { z } from "zod";
import { changeOwnPassword, currentAdmin } from "@/lib/auth";
import { readJsonBody } from "@/lib/http";
import { passwordProblem } from "@/lib/passwords";
import { recordAuditEvent } from "@/lib/audit";

const PasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(12).max(128)
});

export async function POST(request: Request) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: "Admin login required." }, { status: 401 });

  const parsed = await readJsonBody(request, 16 * 1024);
  if (!parsed.ok) return parsed.response;

  const body = PasswordSchema.safeParse(parsed.data);
  if (!body.success) return NextResponse.json({ error: "Use a new password with at least 12 characters." }, { status: 400 });

  const problem = await passwordProblem(body.data.newPassword);
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });

  const result = await changeOwnPassword(admin, body.data.currentPassword, body.data.newPassword);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });

  await recordAuditEvent({
    action: "auth.password_changed",
    subjectType: "admin_user",
    subjectId: admin.id,
    actorId: admin.id,
    actorRole: admin.role
  });
  return NextResponse.json({ user: result.user });
}
