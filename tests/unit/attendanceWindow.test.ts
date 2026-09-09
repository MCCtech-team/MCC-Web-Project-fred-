import { describe, expect, it } from "vitest";
import { ATTENDANCE_WINDOW_HOURS, ATTENDANCE_WINDOW_MS } from "@/lib/attendanceWindow";
import { attendanceExpiry, attendanceSessionLifecycle } from "@/lib/store";
import { churchDate, churchTime, churchWeekday } from "@/lib/churchTime";

describe("the check-in window", () => {
  it("is four hours", () => {
    expect(ATTENDANCE_WINDOW_HOURS).toBe(4);
    expect(ATTENDANCE_WINDOW_MS).toBe(4 * 60 * 60 * 1000);
  });

  it("expires a code four hours after it is published", () => {
    const published = new Date("2026-09-06T02:00:00.000Z");
    expect(attendanceExpiry(published)).toBe("2026-09-06T06:00:00.000Z");
  });

  it("expires at the gathering's own end time when that comes first", () => {
    // Shortening a gathering has to shorten its code, or a QR outlives the
    // service it belongs to and records people against the wrong thing.
    const published = new Date("2026-09-06T02:00:00.000Z");
    expect(attendanceExpiry(published, "2026-09-06T03:30:00.000Z")).toBe("2026-09-06T03:30:00.000Z");
  });

  it("ignores an end time that falls after the window", () => {
    const published = new Date("2026-09-06T02:00:00.000Z");
    expect(attendanceExpiry(published, "2026-09-07T00:00:00.000Z")).toBe("2026-09-06T06:00:00.000Z");
  });

  it("ignores an unparseable end time rather than producing an invalid date", () => {
    const published = new Date("2026-09-06T02:00:00.000Z");
    expect(attendanceExpiry(published, "not a date")).toBe("2026-09-06T06:00:00.000Z");
  });
});

describe("attendanceSessionLifecycle", () => {
  it("stamps published_at and derives expiry when publishing", () => {
    const result = attendanceSessionLifecycle({ status: "published", publishedAt: "2026-09-06T02:00:00.000Z" });
    expect(result.status).toBe("published");
    expect(result.expires_at).toBe("2026-09-06T06:00:00.000Z");
    expect(result.is_active).toBe(true);
  });

  it("does not mark a draft active", () => {
    const result = attendanceSessionLifecycle({ status: "draft" });
    expect(result.status).toBe("draft");
    expect(result.is_active).toBe(false);
  });

  it("treats a closed gathering as closed even if is_active still says otherwise", () => {
    // is_active is a legacy mirror kept in step for older readers; `status` is
    // the authority, and disagreement must resolve towards status.
    const result = attendanceSessionLifecycle({ status: "closed", isActive: true });
    expect(result.status).toBe("closed");
    expect(result.is_active).toBe(false);
  });
});

describe("church local time", () => {
  /**
   * The reason this module exists. Vercel runs in UTC; the church is at UTC+8.
   * 07:00 on a Sunday in Changchun is 23:00 on Saturday in UTC, so a register
   * built from the UTC date would file an early prayer meeting under the wrong
   * day and the wrong weekday.
   */
  it("uses the church's date, not the server's, in the small hours", () => {
    const earlySunday = new Date("2026-09-05T23:30:00.000Z");
    expect(churchDate(earlySunday)).toBe("2026-09-06");
    expect(churchWeekday(earlySunday)).toBe("Sunday");
    expect(churchTime(earlySunday)).toBe("07:30");
  });

  it("agrees with UTC during the day", () => {
    const sundayMorning = new Date("2026-09-06T02:00:00.000Z");
    expect(churchDate(sundayMorning)).toBe("2026-09-06");
    expect(churchTime(sundayMorning)).toBe("10:00");
  });
});
