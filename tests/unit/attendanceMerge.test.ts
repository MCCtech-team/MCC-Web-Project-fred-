import { describe, expect, it } from "vitest";
import { surplusCheckIns } from "@/lib/attendance";
import type { AttendanceRecord } from "@/lib/types";

function record(partial: Partial<AttendanceRecord> & { id: string; personId: string; scanTime: string }): AttendanceRecord {
  return {
    sessionId: "session-a",
    personType: "member",
    memberId: partial.personId,
    firstTimerId: "",
    profileSubmissionId: "",
    fullNameSnapshot: "Someone",
    phoneSnapshot: "",
    emailSnapshot: "",
    attendanceStatus: "present",
    source: "qr",
    createdAt: partial.scanTime,
    ...partial
  };
}

describe("surplusCheckIns", () => {
  it("finds nothing when everybody appears once", () => {
    const rows = [
      record({ id: "1", personId: "amara", scanTime: "2026-09-06T02:00:00.000Z" }),
      record({ id: "2", personId: "bola", scanTime: "2026-09-06T02:05:00.000Z" })
    ];
    expect(surplusCheckIns(rows)).toEqual([]);
  });

  it("keeps the earliest check-in and returns the rest", () => {
    // Someone checked in, the four-hour window rolled over, and they scanned
    // again. Merging the two windows must count them once -- and the row that
    // survives has to be the one that says when they actually arrived.
    const rows = [
      record({ id: "late", personId: "amara", scanTime: "2026-09-06T06:30:00.000Z" }),
      record({ id: "early", personId: "amara", scanTime: "2026-09-06T02:00:00.000Z" })
    ];
    const surplus = surplusCheckIns(rows);
    expect(surplus.map((row) => row.id)).toEqual(["late"]);
  });

  it("returns every extra row when someone appears three times", () => {
    const rows = [
      record({ id: "a", personId: "amara", scanTime: "2026-09-06T02:00:00.000Z" }),
      record({ id: "b", personId: "amara", scanTime: "2026-09-06T03:00:00.000Z" }),
      record({ id: "c", personId: "amara", scanTime: "2026-09-06T04:00:00.000Z" })
    ];
    expect(surplusCheckIns(rows).map((row) => row.id).sort()).toEqual(["b", "c"]);
  });

  it("ignores rows that are already voided", () => {
    // A voided row counts for nothing, so it is not competing with anybody and
    // must not cause a live row to be voided in its place.
    const rows = [
      record({ id: "voided", personId: "amara", scanTime: "2026-09-06T02:00:00.000Z", attendanceStatus: "voided" }),
      record({ id: "live", personId: "amara", scanTime: "2026-09-06T03:00:00.000Z" })
    ];
    expect(surplusCheckIns(rows)).toEqual([]);
  });

  it("leaves rows with no person attached alone", () => {
    // Two walk-ins added by hand with no id are two different people, not one
    // person twice. There is nothing to match them on, so nothing is collapsed.
    const rows = [
      record({ id: "1", personId: "", scanTime: "2026-09-06T02:00:00.000Z", personType: "visitor" }),
      record({ id: "2", personId: "", scanTime: "2026-09-06T02:01:00.000Z", personType: "visitor" })
    ];
    expect(surplusCheckIns(rows)).toEqual([]);
  });

  it("does not mutate the array it was given", () => {
    const rows = [
      record({ id: "late", personId: "amara", scanTime: "2026-09-06T06:30:00.000Z" }),
      record({ id: "early", personId: "amara", scanTime: "2026-09-06T02:00:00.000Z" })
    ];
    surplusCheckIns(rows);
    expect(rows.map((row) => row.id)).toEqual(["late", "early"]);
  });

  it("never marks the whole roster surplus", () => {
    // The failure that would matter: a merge that voids everybody and reports a
    // headcount of zero.
    const rows = Array.from({ length: 20 }, (_, index) =>
      record({ id: `r${index}`, personId: `p${index}`, scanTime: `2026-09-06T02:${String(index).padStart(2, "0")}:00.000Z` })
    );
    expect(surplusCheckIns(rows)).toHaveLength(0);
  });
});
