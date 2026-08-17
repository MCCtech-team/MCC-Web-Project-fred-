import { NextResponse } from "next/server";
import { z } from "zod";
import { listAttendanceRegister, setAttendanceSessionStatus, voidAttendanceRecord } from "@/lib/attendance";
import { requireMemberAccess } from "@/lib/memberAuth";
import { sanitizeSupabaseError } from "@/lib/supabase";

/**
 * The attendance register: every gathering with its headcount, its absentees
 * and its detailed rows, plus the lifecycle actions.
 *
 * Publishing, closing and voiding go through here rather than /api/records
 * because that writer rebuilds the whole row from a partial payload -- see the
 * note on setAttendanceSessionStatus. Creating a gathering still goes through
 * /api/records, which is safe: a create supplies every field.
 */
export async function GET() {
  const gate = await requireMemberAccess("view_attendance", "view attendance");
  if (gate.error) return gate.error;

  try {
    const register = await listAttendanceRegister();
    return NextResponse.json({ ok: true, register });
  } catch (error) {
    return NextResponse.json({ ok: false, error: `Failed to load attendance: ${sanitizeSupabaseError(error)}` }, { status: 500 });
  }
}

const ActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("publish"), sessionId: z.string().uuid() }),
  z.object({ action: z.literal("close"), sessionId: z.string().uuid() }),
  z.object({ action: z.literal("void"), recordId: z.string().uuid() })
]);

export async function POST(request: Request) {
  const gate = await requireMemberAccess("manage_attendance", "manage attendance");
  if (gate.error) return gate.error;

  const body = ActionSchema.safeParse(await request.json().catch(() => ({})));
  if (!body.success) return NextResponse.json({ ok: false, error: "Unknown attendance action." }, { status: 400 });

  try {
    if (body.data.action === "void") await voidAttendanceRecord(body.data.recordId);
    else await setAttendanceSessionStatus(body.data.sessionId, body.data.action === "publish" ? "published" : "closed");
    return NextResponse.json({ ok: true, register: await listAttendanceRegister() });
  } catch (error) {
    return NextResponse.json({ ok: false, error: `Failed to update attendance: ${sanitizeSupabaseError(error)}` }, { status: 500 });
  }
}
