import { canViewCollection, hasPermission, type PermissionKey } from "./permissions";
import type { AdminRole, DashboardCounts, Database, Settings } from "./types";

/**
 * Redaction shared by every server-to-browser path.
 *
 * `/api/records` redacted the database it returned, but `/admin` passed the
 * unfiltered object straight into the client component as `initialDb`, so the
 * redaction was defeated by loading the page. Both paths use this now.
 */

/** Settings keys that are secrets rather than site configuration. */
const secretSettingPattern = /(token|secret|password|api_?key|service_?role)/i;

export function redactSettings(settings: Settings): Settings {
  const copy = { ...settings } as Settings & Record<string, unknown>;
  for (const key of Object.keys(copy)) {
    if (secretSettingPattern.test(key)) delete copy[key];
  }
  return copy;
}

export function redactForRole(db: Database, role: AdminRole): Database {
  const redacted = { ...db } as Database & Record<string, unknown>;
  for (const key of Object.keys(redacted)) {
    const value = redacted[key];
    if (Array.isArray(value) && !canViewCollection(role, key)) {
      redacted[key] = [];
    }
  }
  if (redacted.settings) redacted.settings = redactSettings(redacted.settings);
  return redacted as Database;
}

/**
 * The dashboard count tiles leak collection contents too.
 *
 * `/admin` redacted the database but then passed live counts for members,
 * health statuses, admissions, reports and attendance to every role, so a
 * general_admin learned how many members the church has and how many are in
 * pastoral difficulty. A count this specific is still disclosure.
 */
const countPermissions: Record<string, PermissionKey> = {
  events: "view_public_content",
  departments: "view_public_content",
  newVisitors: "view_follow_up",
  unreadAi: "view_ai_knowledge",
  admins: "manage_admin_users",
  members: "view_members",
  activeMembers: "view_members",
  firstTimersThisMonth: "view_first_timers",
  pendingFollowUps: "view_follow_up",
  attendanceThisWeek: "view_attendance",
  healthGreen: "view_member_health",
  healthYellow: "view_member_health",
  healthRed: "view_member_health",
  submittedDepartmentReports: "view_department_reports",
  missingDepartmentReports: "view_department_reports",
  openTasks: "view_church_tasks",
  overdueTasks: "view_church_tasks",
  activeForms: "view_forms",
  attendanceSessions: "view_attendance"
};

export function redactCountsForRole(counts: DashboardCounts, role: AdminRole): DashboardCounts {
  const redacted = { ...counts } as DashboardCounts & Record<string, unknown>;
  for (const [key, permission] of Object.entries(countPermissions)) {
    if (!hasPermission(role, permission)) redacted[key] = null;
  }
  return redacted as DashboardCounts;
}
