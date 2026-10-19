import { NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/adminGuard";
import { calculateAllMemberHealth } from "@/lib/memberHealth";
import { readDb, saveRecord } from "@/lib/store";
import { sanitizeSupabaseError } from "@/lib/supabase";

export async function POST() {
  // This route WRITES health snapshots. `view_member_health` is held by the
  // follow-up unit and growth-group leaders, who must not be able to create
  // records; `manage_members` is the same write permission the member-health
  // collection uses for POST/PATCH/DELETE.
  const gate = await requireAdminAccess("manage_members", "recalculate member health");
  if (gate.error) return gate.error;

  try {
    const db = await readDb();
    const snapshots = calculateAllMemberHealth(db.members, db.attendanceSessions, db.attendanceRecords);
    for (const snapshot of snapshots) {
      await saveRecord("memberHealthSnapshots", "create", undefined, snapshot);
    }
    // Returns the snapshots it produced, not the whole database. The previous
    // `db: nextDb` field handed every collection back to any health viewer.
    return NextResponse.json({ ok: true, data: snapshots });
  } catch (error) {
    return NextResponse.json({ ok: false, error: `Failed to recalculate member health: ${sanitizeSupabaseError(error)}` }, { status: 500 });
  }
}
