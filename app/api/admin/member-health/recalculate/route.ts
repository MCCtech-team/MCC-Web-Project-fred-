import { NextResponse } from "next/server";
import { currentAdmin } from "@/lib/auth";
import { calculateAllMemberHealth } from "@/lib/memberHealth";
import { hasPermission } from "@/lib/permissions";
import { readDb, saveRecord } from "@/lib/store";
import { sanitizeSupabaseError } from "@/lib/supabase";

export async function POST() {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ ok: false, error: "Admin login required." }, { status: 401 });
  if (admin.mustChangePassword) return NextResponse.json({ ok: false, error: "Change your password first." }, { status: 403 });
  if (!hasPermission(admin.role, "view_member_health")) return NextResponse.json({ ok: false, error: "Member health access required." }, { status: 403 });

  try {
    const db = await readDb();
    const snapshots = calculateAllMemberHealth(db.members, db.attendanceSessions, db.attendanceRecords);
    let nextDb = db;
    for (const snapshot of snapshots) {
      nextDb = await saveRecord("memberHealthSnapshots", "create", undefined, snapshot);
    }
    return NextResponse.json({ ok: true, data: snapshots, db: nextDb });
  } catch (error) {
    return NextResponse.json({ ok: false, error: `Failed to recalculate member health: ${sanitizeSupabaseError(error)}` }, { status: 500 });
  }
}
