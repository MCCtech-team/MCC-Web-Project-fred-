import { attendanceSessionLifecycle, mutateTableWithOptionalRetry, rowToAttendanceRecord, rowToAttendanceSession, scopedSelect } from "./store";
import { supabaseAdmin } from "./supabase";
import { MOSAIC_WORKSPACE_ID } from "./tenant";
import type { AttendanceRecord, AttendanceSession } from "./types";

/**
 * The attendance register.
 *
 * Deliberately not served from readDb(): that caps attendance_records at 300
 * rows, so a 200-person church would silently lose history after two Sundays
 * and the register would under-report without saying so. These reads are
 * scoped to the gatherings actually being shown instead.
 */

/** How many gatherings the register shows at once. */
const GATHERING_LIMIT = 30;

export type RegisterPerson = {
  id: string;
  name: string;
  phone: string;
  email: string;
  personType: AttendanceRecord["personType"];
  status: AttendanceRecord["attendanceStatus"];
  scanTime: string;
};

export type RegisterEntry = {
  session: AttendanceSession;
  present: RegisterPerson[];
  /** Active members with no check-in for this gathering. A follow-up list, not just a number. */
  absent: { id: string; name: string; phone: string }[];
  counts: {
    present: number;
    members: number;
    /** First-timers, visitors and new profiles. Never counted as absent -- they are not expected. */
    guests: number;
    absent: number;
    /** Active members on the roster at the time of reading. */
    roster: number;
  };
};

type MemberLite = { id: string; name: string; phone: string };

async function activeRoster(): Promise<MemberLite[]> {
  const client = supabaseAdmin();
  if (!client) return [];
  const result = await scopedSelect(client, "members", "id,full_name,phone,membership_status")
    .is("deleted_at", null)
    .order("full_name");
  if (result.error) throw result.error;
  return ((result.data || []) as Record<string, unknown>[])
    .filter((row) => String(row.membership_status || "active") === "active")
    .map((row) => ({ id: String(row.id), name: String(row.full_name || ""), phone: String(row.phone || "") }));
}

export async function listAttendanceRegister(limit = GATHERING_LIMIT): Promise<RegisterEntry[]> {
  const client = supabaseAdmin();
  if (!client) return [];

  const sessionRows = await scopedSelect(client, "attendance_sessions")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (sessionRows.error) throw sessionRows.error;
  const sessions = ((sessionRows.data || []) as Record<string, unknown>[]).map(rowToAttendanceSession);
  if (!sessions.length) return [];

  const [recordRows, roster] = await Promise.all([
    scopedSelect(client, "attendance_records")
      .in("session_id", sessions.map((session) => session.id))
      .order("scan_time", { ascending: false }),
    activeRoster()
  ]);
  if (recordRows.error) throw recordRows.error;
  const records = ((recordRows.data || []) as Record<string, unknown>[]).map(rowToAttendanceRecord);

  const bySession = new Map<string, AttendanceRecord[]>();
  records.forEach((record) => {
    const list = bySession.get(record.sessionId);
    if (list) list.push(record);
    else bySession.set(record.sessionId, [record]);
  });

  return sessions.map((session) => {
    // A voided row stays in the table as a correction trail but counts for
    // nothing -- it must not inflate the headcount or hide someone's absence.
    const all = bySession.get(session.id) || [];
    const counted = all.filter((record) => record.attendanceStatus !== "voided");
    const memberIdsPresent = new Set(counted.filter((record) => record.personType === "member").map((record) => record.personId));

    const present: RegisterPerson[] = all.map((record) => ({
      id: record.id,
      name: record.fullNameSnapshot,
      phone: record.phoneSnapshot,
      email: record.emailSnapshot,
      personType: record.personType,
      status: record.attendanceStatus,
      scanTime: record.scanTime
    }));

    const absent = roster.filter((member) => !memberIdsPresent.has(member.id));
    const guests = counted.filter((record) => record.personType !== "member").length;

    return {
      session,
      present,
      absent,
      counts: {
        present: counted.length,
        members: memberIdsPresent.size,
        guests,
        absent: absent.length,
        roster: roster.length
      }
    };
  });
}

/** Records for one gathering, for the CSV export. Same escape from the 300-row cap. */
export async function listAttendanceRecordsForSession(sessionId: string): Promise<AttendanceRecord[]> {
  const client = supabaseAdmin();
  if (!client) return [];
  const result = await client
    .from("attendance_records")
    .select("*")
    .eq("workspace_id", MOSAIC_WORKSPACE_ID)
    .eq("session_id", sessionId)
    .order("scan_time", { ascending: false });
  if (result.error) throw result.error;
  return ((result.data || []) as Record<string, unknown>[]).map(rowToAttendanceRecord);
}

/**
 * Narrow, column-scoped writers for the lifecycle actions.
 *
 * These deliberately do NOT go through saveRecord/`/api/records`. That path
 * rebuilds the entire row from `directRecordRow` and writes it wholesale, so a
 * one-field update like {status: "published"} also writes start_time: "",
 * location: "" and enable_offering_prompt: false -- publishing a gathering
 * would quietly erase its own details. Same whole-object-replace hazard already
 * documented on settings and members; `updateMemberRow` exists for the same
 * reason.
 */

export async function setAttendanceSessionStatus(id: string, status: AttendanceSession["status"]) {
  const client = supabaseAdmin();
  if (!client) throw new Error("Supabase is not configured.");

  // The lifecycle stamps expiry from the gathering's own end time, so the
  // stored row has to be read before it can be recomputed.
  const existing = await client
    .from("attendance_sessions")
    .select("ends_at,published_at,expires_at")
    .eq("id", id)
    .eq("workspace_id", MOSAIC_WORKSPACE_ID)
    .maybeSingle();
  if (existing.error) throw existing.error;
  if (!existing.data) throw new Error("Gathering not found.");

  const lifecycle = attendanceSessionLifecycle({ ...(existing.data as Record<string, unknown>), status });
  await mutateTableWithOptionalRetry("attendance_sessions", "update", id, {
    ...lifecycle,
    updated_at: new Date().toISOString()
  }, ["updated_at"]);
}

/**
 * A voided row stays in the table as a correction trail; only its status moves.
 * Nothing else about the person's record is touched.
 */
export async function voidAttendanceRecord(id: string) {
  const client = supabaseAdmin();
  if (!client) throw new Error("Supabase is not configured.");
  await mutateTableWithOptionalRetry("attendance_records", "update", id, {
    attendance_status: "voided",
    status: "voided",
    updated_at: new Date().toISOString()
  }, ["status", "updated_at"]);
}
