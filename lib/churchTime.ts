/**
 * Dates and times as the church experiences them.
 *
 * The church is in Changchun; Vercel runs in UTC. A gathering's `eventDate` is
 * the date printed on a register, so it has to be the local one. Between
 * midnight and 08:00 local the two disagree, which is precisely the window an
 * early prayer meeting falls in -- it would have been filed against the
 * previous day.
 *
 * Intl does the conversion rather than a hardcoded +8, so this stays correct
 * if the church ever moves or the zone's rules change.
 */

export const CHURCH_TIME_ZONE = "Asia/Shanghai";

const dateParts = new Intl.DateTimeFormat("en-CA", {
  timeZone: CHURCH_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit"
});

const timeParts = new Intl.DateTimeFormat("en-GB", {
  timeZone: CHURCH_TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  hour12: false
});

const weekdayPart = new Intl.DateTimeFormat("en-GB", {
  timeZone: CHURCH_TIME_ZONE,
  weekday: "long"
});

/** `2026-09-09`, in church local time. en-CA formats as ISO, which is why it is used here. */
export function churchDate(at: Date = new Date()): string {
  return dateParts.format(at);
}

/** `10:15`, 24-hour, in church local time. */
export function churchTime(at: Date = new Date()): string {
  return timeParts.format(at);
}

/** `Sunday`, in church local time. */
export function churchWeekday(at: Date = new Date()): string {
  return weekdayPart.format(at);
}
