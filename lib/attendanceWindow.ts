/**
 * How long a check-in window stays open.
 *
 * Its own module because both the server (lib/store.ts, lib/attendance.ts) and
 * a "use client" panel need the number, and everything else on the server side
 * of attendance pulls in node:crypto and the Supabase client. A leaf module
 * with no imports can be shared by both without dragging either into the
 * browser bundle.
 *
 * This value was previously the literal 15, written out in three places that
 * had drifted apart -- lib/store.ts, the admin panel's copy, and the check-in
 * page's error text -- while the migration that created the column commented
 * 24. One constant, one meaning.
 */

/**
 * Four hours: long enough to cover a service and the fellowship after it,
 * short enough that a code photographed this morning cannot record someone
 * against this evening's gathering.
 */
export const ATTENDANCE_WINDOW_HOURS = 4;

export const ATTENDANCE_WINDOW_MS = ATTENDANCE_WINDOW_HOURS * 60 * 60 * 1000;
