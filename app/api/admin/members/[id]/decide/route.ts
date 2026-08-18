import { NextResponse } from "next/server";
import { z } from "zod";
import { requireMemberAccess } from "@/lib/memberAuth";
import { decideMember } from "@/lib/members";
import { sanitizeSupabaseError } from "@/lib/supabase";

const DecisionSchema = z.object({ decision: z.enum(["approve", "reject"]) });

/**
 * Approve or reject a publicly-submitted member profile.
 *
 * A dedicated route rather than the generic PATCH on ../route.ts because that
 * schema is `.strict()` and requires the whole member object -- approving from a
 * list would mean round-tripping every field just to change one, and any field
 * the list happened not to hold would be blanked.
 */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const gate = await requireMemberAccess("manage_members");
  if (gate.error) return gate.error;

  const { id } = await context.params;
  if (!id) return NextResponse.json({ ok: false, error: "Member id is required." }, { status: 400 });

  const parsed = DecisionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Failed to save: decision must be approve or reject." }, { status: 400 });
  }

  try {
    const member = await decideMember(id, parsed.data.decision);
    return NextResponse.json({ ok: true, member });
  } catch (error) {
    return NextResponse.json({ ok: false, error: `Failed to save: ${sanitizeSupabaseError(error)}` }, { status: 400 });
  }
}
