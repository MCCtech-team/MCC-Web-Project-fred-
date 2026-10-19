import { NextResponse } from "next/server";
import { requireMemberAccess } from "@/lib/memberAuth";
import { restoreMember } from "@/lib/members";
import { sanitizeSupabaseError } from "@/lib/supabase";
import { auditAdmin } from "@/lib/audit";

/** Bring a member back out of Trash. Their membership status is never altered. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const gate = await requireMemberAccess("manage_members");
  if (gate.error) return gate.error;

  const { id } = await context.params;
  if (!id) return NextResponse.json({ ok: false, error: "Member id is required." }, { status: 400 });

  try {
    const member = await restoreMember(id);
    await auditAdmin(gate.admin, "member.restored", "members", id);
    return NextResponse.json({ ok: true, member });
  } catch (error) {
    return NextResponse.json({ ok: false, error: `Failed to save: ${sanitizeSupabaseError(error)}` }, { status: 400 });
  }
}
