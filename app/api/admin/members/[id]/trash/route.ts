import { NextResponse } from "next/server";
import { requireMemberAccess } from "@/lib/memberAuth";
import { softDeleteMember } from "@/lib/members";
import { sanitizeSupabaseError } from "@/lib/supabase";
import { auditAdmin } from "@/lib/audit";

/** Move a live member into Trash. Recoverable via ../restore. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const gate = await requireMemberAccess("manage_members");
  if (gate.error) return gate.error;

  const { id } = await context.params;
  if (!id) return NextResponse.json({ ok: false, error: "Member id is required." }, { status: 400 });

  try {
    const member = await softDeleteMember(id);
    await auditAdmin(gate.admin, "member.trashed", "members", id);
    return NextResponse.json({ ok: true, member });
  } catch (error) {
    return NextResponse.json({ ok: false, error: `Failed to delete: ${sanitizeSupabaseError(error)}` }, { status: 400 });
  }
}
