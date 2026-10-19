import type { AdminRole } from "./types";

export type PermissionKey =
  | "view_members"
  | "manage_members"
  | "view_first_timers"
  | "manage_first_timers"
  | "view_follow_up"
  | "manage_follow_up"
  | "view_attendance"
  | "manage_attendance"
  | "view_member_health"
  | "view_growth_groups"
  | "manage_growth_groups"
  | "view_department_reports"
  | "submit_department_reports"
  | "review_department_reports"
  | "manage_secretariat_reports"
  | "view_meeting_minutes"
  | "manage_meeting_minutes"
  | "view_church_tasks"
  | "manage_church_tasks"
  | "view_forms"
  | "manage_forms"
  | "view_form_responses"
  | "manage_payment_qr"
  | "view_ai_insights"
  | "manage_admin_users"
  | "manage_settings"
  // Public site content -- events, departments, resources, the Bible plan,
  // site sections, giving items, media and the visitor inbox. Previously
  // ungoverned: /api/records had no entry for any of them, so its permission
  // check short-circuited and one permission was enough to delete every event.
  | "view_public_content"
  | "manage_public_content"
  // The knowledge base the public Q&A answers from, and its question inbox.
  | "view_ai_knowledge"
  | "manage_ai_knowledge";

/**
 * Every key in the union, derived rather than hand-listed.
 *
 * The previous hand-copied array silently omitted any permission added to the
 * union later, which is how the public-content collections ended up ungoverned:
 * even `super_admin` would not have been granted a permission missing from
 * here. The `satisfies` clause makes an omission a compile error.
 */
const allPermissions = [
  "view_members",
  "manage_members",
  "view_first_timers",
  "manage_first_timers",
  "view_follow_up",
  "manage_follow_up",
  "view_attendance",
  "manage_attendance",
  "view_member_health",
  "view_growth_groups",
  "manage_growth_groups",
  "view_department_reports",
  "submit_department_reports",
  "review_department_reports",
  "manage_secretariat_reports",
  "view_meeting_minutes",
  "manage_meeting_minutes",
  "view_church_tasks",
  "manage_church_tasks",
  "view_forms",
  "manage_forms",
  "view_form_responses",
  "manage_payment_qr",
  "view_ai_insights",
  "manage_admin_users",
  "manage_settings",
  "view_public_content",
  "manage_public_content",
  "view_ai_knowledge",
  "manage_ai_knowledge"
] as const satisfies readonly PermissionKey[];

// Compile-time proof that the list above covers the whole union: if a key is
// added to PermissionKey and not to allPermissions, this assignment fails.
const _exhaustive: (typeof allPermissions)[number] = null as unknown as PermissionKey;
void _exhaustive;

export const rolePermissions: Record<AdminRole, PermissionKey[]> = {
  super_admin: [...allPermissions],
  pastor: allPermissions.filter((permission) => permission !== "manage_settings"),
  technical_admin: ["manage_admin_users", "manage_settings", "view_forms", "manage_forms", "view_form_responses", "view_ai_insights", "view_public_content", "manage_public_content", "view_ai_knowledge", "manage_ai_knowledge"],
  secretariat: [
    "view_department_reports",
    "review_department_reports",
    "manage_secretariat_reports",
    "view_meeting_minutes",
    "manage_meeting_minutes",
    "view_church_tasks",
    "manage_church_tasks",
    "view_forms",
    "view_form_responses",
    "view_ai_insights"
  ],
  follow_up_unit: [
    "view_members",
    "view_first_timers",
    "manage_first_timers",
    "view_follow_up",
    "manage_follow_up",
    "view_attendance",
    "view_member_health",
    "view_church_tasks"
  ],
  department_leader: ["view_members", "view_department_reports", "submit_department_reports", "view_church_tasks", "view_forms", "view_public_content"],
  growth_group_leader: ["view_members", "view_attendance", "view_member_health", "view_growth_groups", "manage_growth_groups", "view_public_content"],
  finance_admin: ["manage_payment_qr"],
  media_admin: ["view_forms", "manage_forms", "view_form_responses", "view_public_content", "manage_public_content"],
  general_admin: ["view_first_timers", "view_follow_up", "view_forms", "view_public_content"],
  admin: ["view_first_timers", "view_follow_up", "view_attendance", "view_forms", "view_form_responses", "view_public_content"]
};

/**
 * Which permission governs each collection, for reads and for writes.
 *
 * One table, used by both /api/records and the admin nav, so a collection
 * cannot be gated in the UI and open at the API -- or, as was the case for
 * eleven of these, governed in neither. Anything absent from this map is
 * refused outright rather than allowed: an unmapped collection is a mistake,
 * and the safe reading of a mistake is "no".
 */
export const collectionAccess: Record<string, { view: PermissionKey; manage: PermissionKey }> = {
  members: { view: "view_members", manage: "manage_members" },
  firstTimers: { view: "view_first_timers", manage: "manage_first_timers" },
  followUpActions: { view: "view_follow_up", manage: "manage_follow_up" },
  communicationLogs: { view: "view_follow_up", manage: "manage_follow_up" },
  attendanceSessions: { view: "view_attendance", manage: "manage_attendance" },
  attendanceRecords: { view: "view_attendance", manage: "manage_attendance" },
  memberHealthSnapshots: { view: "view_member_health", manage: "manage_members" },
  growthGroups: { view: "view_growth_groups", manage: "manage_growth_groups" },
  growthGroupAttendance: { view: "view_growth_groups", manage: "manage_growth_groups" },
  departmentReports: { view: "view_department_reports", manage: "submit_department_reports" },
  secretariatReportCycles: { view: "view_department_reports", manage: "manage_secretariat_reports" },
  consolidatedReports: { view: "view_department_reports", manage: "manage_secretariat_reports" },
  meetingMinutes: { view: "view_meeting_minutes", manage: "manage_meeting_minutes" },
  churchTasks: { view: "view_church_tasks", manage: "manage_church_tasks" },
  customForms: { view: "view_forms", manage: "manage_forms" },
  customFormResponses: { view: "view_form_responses", manage: "manage_forms" },
  paymentQrSettings: { view: "manage_payment_qr", manage: "manage_payment_qr" },
  settings: { view: "manage_settings", manage: "manage_settings" },
  admins: { view: "manage_admin_users", manage: "manage_admin_users" },
  // Previously ungoverned -- the whole public face of the church.
  siteSections: { view: "view_public_content", manage: "manage_public_content" },
  events: { view: "view_public_content", manage: "manage_public_content" },
  departments: { view: "view_public_content", manage: "manage_public_content" },
  resources: { view: "view_public_content", manage: "manage_public_content" },
  bibleReadings: { view: "view_public_content", manage: "manage_public_content" },
  givingItems: { view: "view_public_content", manage: "manage_public_content" },
  mediaAssets: { view: "view_public_content", manage: "manage_public_content" },
  messageTemplates: { view: "view_follow_up", manage: "manage_follow_up" },
  visitors: { view: "view_follow_up", manage: "manage_follow_up" },
  aiChatLogs: { view: "view_ai_knowledge", manage: "manage_ai_knowledge" },
  aiKnowledgeBase: { view: "view_ai_knowledge", manage: "manage_ai_knowledge" },
  // Real tables as of 20260818_content_collections.sql. "announcements" was
  // already in the /api/records zod schema but missing here, and this map denies
  // by default -- so every announcement save was rejected with a 403 rather
  // than ever reaching the database.
  announcements: { view: "view_public_content", manage: "manage_public_content" },
  affirmations: { view: "view_public_content", manage: "manage_public_content" },
  businesses: { view: "view_public_content", manage: "manage_public_content" },
  messages: { view: "view_follow_up", manage: "manage_follow_up" }
};

export function hasPermission(role: AdminRole, permission: PermissionKey) {
  return role === "super_admin" || rolePermissions[role]?.includes(permission) || false;
}

/**
 * Permission needed to see a non-public media asset, by the table it is
 * attached to.
 *
 * Uploads carry a `linkedTable`. The media library and download route used to
 * gate every asset on `view_public_content`, so a media_admin could open an
 * `admin_only` attachment on a department report or meeting minute they are not
 * allowed to read. An unrecognised link fails closed to `manage_public_content`.
 */
const mediaLinkedPermissions: Record<string, PermissionKey> = {
  members: "view_members",
  "first-timers": "view_first_timers",
  firsttimers: "view_first_timers",
  "first_timers": "view_first_timers",
  "member-health": "view_member_health",
  memberhealthsnapshots: "view_member_health",
  member_health: "view_member_health",
  "growth-groups": "view_growth_groups",
  growthgroups: "view_growth_groups",
  growth_groups: "view_growth_groups",
  "department-reports": "view_department_reports",
  departmentreports: "view_department_reports",
  department_reports: "view_department_reports",
  "meeting-minutes": "view_meeting_minutes",
  meetingminutes: "view_meeting_minutes",
  meeting_minutes: "view_meeting_minutes",
  "follow-up-actions": "view_follow_up",
  followupactions: "view_follow_up",
  follow_up_actions: "view_follow_up",
  "church-tasks": "view_church_tasks",
  churchtasks: "view_church_tasks",
  church_tasks: "view_church_tasks",
  "custom-form-responses": "view_form_responses",
  customformresponses: "view_form_responses",
  custom_form_responses: "view_form_responses",
  // Public site content, and the unattached library.
  events: "view_public_content",
  departments: "view_public_content",
  resources: "view_public_content",
  "giving-items": "view_public_content",
  giving_items: "view_public_content",
  givingitems: "view_public_content",
  sitedsections: "view_public_content",
  sitesections: "view_public_content",
  announcements: "view_public_content",
  affirmations: "view_public_content",
  businesses: "view_public_content",
  "media-library": "view_public_content",
  media_library: "view_public_content",
  medialibrary: "view_public_content"
};

/**
 * Uploading an attachment is a WRITE to the module it is attached to, not a
 * write to the public site. Gating every upload on `manage_public_content` meant
 * a department leader could not attach a file to their own report, and the
 * secretariat could not attach one to a meeting minute -- so in practice they
 * were over-restricted, not exposed.
 */
const mediaLinkedManagePermissions: Record<string, PermissionKey> = {
  members: "manage_members",
  "first-timers": "manage_first_timers",
  firsttimers: "manage_first_timers",
  first_timers: "manage_first_timers",
  "member-health": "manage_members",
  memberhealthsnapshots: "manage_members",
  member_health: "manage_members",
  "growth-groups": "manage_growth_groups",
  growthgroups: "manage_growth_groups",
  growth_groups: "manage_growth_groups",
  "department-reports": "submit_department_reports",
  departmentreports: "submit_department_reports",
  department_reports: "submit_department_reports",
  "meeting-minutes": "manage_meeting_minutes",
  meetingminutes: "manage_meeting_minutes",
  meeting_minutes: "manage_meeting_minutes",
  "follow-up-actions": "manage_follow_up",
  followupactions: "manage_follow_up",
  follow_up_actions: "manage_follow_up",
  "church-tasks": "manage_church_tasks",
  churchtasks: "manage_church_tasks",
  church_tasks: "manage_church_tasks",
  "custom-form-responses": "manage_forms",
  customformresponses: "manage_forms",
  custom_form_responses: "manage_forms"
};

export function canUploadMediaLinkedTo(role: AdminRole, linkedTable: string | undefined) {
  const key = String(linkedTable || "").trim().toLowerCase();
  // Unknown or unattached: only a role that owns the media library may write.
  if (!key) return hasPermission(role, "manage_public_content");
  return hasPermission(role, mediaLinkedManagePermissions[key] || "manage_public_content");
}

export function canViewMediaLinkedTo(role: AdminRole, linkedTable: string | undefined) {
  const key = String(linkedTable || "").trim().toLowerCase();
  // An empty link means the deployment has no linkage metadata, not that the
  // asset is part of the unattached public library. Treating the two the same
  // gave every `view_public_content` holder -- including department and
  // growth-group leaders -- the run of every attachment. Unknown fails closed.
  if (!key) return hasPermission(role, "manage_public_content");
  const permission = mediaLinkedPermissions[key];
  return hasPermission(role, permission || "manage_public_content");
}

/** Can this role write to the collection? Unmapped collections are refused. */
export function canManageCollection(role: AdminRole, collection: string) {
  const access = collectionAccess[collection];
  return Boolean(access) && hasPermission(role, access.manage);
}

/** Can this role read the collection? Unmapped collections are refused. */
export function canViewCollection(role: AdminRole, collection: string) {
  const access = collectionAccess[collection];
  return Boolean(access) && hasPermission(role, access.view);
}

export function canManageRole(role: AdminRole) {
  return hasPermission(role, "manage_admin_users");
}

/**
 * Role seniority, used for privilege assignment.
 *
 * `technical_admin` necessarily held `manage_admin_users`, but the API let it
 * create or PATCH any account to `super_admin` -- so the technical role could
 * grant itself every data permission. An actor may now assign only roles
 * strictly below its own, and only `super_admin` may mint another
 * `super_admin`. Self-role changes are refused separately in the route.
 */
const roleRank: Record<AdminRole, number> = {
  super_admin: 100,
  pastor: 90,
  admin: 80,
  technical_admin: 70,
  secretariat: 60,
  finance_admin: 60,
  media_admin: 60,
  department_leader: 50,
  follow_up_unit: 50,
  growth_group_leader: 50,
  general_admin: 40
};

/** May `actor` grant `target` to somebody? */
export function canAssignRole(actor: AdminRole, target: AdminRole) {
  if (actor === "super_admin") return true;
  if (target === "super_admin") return false;
  return roleRank[target] < roleRank[actor];
}

/** May `actor` change or deactivate an account that currently has `targetRole`? */
export function canModifyAdmin(actor: AdminRole, targetRole: AdminRole) {
  if (actor === "super_admin") return true;
  return roleRank[targetRole] < roleRank[actor];
}
