import { NextResponse } from "next/server";
import { requireMemberAccess } from "@/lib/memberAuth";
import { purgeMember } from "@/lib/members";
import { auditAdmin } from "@/lib/audit";
import { sanitizeSupabaseError } from "@/lib/supabase";

/**
 * Permanently delete a member that is already in Trash.
 *
 * Requires ?confirm=true so a stray request cannot destroy a record, and
 * purgeMember() additionally refuses any row whose deleted_at is null.
 */
export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const gate = await requireMemberAccess("manage_members");
  if (gate.error) return gate.error;

  const { id } = await context.params;
  if (!id) return NextResponse.json({ ok: false, error: "Member id is required." }, { status: 400 });

  const { searchParams } = new URL(request.url);
  if (searchParams.get("confirm") !== "true") {
    return NextResponse.json(
      { ok: false, error: "Failed to delete: permanent deletion requires confirm=true." },
      { status: 400 }
    );
  }

  try {
    await purgeMember(id);
    await auditAdmin(gate.admin, "member.purged", "members", id);
    return NextResponse.json({ ok: true, id });
  } catch (error) {
    return NextResponse.json({ ok: false, error: `Failed to delete: ${sanitizeSupabaseError(error)}` }, { status: 400 });
  }
}
