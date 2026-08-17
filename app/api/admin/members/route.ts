import { NextResponse } from "next/server";
import { z } from "zod";
import { requireMemberAccess } from "@/lib/memberAuth";
import { listAdminMembers, listTrashedMembers } from "@/lib/members";
import { sanitizeSupabaseError } from "@/lib/supabase";

/**
 * This static `members` segment sits alongside app/api/admin/[collection]/route.ts.
 * Static segments win over dynamic ones, so this file must exist and must keep
 * serving the same GET contract the dynamic route used to provide for members —
 * otherwise /api/admin/members would 404.
 *
 * Create and hard delete are refused: members self-register, and deletion is soft
 * delete via ./[id]/trash.
 */
const ViewSchema = z.enum(["active", "trash"]).default("active");

export async function GET(request: Request) {
  const gate = await requireMemberAccess("view_members");
  if (gate.error) return gate.error;

  const { searchParams } = new URL(request.url);
  const view = ViewSchema.safeParse(searchParams.get("view") || undefined);
  if (!view.success) {
    return NextResponse.json({ ok: false, error: "view must be 'active' or 'trash'." }, { status: 400 });
  }

  try {
    const members = view.data === "trash" ? await listTrashedMembers() : await listAdminMembers();
    return NextResponse.json({ ok: true, view: view.data, members, data: members });
  } catch (error) {
    return NextResponse.json({ ok: false, error: `Failed to load members: ${sanitizeSupabaseError(error)}` }, { status: 500 });
  }
}

export async function POST() {
  return NextResponse.json(
    { ok: false, error: "Failed to save: members self-register. Admins cannot create member records." },
    { status: 400 }
  );
}

export async function DELETE() {
  return NextResponse.json(
    { ok: false, error: "Failed to delete: members are moved to Trash. Use POST /api/admin/members/[id]/trash." },
    { status: 400 }
  );
}
