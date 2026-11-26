import { randomUUID, timingSafeEqual } from "crypto";
import { attendanceSessionLifecycle, mutateTableWithOptionalRetry, rowToAttendanceRecord, rowToAttendanceSession, scopedSelect } from "./store";
import { ATTENDANCE_WINDOW_MS } from "./attendanceWindow";
import { churchDate, churchTime, churchWeekday } from "./churchTime";
import { reportWriteFailure, sanitizeSupabaseError, supabaseAdmin } from "./supabase";
import { MOSAIC_ORGANIZATION_ID, MOSAIC_WORKSPACE_ID } from "./tenant";
import type { AttendanceRecord, AttendanceSession } from "./types";

export { ATTENDANCE_WINDOW_HOURS } from "./attendanceWindow";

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

/* -------------------------------------------------------------------------
 * The permanent kiosk: one QR, rolling four-hour windows
 * ---------------------------------------------------------------------- */

/**
 * The token behind the QR code printed on the church wall.
 *
 * Every other token in this module belongs to one gathering and dies with it.
 * This one does not: it is minted once, stored in the settings blob, and stays
 * on the poster. It identifies the kiosk, not a session -- which gathering a
 * scan lands in is decided at check-in time by openOrCreateSession().
 *
 * Stored rather than derived from an environment variable so it can be rotated
 * from the admin the day a photograph of the poster ends up somewhere it should
 * not be, without a redeploy.
 */
/**
 * The token, remembered for a few minutes.
 *
 * It is read twice on every keystroke burst -- once to gate the search, once to
 * gate the check-in -- and it changes only when an admin deliberately rotates
 * it. Re-reading site_sections each time added a round trip to a remote
 * database to the two requests that most need to be fast.
 *
 * Short-lived rather than permanent so a rotation takes effect on its own,
 * within a few minutes, without anybody having to redeploy.
 */
let cachedToken: { value: string; readAt: number } | null = null;
const TOKEN_CACHE_MS = 5 * 60 * 1000;

/**
 * The settings blob, cached alongside the token.
 *
 * The check-in page needs the token AND the two offering payment links. They
 * live in the same row, so reading it once and keeping both is one round trip
 * on the page a hundred phones open at the same moment, rather than two.
 */
let cachedSettings: { value: Record<string, unknown>; readAt: number } | null = null;

/** The offering links, for the kiosk's give-after-check-in panel. */
export async function getOfferingPaymentLinks(): Promise<{ alipayPaymentUrl?: string; wechatPaymentUrl?: string }> {
  if (!cachedSettings || Date.now() - cachedSettings.readAt >= TOKEN_CACHE_MS) {
    // getCheckInToken populates the same cache; calling it is how the read
    // happens, and it is already memoised.
    await getCheckInToken().catch(() => "");
  }
  const metadata = cachedSettings?.value || {};
  return {
    alipayPaymentUrl: String(metadata.alipayPaymentUrl || "") || undefined,
    wechatPaymentUrl: String(metadata.wechatPaymentUrl || "") || undefined
  };
}

export async function getCheckInToken(): Promise<string> {
  if (cachedToken && Date.now() - cachedToken.readAt < TOKEN_CACHE_MS) return cachedToken.value;

  const client = supabaseAdmin();
  if (!client) throw new Error("Supabase is not configured.");

  const existing = await client
    .from("site_sections")
    .select("metadata")
    .eq("section_key", "settings")
    .eq("workspace_id", MOSAIC_WORKSPACE_ID)
    .maybeSingle<{ metadata: Record<string, unknown> | null }>();
  // PGRST116 is "no rows", which is a first run, not a failure.
  if (existing.error && existing.error.code !== "PGRST116") throw existing.error;

  const metadata = existing.data?.metadata || {};
  cachedSettings = { value: metadata, readAt: Date.now() };
  const stored = String(metadata.attendanceCheckInToken || "");
  if (stored) {
    cachedToken = { value: stored, readAt: Date.now() };
    return stored;
  }

  const minted = randomUUID();
  // Merged over the stored blob, never written wholesale: this row also holds
  // the church name, service times and address, and replacing it would erase
  // them.
  const result = await client.from("site_sections").upsert({
    section_key: "settings",
    title: "Settings",
    subtitle: "",
    body: "Core church settings",
    metadata: { ...metadata, attendanceCheckInToken: minted },
    is_public: true,
    organization_id: MOSAIC_ORGANIZATION_ID,
    workspace_id: MOSAIC_WORKSPACE_ID,
    updated_at: new Date().toISOString()
  }, { onConflict: "section_key" });
  if (result.error) throw result.error;
  cachedToken = { value: minted, readAt: Date.now() };
  return minted;
}

/** Constant-time-ish comparison of a scanned token against the stored one. */
export async function isCheckInToken(candidate: string): Promise<boolean> {
  const token = String(candidate || "");
  if (!token) return false;
  const expected = await getCheckInToken();
  const a = Buffer.from(token);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** The gathering that is open right now, or null. */
async function currentOpenSession(now: Date): Promise<AttendanceSession | null> {
  const client = supabaseAdmin();
  if (!client) return null;
  const result = await scopedSelect(client, "attendance_sessions")
    .eq("status", "published")
    .gt("expires_at", now.toISOString())
    // Earliest first, so every concurrent scanner agrees on which window is
    // "the" open one when more than one somehow exists.
    .order("starts_at", { ascending: true })
    .limit(1);
  if (result.error) throw result.error;
  const row = (result.data || [])[0] as Record<string, unknown> | undefined;
  return row ? rowToAttendanceSession(row) : null;
}

/**
 * Close every published gathering whose window has run out.
 *
 * Lazy rather than scheduled. Reads already treat an expired session as
 * inactive, so nothing depends on this having run -- it exists so the admin
 * register shows "Closed" instead of a permanent row of stale "Open" badges,
 * and so a cron job is not a prerequisite for correct behaviour.
 */
async function closeExpiredSessions(now: Date): Promise<void> {
  const client = supabaseAdmin();
  if (!client) return;
  const stamp = now.toISOString();
  const result = await client
    .from("attendance_sessions")
    .update({ status: "closed", is_active: false, updated_at: stamp })
    .eq("workspace_id", MOSAIC_WORKSPACE_ID)
    .eq("status", "published")
    .lt("expires_at", stamp);
  // A failure here must not stop someone checking in. The window has expired
  // either way, and every read derives isActive from the expiry itself.
  if (result.error) console.error("attendance: could not close expired sessions", sanitizeSupabaseError(result.error));
}

/** How many live rows a gathering holds. Used to tell an empty session from a used one. */
async function countLiveRecords(sessionId: string): Promise<number> {
  const client = supabaseAdmin();
  if (!client) return 0;
  const result = await client
    .from("attendance_records")
    .select("id", { count: "exact", head: true })
    .eq("workspace_id", MOSAIC_WORKSPACE_ID)
    .eq("session_id", sessionId)
    .neq("attendance_status", "voided");
  if (result.error) throw result.error;
  return result.count || 0;
}

/**
 * The gathering a kiosk scan belongs to, opening one if none is running.
 *
 * The church does not want to remember to press a button before the service.
 * The first person to scan starts the window; everyone who scans in the next
 * four hours joins it; the window then closes itself. An admin can rename,
 * split or merge afterwards, which is where the tidying belongs -- not in front
 * of a queue of people trying to sit down.
 */
export async function openOrCreateSession(now: Date = new Date()): Promise<AttendanceSession> {
  const client = supabaseAdmin();
  if (!client) throw new Error("Supabase is not configured.");

  // Look before sweeping. The overwhelmingly common case on a Sunday is that a
  // window is already open, and in that case there is nothing expired to close
  // -- running the sweep first spent a round trip, on every single scan, to
  // update nothing.
  const open = await currentOpenSession(now);
  if (open) return open;

  await closeExpiredSessions(now);

  const id = randomUUID();
  const startsAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + ATTENDANCE_WINDOW_MS).toISOString();
  const eventDate = churchDate(now);
  const startTime = churchTime(now);

  await mutateTableWithOptionalRetry("attendance_sessions", "create", undefined, {
    id,
    title: `${churchWeekday(now)} gathering — ${eventDate} ${startTime}`,
    session_type: "service",
    service_type: "service",
    session_date: eventDate,
    event_date: eventDate,
    start_time: startTime,
    starts_at: startsAt,
    ends_at: expiresAt,
    location: "",
    qr_token: randomUUID(),
    status: "published",
    published_at: startsAt,
    expires_at: expiresAt,
    is_active: true,
    enable_offering_prompt: false,
    // Marks it as opened by a scan rather than by a person, so an admin
    // reviewing the register can tell the two apart.
    metadata: { autoOpened: true },
    created_at: startsAt,
    updated_at: startsAt
    // Every alias is optional. This database has session_type and event_date
    // but not service_type or session_date; another may have the reverse. The
    // retry drops whichever Postgres rejects rather than failing the check-in.
  }, ["service_type", "session_date", "event_date", "session_type", "start_time", "starts_at", "ends_at", "published_at", "expires_at", "is_active", "enable_offering_prompt", "metadata", "updated_at"]);

  // Two people scanning in the same instant can both get past the check above
  // and both insert. Whoever started earliest wins, and the loser -- which is
  // still empty, because nothing has been written against it yet -- is removed
  // rather than left as a phantom gathering with a headcount of zero.
  const winner = await currentOpenSession(now);
  if (!winner) return requireSession(id);
  if (winner.id === id) return winner;
  if ((await countLiveRecords(id)) === 0) {
    const removed = await client.from("attendance_sessions").delete().eq("id", id).eq("workspace_id", MOSAIC_WORKSPACE_ID);
    if (removed.error) reportWriteFailure("attendance loser session cleanup", removed.error);
  }
  return winner;
}

/** One gathering by id, or a clear error. */
async function requireSession(id: string): Promise<AttendanceSession> {
  const client = supabaseAdmin();
  if (!client) throw new Error("Supabase is not configured.");
  const result = await scopedSelect(client, "attendance_sessions").eq("id", id).limit(1);
  if (result.error) throw result.error;
  const row = (result.data || [])[0] as Record<string, unknown> | undefined;
  if (!row) throw new Error("Gathering not found.");
  return rowToAttendanceSession(row);
}

/* -------------------------------------------------------------------------
 * Admin corrections: rename, split, merge
 * ---------------------------------------------------------------------- */

/**
 * A correction an admin can act on, as opposed to the database being down.
 * The route turns these into a 400 carrying the message, not a 500.
 */
export class AttendanceEditError extends Error {}

/**
 * Rename a gathering.
 *
 * Safe by construction, and worth saying plainly because the church asked
 * whether renaming would rewrite history: it cannot. Attendance rows key on
 * session_id and carry their own name, phone and time snapshots. No row stores
 * a session title, so this touches exactly one column of one row.
 */
export async function renameAttendanceSession(id: string, title: string): Promise<void> {
  const trimmed = title.trim();
  if (!trimmed) throw new AttendanceEditError("A gathering needs a name.");
  await requireSession(id);
  await mutateTableWithOptionalRetry("attendance_sessions", "update", id, {
    title: trimmed,
    updated_at: new Date().toISOString()
  }, ["updated_at"]);
}

/**
 * Split one gathering in two at a moment in time.
 *
 * The rolling window does not know that the 9am service ended and the 11am one
 * began; it only knows four hours passed. This is how that gets corrected
 * afterwards: everyone who checked in from `cutOff` onwards moves to a new
 * gathering, and the original keeps the rest.
 *
 * Refuses a cut-off that would leave either side empty. A "split" that moves
 * nobody, or moves everybody, is a rename that has lost half its meaning -- and
 * the admin would be left looking at a gathering with a headcount of zero
 * wondering where the register went.
 */
export async function splitAttendanceSession(id: string, cutOffIso: string, newTitle: string): Promise<AttendanceSession> {
  const client = supabaseAdmin();
  if (!client) throw new Error("Supabase is not configured.");

  const cutOff = Date.parse(cutOffIso);
  if (!Number.isFinite(cutOff)) throw new AttendanceEditError("That split time is not a valid date and time.");
  const title = newTitle.trim();
  if (!title) throw new AttendanceEditError("The second gathering needs a name.");

  const source = await requireSession(id);
  const records = await listAttendanceRecordsForSession(id);
  const live = records.filter((record) => record.attendanceStatus !== "voided");

  const moving = live.filter((record) => Date.parse(record.scanTime) >= cutOff);
  if (!moving.length) throw new AttendanceEditError("Nobody checked in at or after that time, so there is nothing to split off.");
  if (moving.length === live.length) throw new AttendanceEditError("Everybody checked in at or after that time. Choose a later split time, or rename this gathering instead.");

  const newId = randomUUID();
  const stamp = new Date().toISOString();
  const cutOffStamp = new Date(cutOff).toISOString();

  await mutateTableWithOptionalRetry("attendance_sessions", "create", undefined, {
    id: newId,
    title,
    // Inherits the original's type, date and location: it is the same day at
    // the same church, and re-deriving them from `now` would file a correction
    // made on Monday against Monday's date.
    session_type: source.sessionType,
    service_type: source.sessionType,
    session_date: source.eventDate,
    event_date: source.eventDate,
    start_time: churchTime(new Date(cutOff)),
    starts_at: cutOffStamp,
    ends_at: source.endsAt || null,
    location: source.location,
    qr_token: randomUUID(),
    // Closed, not published. It is a record of something that already happened;
    // opening a second live QR by accident is exactly what nobody wants.
    status: "closed",
    published_at: source.publishedAt || cutOffStamp,
    expires_at: cutOffStamp,
    is_active: false,
    enable_offering_prompt: source.enableOfferingPrompt,
    metadata: { splitFrom: id, splitAt: cutOffStamp },
    created_at: stamp,
    updated_at: stamp
    // Every alias is optional. This database has session_type and event_date
    // but not service_type or session_date; another may have the reverse. The
    // retry drops whichever Postgres rejects rather than failing the check-in.
  }, ["service_type", "session_date", "event_date", "session_type", "start_time", "starts_at", "ends_at", "published_at", "expires_at", "is_active", "enable_offering_prompt", "metadata", "updated_at"]);

  const moved = await client
    .from("attendance_records")
    .update({ session_id: newId, updated_at: stamp })
    .eq("workspace_id", MOSAIC_WORKSPACE_ID)
    .in("id", moving.map((record) => record.id));
  if (moved.error) throw moved.error;

  return requireSession(newId);
}

/**
 * The rows that would double-count somebody, once two gatherings are one.
 *
 * Pure, and exported so it can be tested without a database: getting this wrong
 * means a merge silently inflates the headcount, which is precisely the number
 * the church reports on.
 *
 * For each person the earliest check-in survives -- that is the one that says
 * when they actually arrived -- and every later row is surplus. Rows already
 * voided, and rows with no person attached (a manual "visitor" entry with no
 * id), are left alone: there is nothing to match them against.
 */
export function surplusCheckIns(records: AttendanceRecord[]): AttendanceRecord[] {
  const byPerson = new Map<string, AttendanceRecord[]>();
  records
    .filter((record) => record.attendanceStatus !== "voided" && record.personId)
    .slice()
    .sort((a, b) => a.scanTime.localeCompare(b.scanTime))
    .forEach((record) => {
      const list = byPerson.get(record.personId);
      if (list) list.push(record);
      else byPerson.set(record.personId, [record]);
    });
  return Array.from(byPerson.values()).flatMap((list) => list.slice(1));
}

/**
 * Move every record from one gathering into another, then close the source.
 *
 * The source is closed rather than deleted. It keeps the audit trail -- an
 * admin can see that a gathering existed and where its people went -- and
 * deleting a row that records were pointing at a moment ago is the kind of
 * thing that goes wrong quietly.
 *
 * Duplicates matter here. Merging two windows that both hold the same person
 * (they checked in, the window rolled, they scanned again) would otherwise
 * count them twice. The earliest check-in is kept as `present` and the rest are
 * voided with a reason, so the headcount after a merge is the number of PEOPLE,
 * which is what the merge was for.
 */
export async function mergeAttendanceSessions(sourceId: string, targetId: string): Promise<{ moved: number; voided: number }> {
  const client = supabaseAdmin();
  if (!client) throw new Error("Supabase is not configured.");
  if (sourceId === targetId) throw new AttendanceEditError("Choose two different gatherings to merge.");

  await requireSession(sourceId);
  await requireSession(targetId);

  const stamp = new Date().toISOString();
  const [sourceRecords, targetRecords] = await Promise.all([
    listAttendanceRecordsForSession(sourceId),
    listAttendanceRecordsForSession(targetId)
  ]);

  const moved = await client
    .from("attendance_records")
    .update({ session_id: targetId, updated_at: stamp })
    .eq("workspace_id", MOSAIC_WORKSPACE_ID)
    .eq("session_id", sourceId);
  if (moved.error) throw moved.error;

  const surplus = surplusCheckIns([...targetRecords, ...sourceRecords]);
  if (surplus.length) {
    const voided = await client
      .from("attendance_records")
      .update({ attendance_status: "voided", status: "voided", updated_at: stamp })
      .eq("workspace_id", MOSAIC_WORKSPACE_ID)
      .in("id", surplus.map((record) => record.id));
    if (voided.error) throw voided.error;
  }

  await mutateTableWithOptionalRetry("attendance_sessions", "update", sourceId, {
    status: "closed",
    is_active: false,
    expires_at: stamp,
    metadata: { mergedInto: targetId, mergedAt: stamp },
    updated_at: stamp
  }, ["is_active", "expires_at", "metadata", "updated_at"]);

  return { moved: sourceRecords.length, voided: surplus.length };
}
