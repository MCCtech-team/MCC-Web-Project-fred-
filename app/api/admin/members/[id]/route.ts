import { NextResponse } from "next/server";
import { z } from "zod";
import { requireMemberAccess } from "@/lib/memberAuth";
import { getAdminMember } from "@/lib/members";
import { updateMemberRow } from "@/lib/store";
import { sanitizeSupabaseError } from "@/lib/supabase";
import { readJsonBody } from "@/lib/http";
import { auditAdmin } from "@/lib/audit";

const uuidOrEmpty = z.union([z.string().uuid(), z.literal("")]);

/**
 * Mirrors the live members_membership_status_check constraint exactly, so an
 * invalid status is rejected here rather than by Postgres.
 *
 * `.strict()` is load-bearing: it rejects any extra key, which is what guarantees
 * the edit form can never smuggle `deleted_at`, `id` or `workspace_id` into the
 * update and quietly trash or move a member between workspaces.
 */
const MemberPatchSchema = z
  .object({
    fullName: z.string().trim().min(1, "Full name is required.").max(120),
    phone: z.string().trim().max(50).default(""),
    email: z.union([z.string().trim().email(), z.literal("")]).default(""),
    gender: z.string().trim().max(40).default(""),
    address: z.string().trim().max(240).default(""),
    location: z.string().trim().max(120).default(""),
    departmentId: uuidOrEmpty.default(""),
    growthGroupId: uuidOrEmpty.default(""),
    dateJoined: z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD."), z.literal("")]).default(""),
    membershipStatus: z.enum([
      "pending_review",
      "active",
      "inconsistent",
      "relocated",
      "graduated",
      "inactive",
      "transferred",
      "archived"
    ]),
    baptismStatus: z.string().trim().max(80).default(""),
    leadershipRole: z.string().trim().max(120).default(""),
    serviceUnit: z.string().trim().max(120).default(""),
    emergencyContact: z.string().trim().max(160).default(""),
    notes: z.string().max(4000).default(""),
    isPublic: z.boolean().default(false)
  })
  .strict();

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const gate = await requireMemberAccess("manage_members");
  if (gate.error) return gate.error;

  const { id } = await context.params;
  if (!id) return NextResponse.json({ ok: false, error: "Member id is required." }, { status: 400 });

  const body = await readJsonBody(request, 64 * 1024);
  if (!body.ok) return body.response;
  const parsed = MemberPatchSchema.safeParse(body.data);
  if (!parsed.success) {
    const detail = parsed.error.issues.map((issue) => `${issue.path.join(".") || "body"}: ${issue.message}`).join("; ");
    return NextResponse.json({ ok: false, error: `Failed to save: ${detail}` }, { status: 400 });
  }

  try {
    const existing = await getAdminMember(id);
    if (!existing) return NextResponse.json({ ok: false, error: "Member not found." }, { status: 404 });
    if (existing.deletedAt) {
      return NextResponse.json({ ok: false, error: "Failed to save: restore this member from Trash before editing." }, { status: 400 });
    }

    const member = await updateMemberRow(id, parsed.data);
    await auditAdmin(gate.admin, "member.updated", "members", id);
    return NextResponse.json({ ok: true, member });
  } catch (error) {
    return NextResponse.json({ ok: false, error: `Failed to save: ${sanitizeSupabaseError(error)}` }, { status: 500 });
  }
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const gate = await requireMemberAccess("view_members");
  if (gate.error) return gate.error;

  const { id } = await context.params;
  try {
    const member = await getAdminMember(id);
    if (!member) return NextResponse.json({ ok: false, error: "Member not found." }, { status: 404 });
    await auditAdmin(gate.admin, "member.viewed", "members", id);
    return NextResponse.json({ ok: true, member });
  } catch (error) {
    return NextResponse.json({ ok: false, error: `Failed to load member: ${sanitizeSupabaseError(error)}` }, { status: 500 });
  }
}
