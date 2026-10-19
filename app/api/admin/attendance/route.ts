import { NextResponse } from "next/server";
import { z } from "zod";
import {
  AttendanceEditError,
  listAttendanceRegister,
  mergeAttendanceSessions,
  renameAttendanceSession,
  setAttendanceSessionStatus,
  splitAttendanceSession,
  voidAttendanceRecord
} from "@/lib/attendance";
import { requireMemberAccess } from "@/lib/memberAuth";
import { sanitizeSupabaseError } from "@/lib/supabase";
import { readJsonBody } from "@/lib/http";
import { auditAdmin } from "@/lib/audit";

/**
 * The attendance register: every gathering with its headcount, its absentees
 * and its detailed rows, plus the lifecycle and correction actions.
 *
 * Publishing, closing, voiding, renaming, splitting and merging all go through
 * here rather than /api/records because that writer rebuilds the whole row from
 * a partial payload -- see the note on setAttendanceSessionStatus. Creating a
 * gathering still goes through /api/records, which is safe: a create supplies
 * every field.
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
  z.object({ action: z.literal("void"), recordId: z.string().uuid() }),
  // Renaming touches the session title and nothing else. Attendance rows key on
  // session_id and carry their own name snapshots, so no record changes.
  z.object({ action: z.literal("rename"), sessionId: z.string().uuid(), title: z.string().trim().min(1).max(160) }),
  z.object({
    action: z.literal("split"),
    sessionId: z.string().uuid(),
    cutOffIso: z.string().datetime({ offset: true }),
    newTitle: z.string().trim().min(1).max(160)
  }),
  z.object({ action: z.literal("merge"), sourceId: z.string().uuid(), targetId: z.string().uuid() })
]);

export async function POST(request: Request) {
  const gate = await requireMemberAccess("manage_attendance", "manage attendance");
  if (gate.error) return gate.error;

  const parsedBody = await readJsonBody(request, 16 * 1024);
  if (!parsedBody.ok) return parsedBody.response;
  const body = ActionSchema.safeParse(parsedBody.data);
  if (!body.success) return NextResponse.json({ ok: false, error: "Unknown attendance action." }, { status: 400 });

  try {
    const action = body.data;
    if (action.action === "void") {
      await voidAttendanceRecord(action.recordId);
      await auditAdmin(gate.admin, "attendance.voided", "attendanceRecords", action.recordId);
    } else if (action.action === "rename") {
      await renameAttendanceSession(action.sessionId, action.title);
      await auditAdmin(gate.admin, "attendance.session_changed", "attendanceSessions", action.sessionId, { action: "rename" });
    } else if (action.action === "split") {
      await splitAttendanceSession(action.sessionId, action.cutOffIso, action.newTitle);
      await auditAdmin(gate.admin, "attendance.session_changed", "attendanceSessions", action.sessionId, { action: "split" });
    } else if (action.action === "merge") {
      await mergeAttendanceSessions(action.sourceId, action.targetId);
      await auditAdmin(gate.admin, "attendance.session_changed", "attendanceSessions", action.targetId, { action: "merge" });
    } else {
      await setAttendanceSessionStatus(action.sessionId, action.action === "publish" ? "published" : "closed");
      await auditAdmin(gate.admin, "attendance.session_changed", "attendanceSessions", action.sessionId, { action: action.action });
    }

    return NextResponse.json({ ok: true, register: await listAttendanceRegister() });
  } catch (error) {
    // A rejected correction is something the admin can fix -- a split time that
    // moves nobody, an empty title -- so it comes back as a 400 carrying the
    // reason, not a 500 that reads like the system is broken.
    if (error instanceof AttendanceEditError) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    return NextResponse.json({ ok: false, error: `Failed to update attendance: ${sanitizeSupabaseError(error)}` }, { status: 500 });
  }
}
