import { describe, expect, it } from "vitest";
import { isDepartmentReportLink } from "@/lib/reportAccess";

describe("isDepartmentReportLink", () => {
  it("recognises every spelling the client and permission maps use", () => {
    // The UI sends the collection key verbatim; safeName lowercases it.
    expect(isDepartmentReportLink("departmentReports")).toBe(true);
    expect(isDepartmentReportLink("departmentreports")).toBe(true);
    expect(isDepartmentReportLink("department-reports")).toBe(true);
    expect(isDepartmentReportLink("department_reports")).toBe(true);
    expect(isDepartmentReportLink("Department-Reports")).toBe(true);
  });

  it("does not match a different module", () => {
    expect(isDepartmentReportLink("meeting-minutes")).toBe(false);
    expect(isDepartmentReportLink("members")).toBe(false);
    expect(isDepartmentReportLink("")).toBe(false);
    expect(isDepartmentReportLink(undefined)).toBe(false);
  });
});
