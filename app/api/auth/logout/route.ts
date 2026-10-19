import { NextResponse } from "next/server";
import { currentAdmin, signOut } from "@/lib/auth";
import { auditAdmin } from "@/lib/audit";

export async function POST() {
  const admin = await currentAdmin();
  if (admin) await auditAdmin(admin, "auth.sign_out", "admin_session", admin.id);
  await signOut();
  return NextResponse.json({ ok: true });
}
