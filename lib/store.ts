import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { reportWriteFailure, sanitizeSupabaseError, supabaseAdmin } from "./supabase";
import { MOSAIC_ORGANIZATION_ID, MOSAIC_WORKSPACE_ID, withMosaicTenant } from "./tenant";
import { signMemberHandle, verifyMemberHandle } from "./attendanceToken";
import { storagePathFromUrl } from "./mediaPath";
import { ATTENDANCE_WINDOW_MS } from "./attendanceWindow";
import { maskName, maskPhoneTail, type MaskedPerson } from "./mask";
import { mergeSearchRows, type MemberSearchRow } from "./checkinSearch";
import { duplicateNote, findDuplicateMember } from "./memberSubmission";
import type {
  AdminUser,
  AiChatLog,
  AiKnowledgeItem,
  Affirmation,
  Announcement,
  AttendanceRecord,
  AttendanceSession,
  BibleReading,
  Business,
  ChurchTask,
  CommunicationLog,
  ConsolidatedReport,
  CustomForm,
  CustomFormResponse,
  Database,
  DashboardCounts,
  Department,
  DepartmentReport,
  EventItem,
  FirstTimer,
  FollowUpAction,
  GivingItem,
  GrowthGroup,
  GrowthGroupAttendance,
  MeetingMinutes,
  Member,
  MemberHealthSnapshot,
  MediaAsset,
  MessageLog,
  MessageTemplate,
  PaymentQrSetting,
  PublishStatus,
  Resource,
  SecretariatReportCycle,
  SiteSection,
  Visitor
} from "./types";
import { applySavedItem, type SavedItem } from "./savedItem";

const dbPath = path.join(process.cwd(), "data", "mosaic-live-db.json");
const maxDefaultRecords = 5;
const maxOperationsDemoRecords = 3;
const defaultVisitorRecords = 0;
const primarySeedSiteSectionKeys = new Set(["home_hero", "services", "events_intro", "departments_intro", "visit_contact"]);

const visitorStatuses: Visitor["status"][] = ["new", "contacted", "followed_up", "closed"];
const publishStatuses: PublishStatus[] = ["draft", "published", "hidden", "archived"];
const recurrenceValues: EventItem["recurrence"][] = ["none", "weekly", "monthly", "yearly"];
const aiLogStatuses: AiChatLog["status"][] = ["unread", "read", "addressed", "archived", "answered", "routed", "closed"];
const tenantScopedTables = new Set([
  "admin_users",
  "site_sections",
  "events",
  "departments",
  "resources",
  "visitors",
  "message_templates",
  "bible_plan",
  "giving_items",
  "media_assets",
  "ai_chat_logs",
  "ai_knowledge_base",
  "members",
  "first_timers",
  "follow_up_actions",
  "attendance_sessions",
  "attendance_records",
  "member_health_snapshots",
  "growth_groups",
  "growth_group_attendance",
  "department_reports",
  "secretariat_report_cycles",
  "consolidated_reports",
  "meeting_minutes",
  "church_tasks",
  "custom_forms",
  "custom_form_responses",
  "payment_qr_settings",
  "communication_logs",
  "role_permissions",
  "announcements",
  "affirmations",
  "businesses",
  "messages"
]);

function tenantRowForTable(table: string, row: Record<string, unknown>) {
  return tenantScopedTables.has(table) ? withMosaicTenant(row) : row;
}

export function scopedSelect(client: NonNullable<ReturnType<typeof supabaseAdmin>>, table: string, columns = "*") {
  const query = client.from(table).select(columns) as any;
  return tenantScopedTables.has(table) ? query.eq("workspace_id", MOSAIC_WORKSPACE_ID) : query;
}

export function scopedCount(client: NonNullable<ReturnType<typeof supabaseAdmin>>, table: string) {
  const query = client.from(table).select("id", { count: "exact", head: true }) as any;
  return tenantScopedTables.has(table) ? query.eq("workspace_id", MOSAIC_WORKSPACE_ID) : query;
}

function emptySettings(): Database["settings"] {
  return {
    churchName: "",
    tagline: "",
    serviceTimes: "",
    location: "",
    locationAddress: "",
    locationAddressZh: "",
    mission: "",
    vision: "",
    telegramChannel: "",
    whatsappGroup: ""
  };
}

/**
 * A database with nothing in it, used when Supabase cannot be read.
 *
 * This replaced a fallback to `seedDatabase` -- a fictional dataset full of
 * "DEMO Member" rows. On any read failure the admin panel used to render that
 * invented content with no warning, and `publicSnapshot` even published a demo
 * attendance session and a live demo form. Empty and flagged is the honest
 * answer; the UI shows a banner instead of pretending.
 */
function emptyDatabase(dataError?: string): Database {
  return {
    admins: [],
    siteSections: [],
    events: [],
    departments: [],
    members: [],
    resources: [],
    businesses: [],
    givingItems: [],
    announcements: [],
    bibleReadings: [],
    affirmations: [],
    visitors: [],
    messageTemplates: [],
    messages: [],
    mediaAssets: [],
    aiChatLogs: [],
    aiKnowledgeBase: [],
    settings: emptySettings(),
    firstTimers: [],
    followUpActions: [],
    attendanceSessions: [],
    attendanceRecords: [],
    memberHealthSnapshots: [],
    growthGroups: [],
    growthGroupAttendance: [],
    departmentReports: [],
    secretariatReportCycles: [],
    consolidatedReports: [],
    meetingMinutes: [],
    churchTasks: [],
    customForms: [],
    customFormResponses: [],
    paymentQrSettings: [],
    communicationLogs: [],
    connected: false,
    dataError
  };
}

function uniqueRows<T>(rows: T[], keyForRow: (row: T) => string) {
  const seen = new Set<string>();
  return rows.filter((row) => {
    const key = keyForRow(row).toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function splitDefaultRows<T extends { id?: string }>(rows: T[], prefix: string) {
  return {
    defaults: rows.filter((row) => typeof row.id === "string" && row.id.startsWith(prefix)),
    custom: rows.filter((row) => !(typeof row.id === "string" && row.id.startsWith(prefix)))
  };
}

function capDefaultRows<T extends { id?: string }>(rows: T[], prefix: string, keyForRow: (row: T) => string, max = maxDefaultRecords) {
  const { defaults, custom } = splitDefaultRows(rows, prefix);
  return [...uniqueRows(defaults, keyForRow).slice(0, max), ...uniqueRows(custom, keyForRow)];
}

function trimDefaultRecords(db: Database): Database {
  const { defaults: defaultSections, custom: customSections } = splitDefaultRows(db.siteSections, "section-");
  const sectionRows = [
    ...uniqueRows(
      defaultSections.filter((section) => primarySeedSiteSectionKeys.has(section.key)),
      (section) => section.key || section.id
    ).slice(0, maxDefaultRecords),
    ...uniqueRows(customSections, (section) => section.key || section.id)
  ].sort((a, b) => a.sortOrder - b.sortOrder);

  return {
    ...db,
    siteSections: sectionRows,
    events: capDefaultRows(db.events, "event-", (event) => `${event.title}|${event.date}|${event.time}`),
    departments: capDefaultRows(db.departments, "dept-", (department) => department.name),
    resources: capDefaultRows(db.resources, "resource-", (resource) => resource.title),
    givingItems: capDefaultRows(db.givingItems, "qr-", (item) => item.label),
    bibleReadings: capDefaultRows(db.bibleReadings, "read-", (reading) => `${reading.title}|${reading.readings}`),
    visitors: capDefaultRows(db.visitors, "visit-", (visitor) => `${visitor.name}|${visitor.email}|${visitor.message}`, defaultVisitorRecords),
    messageTemplates: capDefaultRows(db.messageTemplates, "msg-", (template) => template.title),
    aiKnowledgeBase: capDefaultRows(db.aiKnowledgeBase, "kb-", (item) => item.question),
    announcements: capDefaultRows(db.announcements, "ann-", (announcement) => announcement.title),
    members: capDefaultRows(db.members, "member-", (member) => `${member.fullName}|${member.phone}|${member.email}`, maxOperationsDemoRecords),
    firstTimers: capDefaultRows(db.firstTimers, "first-", (item) => `${item.fullName}|${item.phone}|${item.email}`, maxOperationsDemoRecords),
    followUpActions: capDefaultRows(db.followUpActions, "follow-", (item) => `${item.targetType}|${item.targetId}|${item.message}`, maxOperationsDemoRecords),
    attendanceSessions: capDefaultRows(db.attendanceSessions, "session-", (item) => `${item.title}|${item.eventDate}|${item.qrToken}`, maxOperationsDemoRecords),
    attendanceRecords: capDefaultRows(db.attendanceRecords, "attend-", (item) => `${item.sessionId}|${item.personType}|${item.personId || item.phoneSnapshot}`, maxOperationsDemoRecords),
    memberHealthSnapshots: capDefaultRows(db.memberHealthSnapshots, "health-", (item) => `${item.memberId}|${item.periodStart}|${item.periodEnd}`, maxOperationsDemoRecords),
    growthGroups: capDefaultRows(db.growthGroups, "growth-", (item) => item.name, maxOperationsDemoRecords),
    growthGroupAttendance: capDefaultRows(db.growthGroupAttendance, "growth-attend-", (item) => `${item.growthGroupId}|${item.memberId}|${item.meetingDate}`, maxOperationsDemoRecords),
    departmentReports: capDefaultRows(db.departmentReports, "report-", (item) => `${item.departmentName}|${item.reportingMonth}`, maxOperationsDemoRecords),
    secretariatReportCycles: capDefaultRows(db.secretariatReportCycles, "cycle-", (item) => `${item.title}|${item.reportingMonth}`, maxOperationsDemoRecords),
    consolidatedReports: capDefaultRows(db.consolidatedReports, "consolidated-", (item) => `${item.title}|${item.periodStart}`, maxOperationsDemoRecords),
    meetingMinutes: capDefaultRows(db.meetingMinutes, "minutes-", (item) => `${item.meetingTitle}|${item.meetingDate}`, maxOperationsDemoRecords),
    churchTasks: capDefaultRows(db.churchTasks, "task-", (item) => `${item.title}|${item.dueDate}`, maxOperationsDemoRecords),
    customForms: capDefaultRows(db.customForms, "form-", (item) => `${item.title}|${item.qrToken}`, maxOperationsDemoRecords),
    customFormResponses: capDefaultRows(db.customFormResponses, "response-", (item) => `${item.formId}|${item.respondentEmail}|${item.submittedAt}`, maxOperationsDemoRecords),
    paymentQrSettings: capDefaultRows(db.paymentQrSettings, "payqr-", (item) => `${item.label}|${item.paymentMethod}`, 2),
    communicationLogs: capDefaultRows(db.communicationLogs, "comm-", (item) => `${item.targetType}|${item.targetId}|${item.message}`, maxOperationsDemoRecords)
  };
}

function readStatus(status: unknown, fallback: PublishStatus = "draft"): PublishStatus {
  return typeof status === "string" && publishStatuses.includes(status as PublishStatus) ? (status as PublishStatus) : fallback;
}

function publicStatus(isPublic: unknown): PublishStatus {
  return isPublic === false ? "hidden" : "published";
}

function visitorStatus(status: unknown): Visitor["status"] {
  return typeof status === "string" && visitorStatuses.includes(status as Visitor["status"]) ? (status as Visitor["status"]) : "new";
}

function aiLogStatus(status: unknown, needsReview: boolean): AiChatLog["status"] {
  if (typeof status === "string" && aiLogStatuses.includes(status as AiChatLog["status"])) return status as AiChatLog["status"];
  return needsReview ? "unread" : "answered";
}

function recurrence(value: unknown): EventItem["recurrence"] {
  return typeof value === "string" && recurrenceValues.includes(value as EventItem["recurrence"]) ? (value as EventItem["recurrence"]) : "none";
}

function isUuid(value: unknown) {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{12}$/i.test(value);
}

function withUuidId(id: unknown, row: Record<string, unknown>) {
  return isUuid(id) ? { id, ...row } : row;
}

function metadata(row: Record<string, unknown>) {
  return (row.metadata as Record<string, unknown>) || {};
}

function rowToAdmin(row: Record<string, unknown>): AdminUser {
  const role = typeof row.role === "string" ? row.role as AdminUser["role"] : "admin";
  return {
    id: String(row.id),
    email: String(row.email),
    displayName: String(row.display_name || row.displayName || "Admin"),
    role,
    active: row.is_active !== undefined ? row.is_active !== false : row.active !== false,
    mustChangePassword: row.must_change_password === true,
    createdAt: typeof row.created_at === "string" ? row.created_at : undefined,
    updatedAt: typeof row.updated_at === "string" ? row.updated_at : undefined
  };
}

function rowToSection(row: Record<string, unknown>): SiteSection {
  const rowMetadata = metadata(row);
  return {
    id: String(row.id),
    key: String(row.section_key || row.key),
    title: String(row.title || ""),
    subtitle: String(row.subtitle || rowMetadata.subtitle || ""),
    body: String(row.body || ""),
    metadata: rowMetadata,
    status: readStatus(row.status, publicStatus(row.is_public)),
    sortOrder: Number(row.sort_order || rowMetadata.sortOrder || 0),
    updatedAt: String(row.updated_at || new Date().toISOString())
  };
}

function rowToDepartment(row: Record<string, unknown>): Department {
  return {
    id: String(row.id),
    name: String(row.name || ""),
    leader: String(row.leader || "Leader pending"),
    purpose: String(row.description || row.purpose || ""),
    meetingSchedule: String(row.meeting_schedule || row.meetingSchedule || ""),
    status: readStatus(row.status, publicStatus(row.is_public)),
    imageUrl: String(row.image_url || row.imageUrl || "")
  };
}

function rowToResource(row: Record<string, unknown>): Resource {
  return {
    id: String(row.id),
    title: String(row.title || ""),
    type: String(row.resource_type || row.type || "document") as Resource["type"],
    accessType: String(row.access_level || row.access_type || row.accessType || "public") as Resource["accessType"],
    description: String(row.description || ""),
    status: readStatus(row.status, publicStatus(row.is_public)),
    url: String(row.url || ""),
    fileUrl: String(row.file_url || row.fileUrl || row.url || ""),
    imageUrl: String(row.image_url || row.imageUrl || "")
  };
}

function rowToVisitor(row: Record<string, unknown>): Visitor {
  return {
    id: String(row.id),
    name: String(row.name || ""),
    email: String(row.email || ""),
    phone: String(row.phone || ""),
    inquiryType: String(row.inquiry_type || row.inquiryType || "visit") as Visitor["inquiryType"],
    message: String(row.message || ""),
    createdAt: String(row.created_at || row.createdAt || new Date().toISOString()),
    status: visitorStatus(row.status),
    source: String(row.source || "website"),
    followUpNotes: String(row.follow_up_notes || row.followUpNotes || ""),
    adminResponse: String(row.admin_response || row.adminResponse || "")
  };
}

function rowToMessageTemplate(row: Record<string, unknown>): MessageTemplate {
  return {
    id: String(row.id),
    channel: String(row.channel || "whatsapp") as MessageTemplate["channel"],
    title: String(row.title || ""),
    body: String(row.body || ""),
    status: String(row.status || row.category || "prepared") as MessageTemplate["status"],
    createdAt: String(row.created_at || row.createdAt || new Date().toISOString())
  };
}

function rowToBibleReading(row: Record<string, unknown>): BibleReading {
  // The deployed table has no `day` column, so `row.day` is always undefined
  // and every card used to render "Day 1". The title carries the day in the
  // church's existing rows ("Day 1", "Day 2"), so read it from there until the
  // column is added.
  const title = String(row.title || "");
  const fromTitle = Number((/day\s*(\d+)/i.exec(title) || [])[1] || 0);
  const day = Number(row.day || row.day_number || fromTitle || 1);
  return {
    id: String(row.id),
    title: title || `Day ${day}`,
    day,
    date: String(row.date || row.created_at || ""),
    readings: String(row.reading || row.readings || ""),
    reflection: String(row.reflection || row.theme || ""),
    monthlyTheme: String(row.monthly_theme || row.monthlyTheme || row.theme || ""),
    weeklyAffirmation: String(row.weekly_affirmation || row.weeklyAffirmation || row.affirmation || ""),
    prayerFocus: String(row.prayer_focus || row.prayerFocus || ""),
    actionStep: String(row.action_step || row.actionStep || ""),
    status: readStatus(row.status, publicStatus(row.is_public))
  };
}

function rowToGivingItem(row: Record<string, unknown>): GivingItem {
  return {
    id: String(row.id),
    label: String(row.title || row.label || ""),
    purpose: String(row.description || row.purpose || ""),
    instructions: String(row.instruction || row.instructions || ""),
    imageHint: String(row.qr_url || row.image_hint || row.imageHint || ""),
    qrUrl: String(row.qr_url || row.qrUrl || ""),
    status: readStatus(row.status, publicStatus(row.is_public))
  };
}

// The four collections that had no table until 20260818_content_collections.sql.
// Same shape convention as every other mapper here: snake_case column with a
// camelCase fallback, so a row from either naming style maps cleanly.
function rowToAffirmation(row: Record<string, unknown>): Affirmation {
  return {
    id: String(row.id),
    week: String(row.week || ""),
    theme: String(row.theme || ""),
    scripture: String(row.scripture || ""),
    affirmation: String(row.affirmation || ""),
    prayerFocus: String(row.prayer_focus || row.prayerFocus || ""),
    action: String(row.action || ""),
    status: readStatus(row.status, "draft")
  };
}

function rowToBusiness(row: Record<string, unknown>): Business {
  return {
    id: String(row.id),
    name: String(row.name || ""),
    owner: String(row.owner || ""),
    category: String(row.category || ""),
    contact: String(row.contact || ""),
    description: String(row.description || ""),
    status: (String(row.status || "pending") as Business["status"]),
    // Approval and consent are independent: an approved listing still must not
    // appear publicly unless its owner agreed.
    publicConsent: row.public_consent === true || row.publicConsent === true
  };
}

function rowToMessageLog(row: Record<string, unknown>): MessageLog {
  return {
    id: String(row.id),
    channel: (String(row.channel || "telegram") as MessageLog["channel"]),
    title: String(row.title || ""),
    body: String(row.body || ""),
    status: (String(row.status || "draft") as MessageLog["status"]),
    createdAt: String(row.created_at || row.createdAt || "")
  };
}

function paymentQrStatus(row: Record<string, unknown>): PaymentQrSetting["status"] {
  const status = String(row.status || "");
  if (status === "active" || status === "inactive" || status === "archived") return status;
  return row.is_active === false ? "inactive" : "active";
}

function rowToAnnouncement(row: Record<string, unknown>): Announcement {
  return {
    id: String(row.id),
    title: String(row.title || ""),
    body: String(row.body || ""),
    audience: String(row.audience || row.category || "public") as Announcement["audience"],
    status: readStatus(row.status, publicStatus(row.is_public)),
    createdAt: String(row.created_at || row.createdAt || new Date().toISOString())
  };
}

function rowToEvent(row: Record<string, unknown>): EventItem {
  const startsAt = String(row.starts_at || row.startsAt || "");
  const eventDate = String(row.event_date || row.date || (startsAt ? startsAt.slice(0, 10) : ""));
  return {
    id: String(row.id),
    title: String(row.title || ""),
    description: String(row.description || ""),
    date: eventDate,
    time: String(row.event_time || row.time || (startsAt ? new Date(startsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "")),
    location: String(row.location || ""),
    category: String(row.category || row.event_type || "Church"),
    startsAt,
    endsAt: String(row.ends_at || row.endsAt || ""),
    eventType: String(row.event_type || row.eventType || row.category || ""),
    visibility: String(row.visibility || (row.is_public === false ? "private" : "public")) as EventItem["visibility"],
    displayOnHomepage: row.display_on_homepage === true || row.displayOnHomepage === true,
    status: readStatus(row.status, publicStatus(row.is_public)),
    reminder: String(row.reminder || ""),
    recurrence: recurrence(row.recurrence),
    recurrenceRule: String(row.recurrence_rule || row.recurrenceRule || ""),
    imageUrl: String(row.image_url || row.imageUrl || "")
  };
}

function rowToMediaAsset(row: Record<string, unknown>): MediaAsset {
  return {
    id: String(row.id),
    name: String(row.file_name || row.title || row.name || ""),
    url: String(row.file_url || row.url || ""),
    path: String(row.storage_path || row.path || row.file_url || ""),
    contentType: String(row.file_type || row.content_type || row.contentType || ""),
    size: Number(row.file_size || row.size || 0),
    visibility: String(row.visibility || "admin_only") as MediaAsset["visibility"],
    linkedTable: String(row.linked_table || row.linkedTable || ""),
    linkedRecordId: String(row.linked_record_id || row.linkedRecordId || ""),
    uploadedBy: typeof row.uploaded_by === "string" ? row.uploaded_by : undefined,
    createdAt: String(row.uploaded_at || row.created_at || row.createdAt || new Date().toISOString())
  };
}

function rowToAiChatLog(row: Record<string, unknown>): AiChatLog {
  const needsReview = row.needs_admin_review === true || row.routed === true;
  const status = aiLogStatus(row.status, needsReview);
  const routed = needsReview || status === "unread" || status === "read" || status === "routed";
  const answered = status === "answered" || status === "addressed" || status === "archived" || status === "closed";
  return {
    id: String(row.id),
    visitorName: String(row.visitor_name || row.visitorName || ""),
    visitorContact: String(row.visitor_contact || row.visitorContact || ""),
    userMessage: String(row.user_message || row.userMessage || ""),
    botResponse: String(row.bot_response || row.botResponse || ""),
    confidence: routed ? "low" : "medium",
    source: String(row.source || status || "chat"),
    routed,
    answered,
    status,
    adminNotes: String(row.admin_notes || row.adminNotes || ""),
    adminResponse: String(row.admin_response || row.adminResponse || ""),
    createdAt: String(row.created_at || row.createdAt || new Date().toISOString()),
    updatedAt: typeof row.updated_at === "string" ? row.updated_at : undefined
  };
}

function rowToAiKnowledgeItem(row: Record<string, unknown>): AiKnowledgeItem {
  const active = row.is_active !== false;
  return {
    id: String(row.id),
    question: String(row.question || ""),
    answer: String(row.answer || row.approved_answer || ""),
    keywords: Array.isArray(row.keywords) ? row.keywords.join(", ") : String(row.keywords || row.category || ""),
    category: String(row.category || "general"),
    active,
    status: readStatus(row.status, active ? "published" : "hidden"),
    visibility: String(row.visibility || "public") as AiKnowledgeItem["visibility"],
    createdAt: String(row.created_at || row.createdAt || new Date().toISOString()),
    updatedAt: String(row.updated_at || row.updatedAt || new Date().toISOString())
  };
}

export function rowToMember(row: Record<string, unknown>): Member {
  return {
    id: String(row.id),
    fullName: String(row.full_name || row.fullName || ""),
    phone: String(row.phone || ""),
    email: String(row.email || ""),
    gender: String(row.gender || ""),
    address: String(row.address || ""),
    location: String(row.location || ""),
    departmentId: String(row.department_id || row.departmentId || ""),
    growthGroupId: String(row.growth_group_id || row.growthGroupId || ""),
    dateJoined: String(row.date_joined || row.dateJoined || ""),
    membershipStatus: String(row.membership_status || row.membershipStatus || "active") as Member["membershipStatus"],
    baptismStatus: String(row.baptism_status || row.baptismStatus || ""),
    leadershipRole: String(row.leadership_role || row.leadershipRole || ""),
    serviceUnit: String(row.service_unit || row.serviceUnit || ""),
    emergencyContact: String(row.emergency_contact || row.emergencyContact || ""),
    notes: String(row.notes || ""),
    profileType: String(row.profile_type || row.profileType || "new_member") as Member["profileType"],
    isPublic: row.is_public === true || row.isPublic === true,
    createdAt: typeof row.created_at === "string" ? row.created_at : typeof row.createdAt === "string" ? row.createdAt : undefined,
    updatedAt: typeof row.updated_at === "string" ? row.updated_at : typeof row.updatedAt === "string" ? row.updatedAt : undefined,
    deletedAt: typeof row.deleted_at === "string" ? row.deleted_at : typeof row.deletedAt === "string" ? row.deletedAt : undefined
  };
}

function rowToFirstTimer(row: Record<string, unknown>): FirstTimer {
  return {
    id: String(row.id),
    fullName: String(row.full_name || row.fullName || ""),
    phone: String(row.phone || ""),
    email: String(row.email || ""),
    preferredContactMethod: String(row.preferred_contact_method || row.preferredContactMethod || "whatsapp") as FirstTimer["preferredContactMethod"],
    prayerRequest: String(row.prayer_request || row.prayerRequest || ""),
    departmentInterest: String(row.department_interest || row.departmentInterest || ""),
    location: String(row.location || ""),
    invitedBy: String(row.invited_by || row.invitedBy || ""),
    eventId: String(row.event_id || row.eventId || ""),
    serviceDate: String(row.service_date || row.serviceDate || ""),
    followUpStatus: String(row.follow_up_status || row.followUpStatus || "new") as FirstTimer["followUpStatus"],
    assignedTo: String(row.assigned_to || row.assignedTo || ""),
    followUpNotes: String(row.follow_up_notes || row.followUpNotes || ""),
    convertedMemberId: String(row.converted_member_id || row.convertedMemberId || ""),
    createdAt: String(row.created_at || row.createdAt || new Date().toISOString()),
    updatedAt: typeof row.updated_at === "string" ? row.updated_at : typeof row.updatedAt === "string" ? row.updatedAt : undefined
  };
}

function rowToFollowUpAction(row: Record<string, unknown>): FollowUpAction {
  return {
    id: String(row.id),
    targetType: String(row.target_type || row.targetType || "first_timer") as FollowUpAction["targetType"],
    targetId: String(row.target_id || row.targetId || ""),
    assignedTo: String(row.assigned_to || row.assignedTo || ""),
    actionType: String(row.action_type || row.actionType || "whatsapp") as FollowUpAction["actionType"],
    message: String(row.message || ""),
    outcome: String(row.outcome || ""),
    nextFollowUpDate: String(row.next_follow_up_date || row.nextFollowUpDate || ""),
    status: String(row.status || "pending") as FollowUpAction["status"],
    createdAt: String(row.created_at || row.createdAt || new Date().toISOString()),
    updatedAt: typeof row.updated_at === "string" ? row.updated_at : typeof row.updatedAt === "string" ? row.updatedAt : undefined
  };
}

/** Normalises whatever the admin form sent into a valid lifecycle status. */
function attendanceSessionStatus(record: Record<string, unknown>): AttendanceSession["status"] {
  const raw = String(record.status || record.qrStatus || record.qr_status || "").toLowerCase();
  if (raw === "published" || raw === "active") return "published";
  if (raw === "closed" || raw === "expired" || raw === "inactive") return "closed";
  if (raw === "draft") return "draft";
  // No status supplied: fall back to the legacy boolean so older callers and
  // the seeded row keep behaving the way they did.
  return booleanValue(record.isActive || record.is_active, false) ? "published" : "draft";
}

/**
 * When a published QR stops working: ATTENDANCE_WINDOW_HOURS after publish, or
 * at the gathering's end time if that comes first. The window covers a service
 * and the fellowship after it without letting a code photographed this morning
 * record someone against this evening's gathering.
 */
export function attendanceExpiry(publishedAt: Date, endsAt?: string | null): string {
  const lifespan = new Date(publishedAt.getTime() + ATTENDANCE_WINDOW_MS);
  if (endsAt) {
    const end = new Date(endsAt);
    if (!Number.isNaN(end.getTime()) && end < lifespan) return end.toISOString();
  }
  return lifespan.toISOString();
}

/**
 * Turns whatever the admin submitted into the four columns that define a
 * gathering's lifecycle. Publishing is the moment the clock starts: it stamps
 * published_at and derives expires_at, so a code cannot outlive its gathering
 * regardless of which screen published it.
 */
export function attendanceSessionLifecycle(record: Record<string, unknown>) {
  const status = attendanceSessionStatus(record);
  const endsAt = String(record.endsAt || record.ends_at || "") || null;
  let publishedAt = String(record.publishedAt || record.published_at || "") || null;
  let expiresAt = String(record.expiresAt || record.expires_at || "") || null;

  if (status === "published") {
    if (!publishedAt) publishedAt = new Date().toISOString();
    // Recompute whenever the end time moved, so shortening a gathering
    // shortens its code too.
    expiresAt = attendanceExpiry(new Date(publishedAt), endsAt);
  }

  return {
    status,
    published_at: publishedAt,
    expires_at: expiresAt,
    // Kept in step for older readers; `status` is authoritative.
    is_active: status === "published"
  };
}

export function rowToAttendanceSession(row: Record<string, unknown>): AttendanceSession {
  const startsAt = String(row.starts_at || row.startsAt || "");
  const expiresAt = String(row.expires_at || row.expiresAt || "");

  // `status` is the source of truth. It replaced `qr_status`, which the admin
  // form wrote for months against a column that did not exist -- so closing a
  // session silently did nothing and a June QR was still accepting check-ins in
  // August. `is_active` is kept in sync for older rows but is not authoritative.
  const rawStatus = String(row.status || (row.is_active === false ? "closed" : "published"));
  const status = (["draft", "published", "closed"].includes(rawStatus) ? rawStatus : "draft") as AttendanceSession["status"];
  const expired = Boolean(expiresAt) && Date.parse(expiresAt) <= Date.now();

  return {
    id: String(row.id),
    title: String(row.title || ""),
    sessionType: String(row.service_type || row.session_type || row.sessionType || "service") as AttendanceSession["sessionType"],
    eventDate: String(row.session_date || row.event_date || row.eventDate || (startsAt ? startsAt.slice(0, 10) : "")),
    startTime: String(row.start_time || row.startTime || (startsAt ? new Date(startsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "")),
    startsAt,
    endsAt: String(row.ends_at || row.endsAt || ""),
    location: String(row.location || ""),
    qrToken: String(row.qr_token || row.qrToken || ""),
    status,
    publishedAt: String(row.published_at || row.publishedAt || "") || undefined,
    expiresAt: expiresAt || undefined,
    isActive: status === "published" && !expired,
    enableOfferingPrompt: row.enable_offering_prompt === true || row.enableOfferingPrompt === true,
    createdBy: String(row.created_by || row.createdBy || ""),
    createdAt: String(row.created_at || row.createdAt || new Date().toISOString()),
    updatedAt: typeof row.updated_at === "string" ? row.updated_at : typeof row.updatedAt === "string" ? row.updatedAt : undefined
  };
}

export function rowToAttendanceRecord(row: Record<string, unknown>): AttendanceRecord {
  return {
    id: String(row.id),
    sessionId: String(row.session_id || row.sessionId || ""),
    personType: String(row.person_type || row.personType || "visitor") as AttendanceRecord["personType"],
    personId: String(row.person_id || row.member_id || row.first_timer_id || row.profile_submission_id || row.personId || ""),
    memberId: String(row.member_id || row.memberId || ""),
    firstTimerId: String(row.first_timer_id || row.firstTimerId || ""),
    profileSubmissionId: String(row.profile_submission_id || row.profileSubmissionId || ""),
    fullNameSnapshot: String(row.full_name || row.full_name_snapshot || row.fullNameSnapshot || ""),
    phoneSnapshot: String(row.phone || row.phone_snapshot || row.phoneSnapshot || ""),
    emailSnapshot: String(row.email || row.email_snapshot || row.emailSnapshot || ""),
    scanTime: String(row.checked_in_at || row.scan_time || row.scanTime || new Date().toISOString()),
    attendanceStatus: String(row.status || row.attendance_status || row.attendanceStatus || "present") as AttendanceRecord["attendanceStatus"],
    source: String(row.check_in_method || row.source || "qr") as AttendanceRecord["source"],
    metadata: (row.metadata as Record<string, unknown>) || {},
    createdAt: String(row.created_at || row.createdAt || new Date().toISOString()),
    updatedAt: typeof row.updated_at === "string" ? row.updated_at : undefined
  };
}

function rowToMemberHealthSnapshot(row: Record<string, unknown>): MemberHealthSnapshot {
  return {
    id: String(row.id),
    memberId: String(row.member_id || row.memberId || ""),
    periodStart: String(row.period_start || row.periodStart || ""),
    periodEnd: String(row.period_end || row.periodEnd || ""),
    attendanceCount: Number(row.attendance_count || row.attendanceCount || 0),
    expectedAttendanceCount: Number(row.expected_attendance_count || row.expectedAttendanceCount || 0),
    missedCount: Number(row.missed_count || row.missedCount || 0),
    healthStatus: String(row.health_status || row.healthStatus || "green") as MemberHealthSnapshot["healthStatus"],
    reason: String(row.reason || ""),
    generatedAt: String(row.generated_at || row.generatedAt || new Date().toISOString())
  };
}

function rowToGrowthGroup(row: Record<string, unknown>): GrowthGroup {
  return {
    id: String(row.id),
    name: String(row.name || ""),
    leaderId: String(row.leader_id || row.leaderId || ""),
    meetingDay: String(row.meeting_day || row.meetingDay || ""),
    meetingTime: String(row.meeting_time || row.meetingTime || ""),
    location: String(row.location || ""),
    description: String(row.description || ""),
    isActive: row.is_active !== false && row.isActive !== false,
    createdAt: String(row.created_at || row.createdAt || new Date().toISOString()),
    updatedAt: typeof row.updated_at === "string" ? row.updated_at : typeof row.updatedAt === "string" ? row.updatedAt : undefined
  };
}

function rowToGrowthGroupAttendance(row: Record<string, unknown>): GrowthGroupAttendance {
  return {
    id: String(row.id),
    growthGroupId: String(row.growth_group_id || row.growthGroupId || ""),
    memberId: String(row.member_id || row.memberId || ""),
    meetingDate: String(row.meeting_date || row.meetingDate || ""),
    attendanceStatus: String(row.attendance_status || row.attendanceStatus || "present") as GrowthGroupAttendance["attendanceStatus"],
    notes: String(row.notes || ""),
    createdAt: String(row.created_at || row.createdAt || new Date().toISOString())
  };
}

function rowToDepartmentReport(row: Record<string, unknown>): DepartmentReport {
  return {
    id: String(row.id),
    departmentId: String(row.department_id || row.departmentId || ""),
    departmentName: String(row.department_name || row.departmentName || ""),
    reportingMonth: String(row.reporting_month || row.reportingMonth || ""),
    submittedBy: String(row.submitted_by || row.submittedBy || ""),
    activitiesCompleted: String(row.activities_completed || row.activitiesCompleted || ""),
    attendanceParticipation: String(row.attendance_participation || row.attendanceParticipation || ""),
    achievements: String(row.achievements || ""),
    challenges: String(row.challenges || ""),
    testimonies: String(row.testimonies || ""),
    needsSupport: String(row.needs_support || row.needsSupport || ""),
    plansNextMonth: String(row.plans_next_month || row.plansNextMonth || ""),
    tasksCompleted: String(row.tasks_completed || row.tasksCompleted || ""),
    pendingTasks: String(row.pending_tasks || row.pendingTasks || ""),
    rawVoiceTranscript: String(row.raw_voice_transcript || row.rawVoiceTranscript || ""),
    aiStructuredSummary: String(row.ai_structured_summary || row.aiStructuredSummary || ""),
    status: String(row.status || "draft") as DepartmentReport["status"],
    submittedAt: String(row.submitted_at || row.submittedAt || ""),
    reviewedAt: String(row.reviewed_at || row.reviewedAt || ""),
    createdAt: String(row.created_at || row.createdAt || new Date().toISOString()),
    updatedAt: typeof row.updated_at === "string" ? row.updated_at : typeof row.updatedAt === "string" ? row.updatedAt : undefined
  };
}

function rowToSecretariatReportCycle(row: Record<string, unknown>): SecretariatReportCycle {
  return {
    id: String(row.id),
    title: String(row.title || ""),
    reportingMonth: String(row.reporting_month || row.reportingMonth || ""),
    dueDate: String(row.due_date || row.dueDate || ""),
    status: String(row.status || "open") as SecretariatReportCycle["status"],
    createdBy: String(row.created_by || row.createdBy || ""),
    createdAt: String(row.created_at || row.createdAt || new Date().toISOString()),
    updatedAt: typeof row.updated_at === "string" ? row.updated_at : typeof row.updatedAt === "string" ? row.updatedAt : undefined
  };
}

function rowToConsolidatedReport(row: Record<string, unknown>): ConsolidatedReport {
  return {
    id: String(row.id),
    reportCycleId: String(row.report_cycle_id || row.reportCycleId || ""),
    title: String(row.title || ""),
    periodStart: String(row.period_start || row.periodStart || ""),
    periodEnd: String(row.period_end || row.periodEnd || ""),
    summary: String(row.summary || ""),
    departmentComparisonJson: (row.department_comparison_json as Record<string, unknown>) || {},
    insights: String(row.insights || ""),
    recommendations: String(row.recommendations || ""),
    generatedBy: String(row.generated_by || row.generatedBy || ""),
    createdAt: String(row.created_at || row.createdAt || new Date().toISOString())
  };
}

function rowToMeetingMinutes(row: Record<string, unknown>): MeetingMinutes {
  return {
    id: String(row.id),
    meetingTitle: String(row.meeting_title || row.meetingTitle || ""),
    meetingType: String(row.meeting_type || row.meetingType || ""),
    meetingDate: String(row.meeting_date || row.meetingDate || ""),
    attendees: String(row.attendees || ""),
    agenda: String(row.agenda || ""),
    discussions: String(row.discussions || ""),
    resolutions: String(row.resolutions || ""),
    actionItems: String(row.action_items || row.actionItems || ""),
    rawTranscript: String(row.raw_transcript || row.rawTranscript || ""),
    aiGeneratedMinutes: String(row.ai_generated_minutes || row.aiGeneratedMinutes || ""),
    status: String(row.status || "draft") as MeetingMinutes["status"],
    createdBy: String(row.created_by || row.createdBy || ""),
    createdAt: String(row.created_at || row.createdAt || new Date().toISOString()),
    updatedAt: typeof row.updated_at === "string" ? row.updated_at : typeof row.updatedAt === "string" ? row.updatedAt : undefined
  };
}

function rowToChurchTask(row: Record<string, unknown>): ChurchTask {
  return {
    id: String(row.id),
    title: String(row.title || ""),
    description: String(row.description || ""),
    sourceType: String(row.source_type || row.sourceType || "manual") as ChurchTask["sourceType"],
    sourceId: String(row.source_id || row.sourceId || ""),
    assignedTo: String(row.assigned_to || row.assignedTo || ""),
    assignedDepartmentId: String(row.assigned_department_id || row.assignedDepartmentId || ""),
    priority: String(row.priority || "normal") as ChurchTask["priority"],
    dueDate: String(row.due_date || row.dueDate || ""),
    status: String(row.status || "pending") as ChurchTask["status"],
    completionNotes: String(row.completion_notes || row.completionNotes || ""),
    createdBy: String(row.created_by || row.createdBy || ""),
    createdAt: String(row.created_at || row.createdAt || new Date().toISOString()),
    updatedAt: typeof row.updated_at === "string" ? row.updated_at : typeof row.updatedAt === "string" ? row.updatedAt : undefined
  };
}

function rowToCustomForm(row: Record<string, unknown>): CustomForm {
  return {
    id: String(row.id),
    title: String(row.title || ""),
    description: String(row.description || ""),
    formType: String(row.form_type || row.formType || "custom") as CustomForm["formType"],
    ownerDepartmentId: String(row.owner_department_id || row.ownerDepartmentId || ""),
    createdBy: String(row.created_by || row.createdBy || ""),
    schemaJson: (row.schema_json as CustomForm["schemaJson"]) || (row.schemaJson as CustomForm["schemaJson"]) || { fields: [] },
    qrToken: String(row.qr_token || row.qrToken || ""),
    status: String(row.status || "draft") as CustomForm["status"],
    visibility: String(row.visibility || "public") as CustomForm["visibility"],
    createdAt: String(row.created_at || row.createdAt || new Date().toISOString()),
    updatedAt: typeof row.updated_at === "string" ? row.updated_at : typeof row.updatedAt === "string" ? row.updatedAt : undefined
  };
}

function rowToCustomFormResponse(row: Record<string, unknown>): CustomFormResponse {
  return {
    id: String(row.id),
    formId: String(row.form_id || row.formId || ""),
    respondentName: String(row.respondent_name || row.respondentName || ""),
    respondentEmail: String(row.respondent_email || row.respondentEmail || ""),
    respondentPhone: String(row.respondent_phone || row.respondentPhone || ""),
    responseJson: (row.response_json as Record<string, unknown>) || (row.responseJson as Record<string, unknown>) || {},
    submittedAt: String(row.submitted_at || row.submittedAt || new Date().toISOString())
  };
}

function rowToPaymentQrSetting(row: Record<string, unknown>): PaymentQrSetting {
  const status = paymentQrStatus(row);
  return {
    id: String(row.id),
    label: String(row.title || row.label || ""),
    paymentMethod: String(row.payment_method || row.paymentMethod || "other") as PaymentQrSetting["paymentMethod"],
    qrImageUrl: String(row.image_url || row.qr_image_url || row.qrImageUrl || ""),
    storagePath: String(row.storage_path || row.storagePath || ""),
    instructions: String(row.instructions || ""),
    isActive: row.is_active === true || row.isActive === true || status === "active",
    displayOnHomepage: row.display_on_homepage === true || row.displayOnHomepage === true,
    status,
    createdAt: String(row.created_at || row.createdAt || new Date().toISOString()),
    updatedAt: typeof row.updated_at === "string" ? row.updated_at : typeof row.updatedAt === "string" ? row.updatedAt : undefined
  };
}

function rowToCommunicationLog(row: Record<string, unknown>): CommunicationLog {
  return {
    id: String(row.id),
    targetType: String(row.target_type || row.targetType || ""),
    targetId: String(row.target_id || row.targetId || ""),
    channel: String(row.channel || "whatsapp_manual") as CommunicationLog["channel"],
    message: String(row.message || ""),
    status: String(row.status || "draft") as CommunicationLog["status"],
    sentBy: String(row.sent_by || row.sentBy || ""),
    sentAt: String(row.sent_at || row.sentAt || ""),
    createdAt: String(row.created_at || row.createdAt || new Date().toISOString())
  };
}

function settingsFromSections(siteSections: SiteSection[]) {
  // Starts from blanks, not a demo profile: a missing settings row must not
  // invent a church name, service times or a location.
  const base = emptySettings();
  const row = siteSections.find((section) => section.key === "settings");
  if (!row?.metadata) return base;
  return { ...base, ...row.metadata } as Database["settings"];
}

async function readLocalDb(): Promise<Database> {
  await ensureLocalDb();
  try {
    const raw = await fs.readFile(dbPath, "utf8");
    const parsed = JSON.parse(raw) as Partial<Database> & { qrCodes?: GivingItem[]; messages?: MessageTemplate[] };
    return normalizeDb(parsed);
  } catch {
    return emptyDatabase("Local database file could not be read.");
  }
}

function normalizeDb(db: Partial<Database> & { qrCodes?: GivingItem[]; messages?: MessageTemplate[] }): Database {

  // No seed fallback: an absent collection is empty, never invented content.
  const rows = <T>(value: T[] | undefined) => (value && value.length ? value : []) as unknown as Record<string, unknown>[];
  return trimDefaultRecords({
    ...emptyDatabase(),
    ...db,
    admins: rows(db.admins).map(rowToAdmin),
    siteSections: rows(db.siteSections).map(rowToSection).sort((a, b) => a.sortOrder - b.sortOrder),
    events: rows(db.events).map(rowToEvent),
    departments: rows(db.departments).map(rowToDepartment),
    // Mirrors the `deleted_at is null` filter applied to the Supabase read path,
    // so the local JSON fallback never surfaces trashed members either.
    members: rows(db.members).map(rowToMember).filter((member) => !member.deletedAt),
    resources: rows(db.resources).map(rowToResource),
    businesses: db.businesses || [],
    givingItems: rows(db.givingItems || db.qrCodes).map(rowToGivingItem),
    announcements: rows(db.announcements).map(rowToAnnouncement),
    bibleReadings: rows(db.bibleReadings).map(rowToBibleReading),
    affirmations: db.affirmations || [],
    visitors: rows(db.visitors).map(rowToVisitor),
    messageTemplates: rows(db.messageTemplates || db.messages).map(rowToMessageTemplate),
    messages: db.messages || [],
    mediaAssets: rows(db.mediaAssets).map(rowToMediaAsset),
    aiChatLogs: rows(db.aiChatLogs).map(rowToAiChatLog),
    aiKnowledgeBase: rows(db.aiKnowledgeBase).map(rowToAiKnowledgeItem),
    settings: db.settings || emptySettings(),
    firstTimers: rows(db.firstTimers).map(rowToFirstTimer),
    followUpActions: rows(db.followUpActions).map(rowToFollowUpAction),
    attendanceSessions: rows(db.attendanceSessions).map(rowToAttendanceSession),
    attendanceRecords: rows(db.attendanceRecords).map(rowToAttendanceRecord),
    memberHealthSnapshots: rows(db.memberHealthSnapshots).map(rowToMemberHealthSnapshot),
    growthGroups: rows(db.growthGroups).map(rowToGrowthGroup),
    growthGroupAttendance: rows(db.growthGroupAttendance).map(rowToGrowthGroupAttendance),
    departmentReports: rows(db.departmentReports).map(rowToDepartmentReport),
    secretariatReportCycles: rows(db.secretariatReportCycles).map(rowToSecretariatReportCycle),
    consolidatedReports: rows(db.consolidatedReports).map(rowToConsolidatedReport),
    meetingMinutes: rows(db.meetingMinutes).map(rowToMeetingMinutes),
    churchTasks: rows(db.churchTasks).map(rowToChurchTask),
    customForms: rows(db.customForms).map(rowToCustomForm),
    customFormResponses: rows(db.customFormResponses).map(rowToCustomFormResponse),
    paymentQrSettings: rows(db.paymentQrSettings).map(rowToPaymentQrSetting),
    communicationLogs: rows(db.communicationLogs).map(rowToCommunicationLog)
  });
}

async function ensureLocalDb() {
  try {
    await fs.mkdir(path.dirname(dbPath), { recursive: true });
    await fs.access(dbPath);
  } catch {
    try {
      await fs.writeFile(dbPath, JSON.stringify(emptyDatabase(), null, 2), "utf8");
    } catch {
      return;
    }
  }
}

function safeData(response: { data: unknown[] | null; error: unknown } | undefined): Record<string, unknown>[] {
  if (!response || response.error || !response.data) return [];
  return response.data.filter((row): row is Record<string, unknown> => Boolean(row) && typeof row === "object" && !Array.isArray(row));
}

export async function readDb(): Promise<Database> {
  const client = supabaseAdmin();
  if (!client) return readLocalDb();

  try {
    const [
      admins,
      sections,
      events,
      departments,
      resources,
      visitors,
      templates,
      biblePlan,
      givingItems,
      mediaAssets,
      aiChatLogs,
      aiKnowledgeBase,
      members,
      firstTimers,
      followUpActions,
      attendanceSessions,
      attendanceRecords,
      memberHealthSnapshots,
      growthGroups,
      growthGroupAttendance,
      departmentReports,
      secretariatReportCycles,
      consolidatedReports,
      meetingMinutes,
      churchTasks,
      customForms,
      customFormResponses,
      paymentQrSettings,
      communicationLogs,
      announcements,
      affirmations,
      businesses,
      messages
    ] = await Promise.all([
      scopedSelect(client, "admin_users", "id,email,display_name,role,is_active,must_change_password,created_at,updated_at").order("created_at", { ascending: false }),
      // site_sections is shared with the S3C app, which writes its own rows
      // (section_key prefixed "s3c:") into this workspace. Excluding them keeps
      // that app's data out of the church's Site Content tab, and stops writeDb
      // from re-stamping rows Mosaic does not own.
      scopedSelect(client, "site_sections").not("section_key", "like", "s3c:%").order("section_key"),
      scopedSelect(client, "events").order("event_date", { ascending: true }),
      scopedSelect(client, "departments").order("name"),
      scopedSelect(client, "resources").order("title"),
      scopedSelect(client, "visitors").order("created_at", { ascending: false }),
      scopedSelect(client, "message_templates").order("created_at", { ascending: false }),
      scopedSelect(client, "bible_plan").order("created_at", { ascending: true }),
      scopedSelect(client, "giving_items").order("title"),
      scopedSelect(client, "media_assets").order("created_at", { ascending: false }),
      scopedSelect(client, "ai_chat_logs").order("created_at", { ascending: false }).limit(200),
      scopedSelect(client, "ai_knowledge_base").order("updated_at", { ascending: false }),
      // Trashed members are excluded everywhere readDb() feeds: the admin panel,
      // duplicate detection, attendance check-in matching and member health.
      scopedSelect(client, "members").is("deleted_at", null).order("full_name"),
      scopedSelect(client, "first_timers").order("created_at", { ascending: false }),
      scopedSelect(client, "follow_up_actions").order("created_at", { ascending: false }),
      scopedSelect(client, "attendance_sessions").order("event_date", { ascending: false }),
      scopedSelect(client, "attendance_records").order("scan_time", { ascending: false }).limit(300),
      scopedSelect(client, "member_health_snapshots").order("generated_at", { ascending: false }).limit(300),
      scopedSelect(client, "growth_groups").order("name"),
      scopedSelect(client, "growth_group_attendance").order("meeting_date", { ascending: false }).limit(300),
      scopedSelect(client, "department_reports").order("created_at", { ascending: false }),
      scopedSelect(client, "secretariat_report_cycles").order("created_at", { ascending: false }),
      scopedSelect(client, "consolidated_reports").order("created_at", { ascending: false }),
      scopedSelect(client, "meeting_minutes").order("meeting_date", { ascending: false }),
      scopedSelect(client, "church_tasks").order("created_at", { ascending: false }),
      scopedSelect(client, "custom_forms").order("created_at", { ascending: false }),
      scopedSelect(client, "custom_form_responses").order("submitted_at", { ascending: false }).limit(300),
      scopedSelect(client, "payment_qr_settings").order("created_at", { ascending: false }),
      scopedSelect(client, "communication_logs").order("created_at", { ascending: false }).limit(300),
      // Real tables as of 20260818_content_collections.sql. These four were
      // hardcoded to [] here, so nothing in the app could ever display them.
      scopedSelect(client, "announcements").order("created_at", { ascending: false }),
      scopedSelect(client, "affirmations").order("week", { ascending: false }),
      scopedSelect(client, "businesses").order("name"),
      scopedSelect(client, "messages").order("created_at", { ascending: false })
    ]);

    // A failed core query used to swap the entire database for demo content.
    // Report the failure instead, so the admin sees a banner and the public
    // pages render empty rather than fiction.
    const failed = [
      ["admin_users", admins], ["site_sections", sections], ["events", events],
      ["departments", departments], ["resources", resources], ["visitors", visitors],
      ["message_templates", templates], ["bible_plan", biblePlan], ["giving_items", givingItems]
    ].filter(([, response]) => (response as { error: unknown }).error).map(([name]) => name as string);

    if (failed.length) {
      return emptyDatabase(`Could not read: ${failed.join(", ")}.`);
    }

    // PostgREST's code for "relation does not exist". A collection whose table
    // has not been created yet is pending a migration, not broken, and must not
    // be reported as a failure -- otherwise deploying code ahead of its
    // migration lights up a permanent error banner.
    const isMissingTable = (response: { error: unknown } | undefined) =>
      Boolean(response?.error && (response.error as { code?: string }).code === "PGRST205");

    // Non-core queries that errored. safeData() below turns each of these into
    // an empty array, so without this list a broken table and an empty table
    // look identical in the UI.
    const allNonCore = ([
      ["mediaAssets", mediaAssets], ["aiChatLogs", aiChatLogs], ["aiKnowledgeBase", aiKnowledgeBase],
      ["members", members], ["firstTimers", firstTimers], ["followUpActions", followUpActions],
      ["attendanceSessions", attendanceSessions], ["attendanceRecords", attendanceRecords],
      ["memberHealthSnapshots", memberHealthSnapshots], ["growthGroups", growthGroups],
      ["growthGroupAttendance", growthGroupAttendance], ["departmentReports", departmentReports],
      ["secretariatReportCycles", secretariatReportCycles], ["consolidatedReports", consolidatedReports],
      ["meetingMinutes", meetingMinutes], ["churchTasks", churchTasks], ["customForms", customForms],
      ["customFormResponses", customFormResponses], ["paymentQrSettings", paymentQrSettings],
      ["communicationLogs", communicationLogs], ["announcements", announcements],
      ["affirmations", affirmations], ["businesses", businesses], ["messages", messages]
    ] as Array<[string, { error: unknown } | undefined]>);

    const missingTables = allNonCore.filter(([, response]) => isMissingTable(response)).map(([name]) => name);
    const failedCollections = allNonCore
      .filter(([, response]) => response?.error && !isMissingTable(response))
      .map(([name]) => name);

    const allSiteSections = safeData(sections).map((row) => rowToSection(row)).sort((a, b) => a.sortOrder - b.sortOrder);
    const siteSections = allSiteSections.filter((section) => section.key !== "settings");
    return {
      ...emptyDatabase(),
      connected: true,
      dataError: undefined,
      failedCollections: failedCollections.length ? failedCollections : undefined,
      missingTables: missingTables.length ? missingTables : undefined,
      admins: safeData(admins).map((row) => rowToAdmin(row)),
      siteSections,
      events: safeData(events).map((row) => rowToEvent(row)),
      departments: safeData(departments).map((row) => rowToDepartment(row)),
      resources: safeData(resources).map((row) => rowToResource(row)),
      businesses: safeData(businesses).map((row) => rowToBusiness(row)),
      givingItems: safeData(givingItems).map((row) => rowToGivingItem(row)),
      announcements: safeData(announcements).map((row) => rowToAnnouncement(row)),
      affirmations: safeData(affirmations).map((row) => rowToAffirmation(row)),
      bibleReadings: safeData(biblePlan).map((row) => rowToBibleReading(row)),
      visitors: safeData(visitors).map((row) => rowToVisitor(row)),
      messageTemplates: safeData(templates).map((row) => rowToMessageTemplate(row)),
      messages: safeData(messages).map((row) => rowToMessageLog(row)),
      mediaAssets: safeData(mediaAssets).map((row) => rowToMediaAsset(row)),
      aiChatLogs: safeData(aiChatLogs).map((row) => rowToAiChatLog(row)),
      aiKnowledgeBase: safeData(aiKnowledgeBase).map((row) => rowToAiKnowledgeItem(row)),
      settings: settingsFromSections(allSiteSections),
      members: safeData(members).map((row) => rowToMember(row)),
      firstTimers: safeData(firstTimers).map((row) => rowToFirstTimer(row)),
      followUpActions: safeData(followUpActions).map((row) => rowToFollowUpAction(row)),
      attendanceSessions: safeData(attendanceSessions).map((row) => rowToAttendanceSession(row)),
      attendanceRecords: safeData(attendanceRecords).map((row) => rowToAttendanceRecord(row)),
      memberHealthSnapshots: safeData(memberHealthSnapshots).map((row) => rowToMemberHealthSnapshot(row)),
      growthGroups: safeData(growthGroups).map((row) => rowToGrowthGroup(row)),
      growthGroupAttendance: safeData(growthGroupAttendance).map((row) => rowToGrowthGroupAttendance(row)),
      departmentReports: safeData(departmentReports).map((row) => rowToDepartmentReport(row)),
      secretariatReportCycles: safeData(secretariatReportCycles).map((row) => rowToSecretariatReportCycle(row)),
      consolidatedReports: safeData(consolidatedReports).map((row) => rowToConsolidatedReport(row)),
      meetingMinutes: safeData(meetingMinutes).map((row) => rowToMeetingMinutes(row)),
      churchTasks: safeData(churchTasks).map((row) => rowToChurchTask(row)),
      customForms: safeData(customForms).map((row) => rowToCustomForm(row)),
      customFormResponses: safeData(customFormResponses).map((row) => rowToCustomFormResponse(row)),
      paymentQrSettings: safeData(paymentQrSettings).map((row) => rowToPaymentQrSetting(row)),
      communicationLogs: safeData(communicationLogs).map((row) => rowToCommunicationLog(row))
    };
  } catch {
    return emptyDatabase("Unable to reach Supabase.");
  }
}

function emptyDashboardCounts(note: string): DashboardCounts {
  return {
    events: null,
    departments: null,
    newVisitors: null,
    unreadAi: null,
    admins: null,
    members: null,
    activeMembers: null,
    firstTimersThisMonth: null,
    pendingFollowUps: null,
    attendanceThisWeek: null,
    healthGreen: null,
    healthYellow: null,
    healthRed: null,
    submittedDepartmentReports: null,
    missingDepartmentReports: null,
    openTasks: null,
    overdueTasks: null,
    activeForms: null,
    attendanceSessions: null,
    connected: false,
    note
  };
}

async function exactCount(query: PromiseLike<{ count: number | null; error: unknown }>) {
  const result = await query;
  if (result.error) return null;
  return result.count ?? 0;
}

export async function readAdminDashboardCounts(): Promise<DashboardCounts> {
  const client = supabaseAdmin();
  if (!client) return emptyDashboardCounts("Not connected");

  try {
    const monthStart = new Date();
    monthStart.setDate(1);
    const weekStart = new Date();
    weekStart.setDate(weekStart.getDate() - 7);
    const [events, departments, newVisitors, unreadAi, admins, members, activeMembers, firstTimersThisMonth, pendingFollowUps, attendanceThisWeek, healthGreen, healthYellow, healthRed, submittedDepartmentReports, openTasks, overdueTasks, activeForms, attendanceSessions] = await Promise.all([
      exactCount(scopedCount(client, "events").eq("is_public", true)),
      exactCount(scopedCount(client, "departments").eq("is_active", true).eq("is_public", true)),
      exactCount(scopedCount(client, "visitors").eq("status", "new")),
      exactCount(
        scopedCount(client, "ai_chat_logs")
          .eq("needs_admin_review", true)
          .in("status", ["unread", "needs_review", "routed_to_admin", "routed"])
      ),
      exactCount(scopedCount(client, "admin_users").eq("is_active", true)),
      exactCount(scopedCount(client, "members").is("deleted_at", null)),
      exactCount(scopedCount(client, "members").is("deleted_at", null).eq("membership_status", "active")),
      exactCount(scopedCount(client, "first_timers").gte("created_at", monthStart.toISOString())),
      exactCount(scopedCount(client, "follow_up_actions").eq("status", "pending")),
      exactCount(scopedCount(client, "attendance_records").gte("created_at", weekStart.toISOString())),
      exactCount(scopedCount(client, "member_health_snapshots").eq("health_status", "green")),
      exactCount(scopedCount(client, "member_health_snapshots").eq("health_status", "yellow")),
      exactCount(scopedCount(client, "member_health_snapshots").eq("health_status", "red")),
      exactCount(scopedCount(client, "department_reports").eq("status", "submitted")),
      exactCount(scopedCount(client, "church_tasks").in("status", ["pending", "in_progress"])),
      exactCount(scopedCount(client, "church_tasks").eq("status", "overdue")),
      exactCount(scopedCount(client, "custom_forms").eq("status", "active")),
      exactCount(scopedCount(client, "attendance_sessions").eq("is_active", true))
    ]);

    const missingDepartmentReports = departments !== null && submittedDepartmentReports !== null ? Math.max(departments - submittedDepartmentReports, 0) : null;
    const counts = { events, departments, newVisitors, unreadAi, admins, members, activeMembers, firstTimersThisMonth, pendingFollowUps, attendanceThisWeek, healthGreen, healthYellow, healthRed, submittedDepartmentReports, missingDepartmentReports, openTasks, overdueTasks, activeForms, attendanceSessions };
    const connected = Object.values(counts).some((value) => value !== null);
    return {
      ...counts,
      connected,
      note: connected ? "" : "Unable to load live count"
    };
  } catch {
    return emptyDashboardCounts("Unable to load live count");
  }
}

async function writeLocalDb(db: Database) {
  await fs.writeFile(dbPath, JSON.stringify(db, null, 2), "utf8");
}

async function upsertTable(table: string, rows: Array<Record<string, unknown>>, onConflict = "id") {
  const client = supabaseAdmin();
  if (!client || rows.length === 0) return;
  const result = await client.from(table).upsert(rows.map((row) => tenantRowForTable(table, row)), { onConflict });
  if (result.error) throw result.error;
}

export async function writeDb(db: Database) {
  const client = supabaseAdmin();
  if (!client) {
    await writeLocalDb(db);
    return;
  }

  const settingsSection = {
    section_key: "settings",
    title: "Settings",
    subtitle: "",
    body: "Core church settings",
    metadata: db.settings,
    is_public: true,
    organization_id: MOSAIC_ORGANIZATION_ID,
    workspace_id: MOSAIC_WORKSPACE_ID,
    updated_at: new Date().toISOString()
  };

  await Promise.all([
    upsertTable(
      "site_sections",
      [
        ...db.siteSections.filter((section) => section.key !== "settings").map((section) => {
          const mergedMetadata = { ...(section.metadata || {}), subtitle: section.subtitle, sortOrder: section.sortOrder };
          return withUuidId(section.id, {
            section_key: section.key,
            title: section.title,
            subtitle: section.subtitle,
            body: section.body,
            metadata: mergedMetadata,
            sort_order: section.sortOrder,
            is_public: section.status === "published",
            updated_at: new Date().toISOString()
          });
        }),
        settingsSection
      ],
      "section_key"
    ),
    upsertTable("events", db.events.map((event) => withUuidId(event.id, {
      title: event.title,
      description: event.description,
      event_date: event.date || new Date().toISOString().slice(0, 10),
      event_time: event.time,
      location: event.location,
      category: event.category,
      recurrence: event.recurrence || "none",
      image_url: event.imageUrl || "",
      is_public: event.status === "published",
      updated_at: new Date().toISOString()
    }))),
    upsertTable(
      "departments",
      db.departments.map((department) => withUuidId(department.id, {
        name: department.name,
        leader: department.leader,
        description: department.purpose,
        meeting_schedule: department.meetingSchedule,
        image_url: department.imageUrl || "",
        is_public: department.status === "published",
        updated_at: new Date().toISOString()
      }))
    ),
    upsertTable(
      "resources",
      db.resources.map((resource) => withUuidId(resource.id, {
        title: resource.title,
        resource_type: resource.type,
        access_level: resource.accessType,
        description: resource.description,
        url: resource.url || "",
        file_url: resource.fileUrl || resource.url || "",
        image_url: resource.imageUrl || "",
        is_public: resource.status === "published",
        updated_at: new Date().toISOString()
      }))
    ),
    upsertTable(
      "visitors",
      db.visitors.map((visitor) => withUuidId(visitor.id, {
        name: visitor.name,
        email: visitor.email,
        phone: visitor.phone || "",
        inquiry_type: visitor.inquiryType || "visit",
        message: visitor.message,
        source: visitor.source || "website",
        follow_up_notes: visitor.followUpNotes || "",
        admin_response: visitor.adminResponse || "",
        created_at: visitor.createdAt,
        updated_at: new Date().toISOString(),
        status: visitor.status
      }))
    ),
    upsertTable(
      "message_templates",
      db.messageTemplates.map((template) => withUuidId(template.id, {
        channel: template.channel,
        category: "general",
        title: template.title,
        body: template.body,
        created_at: template.createdAt,
        updated_at: new Date().toISOString()
      }))
    ),
    upsertTable(
      "bible_plan",
      db.bibleReadings.map((reading) => withUuidId(reading.id, {
        title: reading.title || `Day ${reading.day}`,
        reading: reading.readings || "Reading pending",
        theme: reading.monthlyTheme || reading.reflection,
        affirmation: reading.weeklyAffirmation,
        prayer_focus: reading.prayerFocus,
        action_step: reading.actionStep,
        is_public: reading.status === "published",
        updated_at: new Date().toISOString()
      }))
    ),
    upsertTable(
      "giving_items",
      db.givingItems.map((item) => withUuidId(item.id, {
        title: item.label,
        description: item.purpose,
        instruction: item.instructions,
        qr_url: item.qrUrl || item.imageHint,
        is_public: item.status === "published",
        updated_at: new Date().toISOString()
      }))
    ),
    upsertTable(
      "ai_knowledge_base",
      db.aiKnowledgeBase.map((item) => withUuidId(item.id, {
        question: item.question,
        answer: item.answer,
        category: item.category || item.keywords || "general",
        is_active: item.status === "published" && item.active !== false && String(item.active) !== "false",
        created_at: item.createdAt,
        updated_at: new Date().toISOString()
      }))
    ),
    upsertTable(
      "ai_chat_logs",
      db.aiChatLogs.map((item) => withUuidId(item.id, {
        visitor_name: item.visitorName || "",
        visitor_contact: item.visitorContact || "",
        user_message: item.userMessage,
        bot_response: item.botResponse,
        status: item.status || (item.routed ? "unread" : "answered"),
        needs_admin_review: item.status === "unread" || item.status === "read" || (item.routed && !item.answered),
        admin_notes: item.adminNotes || "",
        created_at: item.createdAt
      }))
    ),
    upsertTable(
      "media_assets",
      db.mediaAssets.map((item) => withUuidId(item.id, {
        title: item.name,
        file_url: item.url,
        file_type: item.contentType,
        uploaded_by: item.uploadedBy || null,
        created_at: item.createdAt
      }))
    )
  ]);
}

export async function updateDb(mutator: (db: Database) => void | Promise<void>) {
  const db = await readDb();
  await mutator(db);
  await writeDb(db);
  return db;
}

const tableByCollection: Record<string, string> = {
  siteSections: "site_sections",
  events: "events",
  departments: "departments",
  resources: "resources",
  visitors: "visitors",
  messageTemplates: "message_templates",
  bibleReadings: "bible_plan",
  givingItems: "giving_items",
  mediaAssets: "media_assets",
  aiChatLogs: "ai_chat_logs",
  aiKnowledgeBase: "ai_knowledge_base",
  members: "members",
  firstTimers: "first_timers",
  followUpActions: "follow_up_actions",
  attendanceSessions: "attendance_sessions",
  attendanceRecords: "attendance_records",
  memberHealthSnapshots: "member_health_snapshots",
  growthGroups: "growth_groups",
  growthGroupAttendance: "growth_group_attendance",
  departmentReports: "department_reports",
  secretariatReportCycles: "secretariat_report_cycles",
  consolidatedReports: "consolidated_reports",
  meetingMinutes: "meeting_minutes",
  churchTasks: "church_tasks",
  customForms: "custom_forms",
  customFormResponses: "custom_form_responses",
  paymentQrSettings: "payment_qr_settings",
  communicationLogs: "communication_logs",
  announcements: "announcements",
  affirmations: "affirmations",
  businesses: "businesses",
  messages: "messages"
};

function truthyPublished(status: unknown) {
  return status === "published" || status === true || status === "true";
}

function booleanValue(value: unknown, fallback = true) {
  if (value === "true") return true;
  if (value === "false") return false;
  return typeof value === "boolean" ? value : fallback;
}

/**
 * The first of these keys the caller actually supplied.
 *
 * Call sites used `record.isActive || record.is_active`, and `false || undefined`
 * is `undefined` -- which then took booleanValue's `true` fallback. Saving a
 * payment QR with isActive:false published it to congregants instead, against
 * the module's own default.
 */
function firstDefined(record: Record<string, unknown>, ...keys: string[]) {
  for (const key of keys) if (record[key] !== undefined) return record[key];
  return undefined;
}

function cleanRow(row: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(row).filter(([, value]) => value !== undefined));
}

function parseJsonObject(value: string) {
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {};
  } catch {
    return {};
  }
}

/**
 * Like parseJsonObject, but refuses malformed input instead of returning {}.
 *
 * The silent version meant one typo in a form's field definition saved as
 * "Saved successfully." with no fields at all, and the public form rendered
 * blank -- with nothing anywhere saying why.
 */
function parseJsonObjectStrict(value: unknown, label: string): Record<string, unknown> {
  if (value === undefined || value === null || value === "") return {};
  if (typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
  if (typeof value !== "string") throw new Error(`${label} must be a JSON object.`);
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch (error) {
    throw new Error(`${label} is not valid JSON: ${(error as Error).message}. Nothing was saved.`);
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error(`${label} must be a JSON object, for example {"fields": []}.`);
  }
  return parsed as Record<string, unknown>;
}

function directRecordRow(collection: string, record: Record<string, unknown>, id?: string) {
  const now = new Date().toISOString();

  if (collection === "siteSections") {
    return cleanRow({
      id: isUuid(id || record.id) ? id || record.id : undefined,
      section_key: record.key || record.sectionKey,
      title: record.title,
      subtitle: record.subtitle,
      body: record.body,
      metadata: record.metadata,
      sort_order: record.sortOrder !== undefined ? Number(record.sortOrder) : undefined,
      is_public: record.status !== undefined ? truthyPublished(record.status) : undefined,
      updated_at: now
    });
  }

  if (collection === "events") {
    return cleanRow({
      id: isUuid(id || record.id) ? id || record.id : undefined,
      title: record.title,
      description: record.description,
      event_date: record.date || record.eventDate,
      event_time: record.time || record.eventTime,
      location: record.location,
      category: record.category,
      event_type: record.eventType || record.event_type || record.category,
      starts_at: record.startsAt || record.starts_at || null,
      ends_at: record.endsAt || record.ends_at || null,
      is_recurring: record.recurrence !== undefined ? record.recurrence !== "none" : undefined,
      recurrence: record.recurrence || "none",
      recurrence_rule: record.recurrenceRule || record.recurrence_rule || "",
      visibility: record.visibility || "public",
      display_on_homepage: booleanValue(record.displayOnHomepage || record.display_on_homepage, false),
      status: record.status || "draft",
      image_url: record.imageUrl || record.image_url,
      is_public: record.status !== undefined ? truthyPublished(record.status) : undefined,
      updated_at: now
    });
  }

  if (collection === "departments") {
    return cleanRow({
      id: isUuid(id || record.id) ? id || record.id : undefined,
      name: record.name,
      leader: record.leader,
      description: record.purpose || record.description,
      meeting_schedule: record.meetingSchedule || record.meeting_schedule,
      image_url: record.imageUrl || record.image_url,
      is_public: record.status !== undefined ? truthyPublished(record.status) : undefined,
      updated_at: now
    });
  }

  if (collection === "resources") {
    return cleanRow({
      id: isUuid(id || record.id) ? id || record.id : undefined,
      title: record.title,
      description: record.description,
      resource_type: record.type || record.resourceType || "document",
      url: record.url,
      file_url: record.fileUrl || record.file_url || record.url,
      image_url: record.imageUrl || record.image_url,
      access_level: record.accessType || record.accessLevel || "public",
      is_public: record.status !== undefined ? truthyPublished(record.status) : undefined,
      updated_at: now
    });
  }

  if (collection === "visitors") {
    return cleanRow({
      id: isUuid(id || record.id) ? id || record.id : undefined,
      name: record.name,
      email: record.email,
      phone: record.phone,
      inquiry_type: record.inquiryType || record.inquiry_type,
      message: record.message,
      source: record.source,
      status: record.status,
      follow_up_notes: record.followUpNotes || record.follow_up_notes,
      admin_response: record.adminResponse || record.admin_response,
      updated_at: now
    });
  }

  if (collection === "messageTemplates") {
    return cleanRow({
      id: isUuid(id || record.id) ? id || record.id : undefined,
      title: record.title,
      channel: record.channel || "whatsapp",
      category: record.category || "general",
      body: record.body,
      status: record.status,
      created_at: record.createdAt || record.created_at || now,
      updated_at: now
    });
  }

  if (collection === "bibleReadings") {
    return cleanRow({
      id: isUuid(id || record.id) ? id || record.id : undefined,
      title: record.title,
      reading: record.readings || record.reading || "Reading pending",
      theme: record.monthlyTheme || record.theme,
      affirmation: record.weeklyAffirmation || record.affirmation,
      prayer_focus: record.prayerFocus || record.prayer_focus,
      action_step: record.actionStep || record.action_step,
      is_public: record.status !== undefined ? truthyPublished(record.status) : undefined,
      updated_at: now
    });
  }

  if (collection === "givingItems") {
    return cleanRow({
      id: isUuid(id || record.id) ? id || record.id : undefined,
      title: record.label || record.title,
      description: record.purpose || record.description,
      instruction: record.instructions || record.instruction,
      qr_url: record.qrUrl || record.imageHint || record.qr_url,
      is_public: record.status !== undefined ? truthyPublished(record.status) : undefined,
      updated_at: now
    });
  }

  if (collection === "mediaAssets") {
    return cleanRow({
      id: isUuid(id || record.id) ? id || record.id : undefined,
      title: record.name || record.title,
      file_url: record.url || record.fileUrl || record.file_url,
      file_type: record.contentType || record.file_type,
      uploaded_by: record.uploadedBy || record.uploaded_by || null,
      created_at: record.createdAt || record.created_at || now
    });
  }

  if (collection === "aiKnowledgeBase") {
    const active = booleanValue(record.active, true);
    return cleanRow({
      id: isUuid(id || record.id) ? id || record.id : undefined,
      question: record.question,
      answer: record.answer || record.approvedAnswer || record.approved_answer || "",
      category: record.category || "general",
      keywords: record.keywords || "",
      is_active: active && record.status !== "hidden",
      visibility: record.visibility || "public",
      status: record.status || (active ? "published" : "hidden"),
      created_at: record.createdAt || record.created_at || now,
      updated_at: now
    });
  }

  if (collection === "aiChatLogs") {
    const status = String(record.status || "unread");
    const routed = status === "unread" || status === "read" || status === "routed";
    return cleanRow({
      id: isUuid(id || record.id) ? id || record.id : undefined,
      visitor_name: record.visitorName || record.visitor_name || "",
      visitor_contact: record.visitorContact || record.visitor_contact || "",
      user_message: record.userMessage || record.user_message,
      bot_response: record.botResponse || record.bot_response,
      status,
      needs_admin_review: routed,
      admin_notes: record.adminNotes || record.admin_notes || "",
      admin_response: record.adminResponse || record.admin_response || "",
      created_at: record.createdAt || record.created_at || now,
      updated_at: now
    });
  }

  if (collection === "members") {
    return cleanRow({
      id: isUuid(id || record.id) ? id || record.id : undefined,
      full_name: record.fullName || record.full_name,
      phone: record.phone,
      email: record.email,
      gender: record.gender,
      address: record.address,
      location: record.location,
      department_id: record.departmentId || record.department_id || null,
      growth_group_id: record.growthGroupId || record.growth_group_id || null,
      date_joined: record.dateJoined || record.date_joined || null,
      membership_status: record.membershipStatus || record.membership_status || "active",
      baptism_status: record.baptismStatus || record.baptism_status || "",
      leadership_role: record.leadershipRole || record.leadership_role || "",
      service_unit: record.serviceUnit || record.service_unit || "",
      emergency_contact: record.emergencyContact || record.emergency_contact || "",
      notes: record.notes || "",
      profile_type: record.profileType || record.profile_type || "",
      possible_duplicate: record.possibleDuplicate || record.possible_duplicate || false,
      is_public: booleanValue(record.isPublic || record.is_public, false),
      updated_at: now
    });
  }

  if (collection === "firstTimers") {
    return cleanRow({
      id: isUuid(id || record.id) ? id || record.id : undefined,
      full_name: record.fullName || record.full_name,
      phone: record.phone,
      email: record.email,
      preferred_contact_method: record.preferredContactMethod || record.preferred_contact_method || "whatsapp",
      prayer_request: record.prayerRequest || record.prayer_request || "",
      department_interest: record.departmentInterest || record.department_interest || "",
      location: record.location,
      invited_by: record.invitedBy || record.invited_by || "",
      event_id: record.eventId || record.event_id || null,
      service_date: record.serviceDate || record.service_date || null,
      follow_up_status: record.followUpStatus || record.follow_up_status || "new",
      assigned_to: record.assignedTo || record.assigned_to || null,
      follow_up_notes: record.followUpNotes || record.follow_up_notes || "",
      converted_member_id: record.convertedMemberId || record.converted_member_id || null,
      created_at: record.createdAt || record.created_at || now,
      updated_at: now
    });
  }

  if (collection === "followUpActions") {
    return cleanRow({
      id: isUuid(id || record.id) ? id || record.id : undefined,
      target_type: record.targetType || record.target_type || "first_timer",
      target_id: record.targetId || record.target_id,
      assigned_to: record.assignedTo || record.assigned_to || null,
      action_type: record.actionType || record.action_type || "whatsapp",
      message: record.message,
      outcome: record.outcome || "",
      next_follow_up_date: record.nextFollowUpDate || record.next_follow_up_date || null,
      status: record.status || "pending",
      created_at: record.createdAt || record.created_at || now,
      updated_at: now
    });
  }

  if (collection === "attendanceSessions") {
    return cleanRow({
      id: isUuid(id || record.id) ? id || record.id : undefined,
      title: record.title,
      service_type: record.sessionType || record.serviceType || record.service_type || record.session_type || "service",
      session_type: record.sessionType || record.session_type || "service",
      session_date: record.eventDate || record.sessionDate || record.session_date || record.event_date,
      event_date: record.eventDate || record.event_date || record.sessionDate,
      start_time: record.startTime || record.start_time || "",
      starts_at: record.startsAt || record.starts_at || null,
      ends_at: record.endsAt || record.ends_at || null,
      location: record.location || "",
      // Only mint a token when creating. Defaulting on every write meant any
      // edit that did not resend qrToken silently issued a NEW token and
      // invalidated every QR already printed or displayed.
      qr_token: record.qrToken || record.qr_token || (id ? undefined : randomUUID()),
      // qr_status and display_on_homepage are deliberately NOT written: neither
      // column exists, so mutateTableWithOptionalRetry was dropping them on
      // every save. `status` carries the lifecycle now, and the homepage shows
      // whichever session is currently published rather than a per-row flag.
      ...attendanceSessionLifecycle(record),
      enable_offering_prompt: booleanValue(record.enableOfferingPrompt || record.enable_offering_prompt, false),
      created_by: record.createdBy || record.created_by || null,
      created_at: record.createdAt || record.created_at || now,
      updated_at: now
    });
  }

  if (collection === "attendanceRecords") {
    return cleanRow({
      id: isUuid(id || record.id) ? id || record.id : undefined,
      session_id: record.sessionId || record.session_id,
      person_type: record.personType || record.person_type || "visitor",
      person_id: record.personId || record.person_id || null,
      member_id: record.memberId || record.member_id || null,
      first_timer_id: record.firstTimerId || record.first_timer_id || null,
      profile_submission_id: record.profileSubmissionId || record.profile_submission_id || null,
      full_name: record.fullNameSnapshot || record.full_name || record.full_name_snapshot || "",
      full_name_snapshot: record.fullNameSnapshot || record.full_name_snapshot || "",
      phone: record.phoneSnapshot || record.phone || record.phone_snapshot || "",
      phone_snapshot: record.phoneSnapshot || record.phone_snapshot || "",
      email: record.emailSnapshot || record.email || record.email_snapshot || "",
      email_snapshot: record.emailSnapshot || record.email_snapshot || "",
      checked_in_at: record.scanTime || record.checked_in_at || record.scan_time || now,
      scan_time: record.scanTime || record.scan_time || now,
      status: record.attendanceStatus || record.status || record.attendance_status || "present",
      attendance_status: record.attendanceStatus || record.attendance_status || "present",
      check_in_method: record.source || record.check_in_method || "manual",
      source: record.source || "manual",
      metadata: record.metadata || {},
      created_at: record.createdAt || record.created_at || now,
      updated_at: now
    });
  }

  if (collection === "memberHealthSnapshots") {
    return cleanRow({
      id: isUuid(id || record.id) ? id || record.id : undefined,
      member_id: record.memberId || record.member_id,
      period_start: record.periodStart || record.period_start || null,
      period_end: record.periodEnd || record.period_end || null,
      attendance_count: Number(record.attendanceCount || record.attendance_count || 0),
      expected_attendance_count: Number(record.expectedAttendanceCount || record.expected_attendance_count || 0),
      missed_count: Number(record.missedCount || record.missed_count || 0),
      health_status: record.healthStatus || record.health_status || "green",
      reason: record.reason || "",
      generated_at: record.generatedAt || record.generated_at || now
    });
  }

  if (collection === "growthGroups") {
    return cleanRow({
      id: isUuid(id || record.id) ? id || record.id : undefined,
      name: record.name,
      leader_id: record.leaderId || record.leader_id || null,
      meeting_day: record.meetingDay || record.meeting_day || "",
      meeting_time: record.meetingTime || record.meeting_time || "",
      location: record.location || "",
      description: record.description || "",
      is_active: booleanValue(firstDefined(record, "isActive", "is_active"), true),
      created_at: record.createdAt || record.created_at || now,
      updated_at: now
    });
  }

  if (collection === "growthGroupAttendance") {
    return cleanRow({
      id: isUuid(id || record.id) ? id || record.id : undefined,
      growth_group_id: record.growthGroupId || record.growth_group_id,
      member_id: record.memberId || record.member_id,
      meeting_date: record.meetingDate || record.meeting_date,
      attendance_status: record.attendanceStatus || record.attendance_status || "present",
      notes: record.notes || "",
      created_at: record.createdAt || record.created_at || now
    });
  }

  if (collection === "departmentReports") {
    return cleanRow({
      id: isUuid(id || record.id) ? id || record.id : undefined,
      department_id: record.departmentId || record.department_id || null,
      department_name: record.departmentName || record.department_name || "",
      reporting_month: record.reportingMonth || record.reporting_month,
      submitted_by: record.submittedBy || record.submitted_by || null,
      activities_completed: record.activitiesCompleted || record.activities_completed || "",
      attendance_participation: record.attendanceParticipation || record.attendance_participation || "",
      achievements: record.achievements || "",
      challenges: record.challenges || "",
      testimonies: record.testimonies || "",
      needs_support: record.needsSupport || record.needs_support || "",
      plans_next_month: record.plansNextMonth || record.plans_next_month || "",
      tasks_completed: record.tasksCompleted || record.tasks_completed || "",
      pending_tasks: record.pendingTasks || record.pending_tasks || "",
      raw_voice_transcript: record.rawVoiceTranscript || record.raw_voice_transcript || "",
      ai_structured_summary: record.aiStructuredSummary || record.ai_structured_summary || "",
      status: record.status || "draft",
      submitted_at: record.submittedAt || record.submitted_at || null,
      reviewed_at: record.reviewedAt || record.reviewed_at || null,
      created_at: record.createdAt || record.created_at || now,
      updated_at: now
    });
  }

  if (collection === "secretariatReportCycles") {
    return cleanRow({
      id: isUuid(id || record.id) ? id || record.id : undefined,
      title: record.title,
      reporting_month: record.reportingMonth || record.reporting_month,
      due_date: record.dueDate || record.due_date || null,
      status: record.status || "open",
      created_by: record.createdBy || record.created_by || null,
      created_at: record.createdAt || record.created_at || now,
      updated_at: now
    });
  }

  if (collection === "consolidatedReports") {
    return cleanRow({
      id: isUuid(id || record.id) ? id || record.id : undefined,
      report_cycle_id: record.reportCycleId || record.report_cycle_id || null,
      title: record.title,
      period_start: record.periodStart || record.period_start || null,
      period_end: record.periodEnd || record.period_end || null,
      summary: record.summary || "",
      department_comparison_json: record.departmentComparisonJson || record.department_comparison_json || {},
      insights: record.insights || "",
      recommendations: record.recommendations || "",
      generated_by: record.generatedBy || record.generated_by || null,
      created_at: record.createdAt || record.created_at || now
    });
  }

  if (collection === "meetingMinutes") {
    return cleanRow({
      id: isUuid(id || record.id) ? id || record.id : undefined,
      meeting_title: record.meetingTitle || record.meeting_title,
      meeting_type: record.meetingType || record.meeting_type || "",
      meeting_date: record.meetingDate || record.meeting_date,
      attendees: record.attendees || "",
      agenda: record.agenda || "",
      discussions: record.discussions || "",
      resolutions: record.resolutions || "",
      action_items: record.actionItems || record.action_items || "",
      raw_transcript: record.rawTranscript || record.raw_transcript || "",
      ai_generated_minutes: record.aiGeneratedMinutes || record.ai_generated_minutes || "",
      status: record.status || "draft",
      created_by: record.createdBy || record.created_by || null,
      created_at: record.createdAt || record.created_at || now,
      updated_at: now
    });
  }

  if (collection === "churchTasks") {
    return cleanRow({
      id: isUuid(id || record.id) ? id || record.id : undefined,
      title: record.title,
      description: record.description || "",
      source_type: record.sourceType || record.source_type || "manual",
      source_id: record.sourceId || record.source_id || null,
      assigned_to: record.assignedTo || record.assigned_to || null,
      assigned_department_id: record.assignedDepartmentId || record.assigned_department_id || null,
      priority: record.priority || "normal",
      due_date: record.dueDate || record.due_date || null,
      status: record.status || "pending",
      completion_notes: record.completionNotes || record.completion_notes || "",
      created_by: record.createdBy || record.created_by || null,
      created_at: record.createdAt || record.created_at || now,
      updated_at: now
    });
  }

  if (collection === "customForms") {
    return cleanRow({
      id: isUuid(id || record.id) ? id || record.id : undefined,
      title: record.title,
      description: record.description || "",
      form_type: record.formType || record.form_type || "custom",
      owner_department_id: record.ownerDepartmentId || record.owner_department_id || null,
      created_by: record.createdBy || record.created_by || null,
      // Strict: a typo here used to save as an empty form with a success message.
      schema_json: record.schemaJson !== undefined || record.schema_json !== undefined
        ? parseJsonObjectStrict(record.schemaJson ?? record.schema_json, "Form fields (schema JSON)")
        : { fields: [] },
      // Only mint a token when creating. Defaulting on every write meant any
      // edit that did not resend qrToken silently issued a NEW token and
      // invalidated every QR already printed or displayed.
      qr_token: record.qrToken || record.qr_token || (id ? undefined : randomUUID()),
      status: record.status || "draft",
      visibility: record.visibility || "public",
      created_at: record.createdAt || record.created_at || now,
      updated_at: now
    });
  }

  if (collection === "customFormResponses") {
    return cleanRow({
      id: isUuid(id || record.id) ? id || record.id : undefined,
      form_id: record.formId || record.form_id,
      respondent_name: record.respondentName || record.respondent_name || "",
      respondent_email: record.respondentEmail || record.respondent_email || "",
      respondent_phone: record.respondentPhone || record.respondent_phone || "",
      response_json: typeof record.responseJson === "string" ? parseJsonObject(record.responseJson) : record.responseJson || record.response_json || {},
      submitted_at: record.submittedAt || record.submitted_at || now
    });
  }

  if (collection === "paymentQrSettings") {
    return cleanRow({
      id: isUuid(id || record.id) ? id || record.id : undefined,
      label: record.label,
      payment_method: record.paymentMethod || record.payment_method || "other",
      qr_image_url: record.qrImageUrl || record.qr_image_url || "",
      title: record.label || record.title,
      image_url: record.qrImageUrl || record.image_url || record.qr_image_url || "",
      storage_path: record.storagePath || record.storage_path || "",
      display_on_homepage: booleanValue(record.displayOnHomepage || record.display_on_homepage, false),
      status: record.status || (booleanValue(firstDefined(record, "isActive", "is_active"), true) ? "active" : "inactive"),
      instructions: record.instructions || "",
      is_active: booleanValue(firstDefined(record, "isActive", "is_active"), true),
      created_at: record.createdAt || record.created_at || now,
      updated_at: now
    });
  }

  if (collection === "communicationLogs") {
    return cleanRow({
      id: isUuid(id || record.id) ? id || record.id : undefined,
      target_type: record.targetType || record.target_type || "",
      target_id: record.targetId || record.target_id || null,
      channel: record.channel || "whatsapp_manual",
      message: record.message || "",
      status: record.status || "draft",
      sent_by: record.sentBy || record.sent_by || null,
      sent_at: record.sentAt || record.sent_at || null,
      created_at: record.createdAt || record.created_at || now
    });
  }

  return cleanRow({ id: isUuid(id || record.id) ? id || record.id : undefined, ...record });
}

/**
 * Columns Postgres has already rejected, per table.
 *
 * The retry below drops ONE column per failed round trip, so a table missing
 * nine of the optional columns cost nine failed inserts before the tenth
 * succeeded. On the check-in path -- attendance_records is missing exactly that
 * many, because the migration declaring them was never applied -- that turned a
 * single write into ten round trips to a remote database and made a check-in
 * take nine seconds on a phone.
 *
 * Remembering what was learned makes only the first write of a process pay for
 * the discovery. Deliberately in-process and never invalidated: if a migration
 * later adds one of these columns, the deploy restarts the process and the
 * cache goes with it.
 */
const columnsKnownMissing = new Map<string, Set<string>>();

function knownMissing(table: string) {
  let entry = columnsKnownMissing.get(table);
  if (!entry) {
    entry = new Set<string>();
    columnsKnownMissing.set(table, entry);
  }
  return entry;
}

/**
 * The column Postgres refused, named the way it named it.
 *
 * Read from the raw error, never from sanitizeSupabaseError(): that function
 * deliberately returns one fixed sentence so whoever triggered the error
 * cannot map the schema, and a retry that searched its output for a column
 * name could never fire. The raw message stays on the server, which is the
 * only place this decision is made.
 *
 * PostgREST reports a missing column on insert or update as PGRST204 ("Could
 * not find the 'x' column of 'y' in the schema cache"), not as SQLSTATE 42703,
 * so both shapes are accepted.
 */
function refusedColumn(error: { code?: string; message?: string } | null | undefined): string {
  if (!error) return "";
  const code = String(error.code || "");
  if (code && code !== "PGRST204" && code !== "42703") return "";
  const message = String(error.message || "");
  const quoted = message.match(/['"]([A-Za-z_][A-Za-z0-9_]*)['"]/);
  if (quoted) return quoted[1];
  const dotted = message.match(/column\s+([A-Za-z0-9_."]+)\s+does not exist/i);
  return dotted ? (dotted[1].split(".").pop() || "").replace(/"/g, "") : "";
}

export async function mutateTableWithOptionalRetry(
  table: string,
  action: "create" | "update",
  id: string | undefined,
  row: Record<string, unknown>,
  optionalColumns: string[]
) {
  const client = supabaseAdmin();
  if (!client) throw new Error("Supabase is not configured.");

  const absent = knownMissing(table);
  const next = { ...row };
  const removed = new Set<string>();
  // Drop what this table has already refused, before spending a round trip
  // rediscovering it.
  optionalColumns.forEach((column) => {
    if (absent.has(column) && column in next) {
      delete next[column];
      removed.add(column);
    }
  });

  while (true) {
    const scopedRow = tenantRowForTable(table, next);
    const result = action === "create"
      ? await client.from(table).insert(scopedRow)
      : tenantScopedTables.has(table)
        ? await client.from(table).update(scopedRow).eq("id", id).eq("workspace_id", MOSAIC_WORKSPACE_ID)
        : await client.from(table).update(scopedRow).eq("id", id);

    if (!result.error) return;

    // `sanitizeSupabaseError` returns one fixed sentence, so it cannot be
    // searched for the column name -- that stopped this retry from ever firing
    // and turned every write to a table missing an optional column into a 503.
    const refused = refusedColumn(result.error);
    if (refused && optionalColumns.includes(refused) && !removed.has(refused) && refused in next) {
      delete next[refused];
      removed.add(refused);
      absent.add(refused);
      continue;
    }

    // Only a failure that is being raised reaches the log, with its detail.
    sanitizeSupabaseError(result.error);
    throw result.error;
  }
}

function clientRecordFromDirectRow(collection: string, row: Record<string, unknown>) {
  if (collection === "siteSections") return rowToSection(row);
  if (collection === "events") return rowToEvent(row);
  if (collection === "departments") return rowToDepartment(row);
  if (collection === "resources") return rowToResource(row);
  if (collection === "visitors") return rowToVisitor(row);
  if (collection === "messageTemplates") return rowToMessageTemplate(row);
  if (collection === "bibleReadings") return rowToBibleReading(row);
  if (collection === "givingItems") return rowToGivingItem(row);
  if (collection === "mediaAssets") return rowToMediaAsset(row);
  if (collection === "aiKnowledgeBase") return rowToAiKnowledgeItem(row);
  if (collection === "aiChatLogs") return rowToAiChatLog(row);
  if (collection === "members") return rowToMember(row);
  if (collection === "firstTimers") return rowToFirstTimer(row);
  if (collection === "followUpActions") return rowToFollowUpAction(row);
  if (collection === "attendanceSessions") return rowToAttendanceSession(row);
  if (collection === "attendanceRecords") return rowToAttendanceRecord(row);
  if (collection === "memberHealthSnapshots") return rowToMemberHealthSnapshot(row);
  if (collection === "growthGroups") return rowToGrowthGroup(row);
  if (collection === "growthGroupAttendance") return rowToGrowthGroupAttendance(row);
  if (collection === "departmentReports") return rowToDepartmentReport(row);
  if (collection === "secretariatReportCycles") return rowToSecretariatReportCycle(row);
  if (collection === "consolidatedReports") return rowToConsolidatedReport(row);
  if (collection === "meetingMinutes") return rowToMeetingMinutes(row);
  if (collection === "churchTasks") return rowToChurchTask(row);
  if (collection === "customForms") return rowToCustomForm(row);
  if (collection === "customFormResponses") return rowToCustomFormResponse(row);
  if (collection === "paymentQrSettings") return rowToPaymentQrSetting(row);
  if (collection === "communicationLogs") return rowToCommunicationLog(row);
  return { id: String(row.id || randomUUID()), ...row };
}

function clientPatchFromRecord(collection: string, record: Record<string, unknown>) {
  if (collection === "siteSections") {
    return cleanRow({
      title: record.title,
      subtitle: record.subtitle,
      body: record.body,
      metadata: record.metadata,
      sortOrder: record.sortOrder !== undefined ? Number(record.sortOrder) : undefined,
      status: record.status
    });
  }
  if (collection === "events") {
    return cleanRow({
      title: record.title,
      description: record.description,
      date: record.date,
      time: record.time,
      location: record.location,
      category: record.category,
      recurrence: record.recurrence,
      imageUrl: record.imageUrl,
      status: record.status
    });
  }
  if (collection === "departments") {
    return cleanRow({
      name: record.name,
      leader: record.leader,
      purpose: record.purpose || record.description,
      meetingSchedule: record.meetingSchedule,
      imageUrl: record.imageUrl,
      status: record.status
    });
  }
  if (collection === "resources") {
    return cleanRow({
      title: record.title,
      description: record.description,
      type: record.type,
      accessType: record.accessType,
      url: record.url,
      fileUrl: record.fileUrl,
      imageUrl: record.imageUrl,
      status: record.status
    });
  }
  if (collection === "visitors") {
    return cleanRow({
      name: record.name,
      email: record.email,
      phone: record.phone,
      inquiryType: record.inquiryType,
      message: record.message,
      source: record.source,
      status: record.status,
      followUpNotes: record.followUpNotes,
      adminResponse: record.adminResponse
    });
  }
  if (collection === "messageTemplates") {
    return cleanRow({
      title: record.title,
      channel: record.channel,
      body: record.body,
      status: record.status
    });
  }
  if (collection === "bibleReadings") {
    return cleanRow({
      title: record.title,
      readings: record.readings,
      monthlyTheme: record.monthlyTheme,
      weeklyAffirmation: record.weeklyAffirmation,
      prayerFocus: record.prayerFocus,
      actionStep: record.actionStep,
      status: record.status
    });
  }
  if (collection === "givingItems") {
    return cleanRow({
      label: record.label,
      purpose: record.purpose,
      instructions: record.instructions,
      imageHint: record.imageHint,
      qrUrl: record.qrUrl,
      status: record.status
    });
  }
  if (collection === "aiKnowledgeBase") {
    return cleanRow({
      question: record.question,
      answer: record.answer,
      category: record.category,
      keywords: record.keywords,
      active: booleanValue(record.active, true),
      visibility: record.visibility,
      status: record.status
    });
  }
  if (collection === "aiChatLogs") {
    const status = String(record.status || "");
    return cleanRow({
      status: record.status,
      routed: status === "unread" || status === "read" || status === "routed",
      answered: status === "addressed" || status === "archived" || status === "closed" || status === "answered",
      adminNotes: record.adminNotes,
      adminResponse: record.adminResponse
    });
  }
  return record;
}

/** Build the client-shaped item for a save, without reading anything back. */
function savedItemFor(
  collection: string,
  action: "create" | "update" | "delete",
  id: string | undefined,
  record: Record<string, unknown>,
  row: Record<string, unknown>,
  existing?: Record<string, unknown>
): SavedItem {
  const itemId = String(id || row.id || record.id || "");
  if (collection === "settings") {
    return { collection, action, id: "settings", item: record };
  }
  if (action === "delete") {
    return { collection, action, id: itemId };
  }
  const item =
    action === "create"
      ? clientRecordFromDirectRow(collection, row)
      : { ...(existing || { id: itemId }), ...clientPatchFromRecord(collection, record), id: itemId };
  return { collection, action, id: itemId, item };
}

/**
 * The stored row, in client shape, with the caller's partial record applied on
 * top. Falls back to the caller's record alone if the row cannot be read --
 * better to write the partial than to fail the save outright, and the caller
 * still sees any database error from the write itself.
 */
async function mergeWithStoredRecord(
  client: NonNullable<ReturnType<typeof supabaseAdmin>>,
  table: string,
  collection: string,
  id: string,
  record: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const query = client.from(table).select("*").eq("id", id);
  const result = tenantScopedTables.has(table)
    ? await query.eq("workspace_id", MOSAIC_WORKSPACE_ID).maybeSingle()
    : await query.maybeSingle();
  if (result.error || !result.data) return record;

  const stored = clientRecordFromDirectRow(collection, result.data as Record<string, unknown>) as Record<string, unknown>;
  // deleted_at is deliberately absent from directRecordRow so an ordinary edit
  // can never clear the trash flag; keep it out of the merge for the same
  // reason.
  delete stored.deletedAt;
  return { ...stored, ...record };
}

/**
 * UUID columns that admin forms feed, with the label staff actually see.
 *
 * Several of these are free-text boxes today ("Assigned admin/member ID"), so
 * typing a person's name reached Postgres as a uuid cast and came back as
 * `22P02: invalid input syntax for type uuid: "someone"` -- a raw database
 * error surfaced to a church secretary. Checking here turns that into a
 * sentence they can act on, and keeps a bad value out of the write entirely.
 */
const uuidColumnLabels: Record<string, string> = {
  assigned_to: "Assigned to",
  assigned_department_id: "Assigned department",
  department_id: "Department",
  growth_group_id: "Growth group",
  leader_id: "Leader",
  member_id: "Member",
  target_id: "Target person",
  session_id: "Session",
  person_id: "Person",
  form_id: "Form",
  event_id: "Event",
  source_id: "Source",
  report_cycle_id: "Report cycle",
  converted_member_id: "Converted member",
  owner_department_id: "Owning department",
  created_by: "Created by",
  submitted_by: "Submitted by",
  generated_by: "Generated by",
  uploaded_by: "Uploaded by",
  sent_by: "Sent by"
};

/** Throws a sentence a staff member can act on, instead of a Postgres cast error. */
function assertUuidColumns(row: Record<string, unknown>) {
  const bad = Object.entries(row)
    .filter(([column, value]) => uuidColumnLabels[column] && typeof value === "string" && value.trim() !== "" && !isUuid(value))
    .map(([column]) => uuidColumnLabels[column]);
  if (bad.length) {
    throw new Error(`${bad.join(" and ")} must be chosen from the list rather than typed. Leave it blank if you are not sure.`);
  }
}

async function saveDirectSupabaseRecord(collection: string, action: "create" | "update" | "delete", id: string | undefined, record: Record<string, unknown>): Promise<SavedItem | null> {
  const client = supabaseAdmin();
  if (!client) return null;

  if (collection === "settings") {
    if (action === "delete") throw new Error("Settings cannot be deleted.");

    // Merge over the stored blob instead of replacing it. Writing `record`
    // wholesale meant any setting the submitting form did not happen to render
    // was silently dropped -- the same whole-object-replace hazard that wiped
    // fields on a member record. A form may legitimately edit a subset.
    const existing = await client
      .from("site_sections")
      .select("metadata")
      .eq("section_key", "settings")
      .eq("workspace_id", MOSAIC_WORKSPACE_ID)
      .maybeSingle<{ metadata: Record<string, unknown> | null }>();
    if (existing.error && existing.error.code !== "PGRST116") throw existing.error;
    const mergedMetadata = { ...(existing.data?.metadata || {}), ...record };

    const result = await client.from("site_sections").upsert({
      section_key: "settings",
      title: "Settings",
      subtitle: "",
      body: "Core church settings",
      metadata: mergedMetadata,
      is_public: true,
      organization_id: MOSAIC_ORGANIZATION_ID,
      workspace_id: MOSAIC_WORKSPACE_ID,
      updated_at: new Date().toISOString()
    }, { onConflict: "section_key" });
    if (result.error) throw result.error;
    return savedItemFor(collection, action, id, mergedMetadata, {});
  }

  const table = tableByCollection[collection];
  if (!table) throw new Error("Unsupported collection.");

  // Members are never created or hard-deleted through the generic CRUD façade.
  // Creation is public self-registration only (createMemberProfileSubmission,
  // which does not route through here); deletion is soft delete via
  // lib/members.ts. Guarded at the data layer so no route can bypass it.
  if (table === "members" && action === "delete") {
    throw new Error("Members use soft delete. Move the member to Trash instead, then purge from Trash.");
  }
  if (table === "members" && action === "create") {
    throw new Error("Members self-register. Admins cannot create member records.");
  }

  if (action === "delete") {
    if (!id) throw new Error("Delete requires a record id.");

    // Deleting a media row used to remove only the database row: the storage
    // object and the mosaic_file_attachments mirror stayed behind, so bytes
    // the church believed it had deleted remained downloadable.
    if (table === "media_assets") {
      const stored = await client
        .from("media_assets")
        .select("storage_path,visibility")
        .eq("id", id)
        .eq("workspace_id", MOSAIC_WORKSPACE_ID)
        .maybeSingle<{ storage_path?: string; visibility?: string }>();
      let path = String(stored.data?.storage_path || "");
      let isPublic = stored.data?.visibility === "public";
      if (stored.error) {
        // A deployed table without `storage_path`/`visibility` stores the URL
        // instead. Decode the path from it so the bytes are still deleted; the
        // visibility is unknown, and the private bucket is the safe guess.
        const fallback = await client
          .from("media_assets")
          .select("file_url")
          .eq("id", id)
          .eq("workspace_id", MOSAIC_WORKSPACE_ID)
          .maybeSingle<{ file_url?: string }>();
        const decoded = storagePathFromUrl(String(fallback.data?.file_url || ""));
        path = decoded.path;
        isPublic = decoded.isPublic === true;
      }
      if (path.startsWith(`mosaic-live/${MOSAIC_WORKSPACE_ID}/`)) {
        const bucket = isPublic ? "mosaic-uploads" : "mosaic-private-uploads";
        const removed = await client.storage.from(bucket).remove([path]);
        if (removed.error) console.error(`[media] storage removal failed for ${path}: ${removed.error.message}`);
        const attachment = await client
          .from("mosaic_file_attachments")
          .delete()
          .eq("storage_path", path)
          .eq("workspace_id", MOSAIC_WORKSPACE_ID);
        if (attachment.error) console.error(`[media] attachment cleanup failed: ${attachment.error.message}`);
      }
    }

    const query = client.from(table).delete().eq("id", id);
    const result = tenantScopedTables.has(table) ? await query.eq("workspace_id", MOSAIC_WORKSPACE_ID) : await query;
    if (result.error) throw result.error;
    return savedItemFor(collection, action, id, record, {});
  }

  const nextId = action === "create" && !isUuid(record.id) ? randomUUID() : id || String(record.id || "");

  // An update must not blank the fields the form did not send.
  //
  // directRecordRow builds a COMPLETE row and mutateTableWithOptionalRetry
  // writes it wholesale, so a one-field payload like {status: "published"}
  // also wrote location: "", start_time: "" and enable_offering_prompt: false.
  // Publishing a gathering erased its own details; editing one field on a
  // follow-up action erased the rest of it. Same whole-object-replace hazard
  // already fixed for settings above.
  //
  // The fix is to fill the gaps from the stored row before building: read it,
  // map it back to the client shape with clientRecordFromDirectRow, and let
  // the caller's fields win. Round-tripping through the same mapper the read
  // path uses means no field is invented here.
  const merged = action === "update" && id ? await mergeWithStoredRecord(client, table, collection, id, record) : record;
  const row = tenantRowForTable(table, directRecordRow(collection, merged, nextId));
  if (action === "create" && !row.id && table !== "site_sections") row.id = nextId;

  const optionalColumnsByTable: Record<string, string[]> = {
    events: ["event_type", "starts_at", "ends_at", "is_recurring", "recurrence_rule", "visibility", "display_on_homepage", "status"],
    members: ["profile_type", "possible_duplicate"],
    attendance_sessions: ["service_type", "session_date", "starts_at", "ends_at", "qr_status", "display_on_homepage"],
    attendance_records: ["member_id", "first_timer_id", "profile_submission_id", "full_name", "phone", "email", "checked_in_at", "check_in_method", "status", "updated_at"],
    payment_qr_settings: ["title", "image_url", "storage_path", "display_on_homepage", "status"],
    message_templates: ["status"],
    ai_knowledge_base: ["keywords", "status", "visibility"],
    ai_chat_logs: ["admin_response", "updated_at"]
  };

  assertUuidColumns(row);
  await mutateTableWithOptionalRetry(table, action, id, row, optionalColumnsByTable[table] || []);
  return savedItemFor(collection, action, id || String(row.id || ""), record, row, action === "update" ? merged : undefined);
}

/**
 * Update a single member and return the fresh row.
 *
 * Deliberately does NOT go through saveRecord/saveDirectSupabaseRecord: those
 * call readDb() afterwards, which fans out ~29 selects just to hand back a whole
 * Database snapshot the members panel does not use. Reuses
 * mutateTableWithOptionalRetry so the profile_type/possible_duplicate
 * missing-column retry stays in one place.
 *
 * `deleted_at` is intentionally absent from directRecordRow, so a normal edit can
 * never clear or set the trash flag.
 */
export async function updateMemberRow(id: string, record: Record<string, unknown>): Promise<Member> {
  const client = supabaseAdmin();
  if (!client) throw new Error("Supabase is not configured.");

  const row = directRecordRow("members", record, id);
  delete row.id;
  await mutateTableWithOptionalRetry("members", "update", id, tenantRowForTable("members", row), ["profile_type", "possible_duplicate"]);

  const result = await client
    .from("members")
    .select("*")
    .eq("id", id)
    .eq("workspace_id", MOSAIC_WORKSPACE_ID)
    .maybeSingle();
  if (result.error) throw result.error;
  if (!result.data) throw new Error("Member not found.");
  return rowToMember(result.data as Record<string, unknown>);
}

/**
 * Save one record and return the saved item only.
 *
 * This is the path /api/records uses. It performs the write and nothing else --
 * no readDb, no whole-database response.
 */
export async function saveRecordItem(
  collection: string,
  action: "create" | "update" | "delete",
  id: string | undefined,
  record: Record<string, unknown>
): Promise<SavedItem> {
  const direct = await saveDirectSupabaseRecord(collection, action, id, record);
  if (direct) return direct;
  // No Supabase configured: fall back to the JSON store, which can only work in
  // whole-database terms, then reduce the result back to the single item.
  const db = await saveRecord(collection, action, id, record);
  if (collection === "settings") {
    return { collection, action, id: "settings", item: db.settings as unknown as Record<string, unknown> };
  }
  const list = db[collection as keyof Database];
  const itemId = String(id || record.id || "");
  const item = Array.isArray(list)
    ? (list as Array<Record<string, unknown>>).find((row) => row.id === itemId)
    : undefined;
  return { collection, action, id: itemId, item };
}

export async function saveRecord(collection: string, action: "create" | "update" | "delete", id: string | undefined, record: Record<string, unknown>) {
  const direct = await saveDirectSupabaseRecord(collection, action, id, record);
  // Callers of saveRecord still want a Database. They now pay for the re-read
  // explicitly here, rather than every save paying for it unconditionally.
  if (direct) return applySavedItem(await readDb(), direct);

  if (action === "delete") {
    if (collection === "settings" || !id) throw new Error("Delete requires a record id.");
    return deleteRecord(collection as keyof Database, id);
  }

  return updateDb((draft) => {
    if (collection === "settings") {
      draft.settings = { ...draft.settings, ...record };
      return;
    }

    const list = draft[collection as keyof Database] as Array<Record<string, unknown>>;
    if (!Array.isArray(list)) throw new Error("Unsupported collection.");

    if (action === "create") {
      list.unshift({
        id: typeof record.id === "string" ? record.id : randomUUID(),
        ...record
      });
      return;
    }

    const index = list.findIndex((item) => item.id === id);
    if (index >= 0) list[index] = { ...list[index], ...record };
  });
}

export async function createVisitorInquiry(input: {
  name: string;
  email: string;
  phone?: string;
  inquiryType: Visitor["inquiryType"];
  message: string;
  /** Anti-bot trap hit. Stored and marked, never discarded. */
  flagged?: boolean;
}) {
  const id = randomUUID();
  const createdAt = new Date().toISOString();
  const visitor: Visitor = {
    id,
    name: input.name,
    email: input.email,
    phone: input.phone || "",
    inquiryType: input.inquiryType,
    message: input.message,
    createdAt,
    status: "new",
    source: `website_${input.inquiryType}`,
    followUpNotes: input.flagged ? "Flagged by the anti-bot check. Please verify before following up." : "",
    adminResponse: ""
  };

  const client = supabaseAdmin();
  if (client) {
    const result = await client
      .from("visitors")
      .insert(tenantRowForTable("visitors", {
        id,
        name: visitor.name,
        email: visitor.email,
        phone: visitor.phone,
        inquiry_type: visitor.inquiryType,
        message: visitor.message,
        source: visitor.source,
        status: visitor.status,
        follow_up_notes: visitor.followUpNotes,
        admin_response: visitor.adminResponse,
        created_at: createdAt,
        updated_at: createdAt
      }))
      .select("*")
      .single();

    if (result.error) throw new Error(sanitizeSupabaseError(result.error));
    return rowToVisitor(result.data);
  }

  if (process.env.VERCEL || process.env.NODE_ENV === "production") {
    throw new Error("Permanent visitor storage is not configured.");
  }

  await updateDb((db) => {
    db.visitors.unshift(visitor);
  });
  return visitor;
}

export async function createFirstTimerSubmission(input: {
  fullName: string;
  profileType?: Member["profileType"];
  phone?: string;
  email?: string;
  preferredContactMethod?: FirstTimer["preferredContactMethod"];
  prayerRequest?: string;
  departmentInterest?: string;
  location?: string;
  invitedBy?: string;
  eventId?: string;
  serviceDate?: string;
  /** Anti-bot trap hit. Stored and marked, never discarded. */
  flagged?: boolean;
}) {
  const id = randomUUID();
  const createdAt = new Date().toISOString();
  const firstTimer: FirstTimer = {
    id,
    fullName: input.fullName,
    phone: input.phone || "",
    email: input.email || "",
    preferredContactMethod: input.preferredContactMethod || "whatsapp",
    prayerRequest: input.prayerRequest || "",
    departmentInterest: input.departmentInterest || "",
    location: input.location || "",
    invitedBy: input.invitedBy || "",
    eventId: input.eventId || "",
    serviceDate: input.serviceDate || new Date().toISOString().slice(0, 10),
    followUpStatus: "new",
    assignedTo: "",
    followUpNotes: input.flagged ? "Flagged by the anti-bot check. Please verify before following up." : "",
    convertedMemberId: "",
    createdAt,
    updatedAt: createdAt
  };
  const followUpId = randomUUID();
  const followUpMessage = `First-timer follow-up for ${firstTimer.fullName}. Preferred contact: ${firstTimer.preferredContactMethod}. ${firstTimer.prayerRequest ? `Prayer request: ${firstTimer.prayerRequest}` : ""}`.trim();

  const client = supabaseAdmin();
  if (client) {
    const inserted = await client.from("first_timers").insert(tenantRowForTable("first_timers", directRecordRow("firstTimers", firstTimer, id))).select("*").single();
    if (inserted.error) throw new Error(sanitizeSupabaseError(inserted.error));
    const action = directRecordRow("followUpActions", {
      id: followUpId,
      targetType: "first_timer",
      targetId: id,
      actionType: firstTimer.preferredContactMethod === "email" ? "email" : firstTimer.preferredContactMethod === "phone" ? "call" : "whatsapp",
      message: followUpMessage,
      status: "pending",
      createdAt
    }, followUpId);
    const actionWrite = await client.from("follow_up_actions").insert(tenantRowForTable("follow_up_actions", action));
    if (actionWrite.error) reportWriteFailure("first-timer follow-up", actionWrite.error);
    const logWrite = await client.from("communication_logs").insert(tenantRowForTable("communication_logs", directRecordRow("communicationLogs", {
      targetType: "first_timer",
      targetId: id,
      channel: firstTimer.preferredContactMethod === "email" ? "email" : "whatsapp_manual",
      message: `Hi ${firstTimer.fullName}, thank you for visiting MCC. The church follow-up team will reach out soon.`,
      status: "draft",
      createdAt
    }, randomUUID())));
    if (logWrite.error) reportWriteFailure("first-timer communication log", logWrite.error);
    return rowToFirstTimer(inserted.data);
  }

  if (process.env.VERCEL || process.env.NODE_ENV === "production") {
    throw new Error("Permanent first-timer storage is not configured.");
  }

  await updateDb((db) => {
    db.firstTimers.unshift(firstTimer);
    db.followUpActions.unshift({
      id: followUpId,
      targetType: "first_timer",
      targetId: id,
      assignedTo: "",
      actionType: firstTimer.preferredContactMethod === "email" ? "email" : firstTimer.preferredContactMethod === "phone" ? "call" : "whatsapp",
      message: followUpMessage,
      outcome: "",
      nextFollowUpDate: "",
      status: "pending",
      createdAt,
      updatedAt: createdAt
    });
  });
  return firstTimer;
}

/**
 * A failure the person scanning caused and can act on -- a closed code, a stale
 * pick -- as opposed to the database being down. The route turns these into a
 * 400 carrying the message verbatim, instead of a 503 that reads like an outage.
 */
export class PublicCheckInError extends Error {}

/**
 * The one session behind a QR token, or null unless it is open right now.
 *
 * Deliberately not readDb(): that runs 29 selects, and the public check-in path
 * is the single most concurrent request on a Sunday morning.
 */
export async function findOpenAttendanceSession(qrToken: string): Promise<AttendanceSession | null> {
  const client = supabaseAdmin();
  if (!client) return null;
  const result = await scopedSelect(client, "attendance_sessions").eq("qr_token", qrToken).limit(1);
  if (result.error) throw result.error;
  const row = (result.data || [])[0] as Record<string, unknown> | undefined;
  if (!row) return null;
  // isActive is derived from status + expiry, so drafts, closed gatherings and
  // expired codes all fall out here.
  const session = rowToAttendanceSession(row);
  return session.isActive ? session : null;
}

export type CheckInSuggestion = MaskedPerson;

/** The minimum a caller must type before any name is returned. */
export const CHECK_IN_MIN_QUERY = 2;


/**
 * When the ranking function was last found to be missing.
 *
 * Without this, every keystroke on the kiosk paid a full round trip to a remote
 * database to be told PGRST202 again before falling back -- doubling the cost
 * of the one request that has to feel instant.
 *
 * Re-checked periodically rather than remembered for the life of the process,
 * so running 20260909_attendance_kiosk.sql in the SQL editor starts helping
 * within a few minutes and does not need a redeploy.
 */
let rankingMissingSince = 0;
const RANKING_RECHECK_MS = 5 * 60 * 1000;

/**
 * Ranked name search, via the pg_trgm-backed RPC where it exists.
 *
 * Returns null -- not [] -- when the function is missing, so the caller can
 * tell "the migration has not been applied" from "nobody matches" and fall
 * back rather than showing an empty list to someone whose name is right there.
 */
async function searchMembersRanked(
  client: NonNullable<ReturnType<typeof supabaseAdmin>>,
  term: string,
  limit: number
): Promise<MemberSearchRow[] | null> {
  if (rankingMissingSince && Date.now() - rankingMissingSince < RANKING_RECHECK_MS) return null;

  const result = await client.rpc("search_members_for_checkin", {
    p_workspace: MOSAIC_WORKSPACE_ID,
    p_query: term,
    p_limit: limit
  });
  // PGRST202 is PostgREST's "no function matches" -- the expected answer until
  // 20260909_attendance_kiosk.sql is run in the SQL editor.
  if (result.error) {
    const code = String((result.error as { code?: string }).code || "");
    if (code === "PGRST202" || code === "42883") {
      rankingMissingSince = Date.now();
      return null;
    }
    throw result.error;
  }
  rankingMissingSince = 0;
  return ((result.data || []) as Record<string, unknown>[]).map((row) => ({
    id: String(row.id),
    full_name: String(row.full_name || ""),
    phone: String(row.phone || "")
  }));
}

/** Substring-only search. Correct but unranked and typo-intolerant; the fallback. */
async function searchMembersLike(
  client: NonNullable<ReturnType<typeof supabaseAdmin>>,
  term: string,
  limit: number
): Promise<MemberSearchRow[]> {
  // % and _ are LIKE wildcards; without escaping, a lone "%" would match the
  // entire roster in one request.
  const pattern = "%" + term.replace(/[\\%_]/g, (character) => "\\" + character) + "%";
  const result = await scopedSelect(client, "members", "id,full_name,phone")
    .is("deleted_at", null)
    .ilike("full_name", pattern)
    .order("full_name")
    .limit(limit);
  if (result.error) throw result.error;
  return ((result.data || []) as Record<string, unknown>[]).map((row) => ({
    id: String(row.id),
    full_name: String(row.full_name || ""),
    phone: String(row.phone || "")
  }));
}

/**
 * Profiles that have not been approved yet.
 *
 * Somebody who fills in the public membership form is created with
 * `membership_status = 'pending_review'` so a human can review it. That
 * review must not keep them out of the service register: they are standing in
 * the room on Sunday, which is exactly when attendance matters. The deployed
 * search RPC has been observed returning only approved members, so this query
 * asks for pending profiles explicitly and the caller merges the two lists.
 *
 * `deleted_at` is guarded because the live database has been missing
 * migrations before; a filter naming an absent column fails the whole query
 * and would take the type-ahead down silently.
 */
async function searchPendingProfiles(
  client: NonNullable<ReturnType<typeof supabaseAdmin>>,
  term: string,
  limit: number
): Promise<MemberSearchRow[]> {
  const pattern = "%" + term.replace(/[\\%_]/g, (character) => "\\" + character) + "%";
  const build = (withDeleted: boolean) => {
    let query = scopedSelect(client, "members", "id,full_name,phone")
      .eq("membership_status", "pending_review")
      .ilike("full_name", pattern);
    if (withDeleted) query = query.is("deleted_at", null);
    return query.order("full_name").limit(limit);
  };

  let result = await build(true);
  if (result.error && /deleted_at|column .* does not exist/i.test(result.error.message || "")) {
    result = await build(false);
  }
  if (result.error) {
    // A supplementary query must never break the search it supplements.
    console.error("[checkin] pending profile search failed:", result.error.message);
    return [];
  }
  return ((result.data || []) as Record<string, unknown>[]).map((row) => ({
    id: String(row.id),
    full_name: String(row.full_name || ""),
    phone: String(row.phone || "")
  }));
}

/**
 * Names for the check-in type-ahead.
 *
 * Everything that leaves here is masked. The caller is a public endpoint
 * reachable by anyone who can photograph the QR on the church wall, so an
 * unmasked list would be a membership directory readable two letters at a
 * time. A member still recognises their own row -- you know your own name and
 * the last four digits of your own number -- and a stranger gets nothing worth
 * collecting.
 *
 * The phone tail is shown on every row, not just ambiguous ones. Under masking
 * "Fred**** John***" is far likelier to collide than a full name was, so the
 * tail stops being a tie-breaker and starts being how you find your own row.
 *
 * `scope` is what the handle is bound to: a session id for a gathering-specific
 * QR, or KIOSK_SCOPE for the permanent one.
 */
export async function searchCheckInMembers(query: string, scope: string, limit = 8): Promise<CheckInSuggestion[]> {
  const client = supabaseAdmin();
  if (!client) return [];
  const term = query.trim();
  if (term.length < CHECK_IN_MIN_QUERY) return [];

  const ranked = (await searchMembersRanked(client, term, limit)) ?? (await searchMembersLike(client, term, limit));
  const pending = await searchPendingProfiles(client, term, limit);
  const rows = mergeSearchRows(ranked, pending, limit);

  return rows.slice(0, limit).map((row) => ({
    handle: signMemberHandle(row.id, scope),
    maskedName: maskName(row.full_name),
    phoneTail: maskPhoneTail(row.phone)
  }));
}

/** The offering codes shown after a check-in. Targeted, not the whole database. */
async function activePaymentQrSettings(): Promise<PaymentQrSetting[]> {
  const client = supabaseAdmin();
  if (!client) return [];
  const result = await scopedSelect(client, "payment_qr_settings");
  if (result.error) return [];
  return ((result.data || []) as Record<string, unknown>[]).map(rowToPaymentQrSetting).filter((item) => item.isActive);
}

/** One member by id, or null. Turns a verified handle back into a person. */
async function memberById(id: string): Promise<Member | null> {
  const client = supabaseAdmin();
  if (!client) return null;
  const result = await scopedSelect(client, "members").eq("id", id).is("deleted_at", null).limit(1);
  if (result.error) throw result.error;
  const row = (result.data || [])[0] as Record<string, unknown> | undefined;
  return row ? rowToMember(row) : null;
}

/**
 * Has this person already been recorded for this gathering?
 *
 * A targeted query, deliberately. This used to scan readDb().attendanceRecords,
 * which is capped at 300 rows -- so after a few busy Sundays the check that
 * prevents a double entry would start passing for everyone whose row had fallen
 * off the end of that window, silently inflating the headcount.
 *
 * Keyed on the person, never the phone. Families share numbers, and matching on
 * one meant the second person to scan was turned away as a duplicate of the
 * first.
 */
async function findExistingCheckIn(sessionId: string, personId: string): Promise<AttendanceRecord | null> {
  const client = supabaseAdmin();
  if (!client || !personId) return null;
  // person_id alone. attendance_records carries member_id / first_timer_id /
  // profile_submission_id in lib/types.ts but not in this database -- that
  // migration was written and never applied -- and a filter naming a column
  // that does not exist fails the whole query, which would turn every check-in
  // into a 503. person_id is written for every row regardless of type.
  const result = await scopedSelect(client, "attendance_records")
    .eq("session_id", sessionId)
    .eq("person_id", personId)
    .neq("attendance_status", "voided")
    .limit(1);
  if (result.error) throw result.error;
  const row = (result.data || [])[0] as Record<string, unknown> | undefined;
  return row ? rowToAttendanceRecord(row) : null;
}

/**
 * Is this the shared-phone unique index rejecting the row?
 *
 * Narrow on purpose. It matches only that one constraint, so a genuine
 * duplicate-key error from anywhere else still surfaces as a failure instead of
 * being quietly worked around.
 */
function isSharedPhoneCollision(error: unknown): boolean {
  const detail = sanitizeSupabaseError(error);
  return detail.includes("23505") && detail.includes("attendance_records_session_phone_unique");
}

/**
 * Record one check-in against an already-resolved gathering.
 *
 * The session is passed in rather than looked up here: resolving it belongs to
 * lib/attendance.ts, which can open a rolling window when the permanent kiosk
 * code is scanned, and importing that module from this one would close a cycle.
 *
 * This no longer calls readDb(). That ran 29 selects -- including the entire
 * members table -- on the single most concurrent request the church makes: a
 * phone in every hand at five past ten on a Sunday morning.
 */
export async function recordAttendanceSubmission(input: {
  session: AttendanceSession;
  qrToken?: string;
  checkInType?: "member" | "first_timer" | "pending_profile";
  fullName: string;
  phone?: string;
  email?: string;
  personType?: AttendanceRecord["personType"];
  personId?: string;
  memberHandle?: string;
  /** What the handle was signed against: a session id, or KIOSK_SCOPE. */
  handleScope?: string;
  prayerRequest?: string;
  departmentInterest?: string;
  location?: string;
  /** Anti-bot trap hit. The check-in is still recorded, marked in metadata. */
  flagged?: boolean;
}) {
  const session = input.session;
  const createdAt = new Date().toISOString();
  let personType: AttendanceRecord["personType"] = input.personType || "visitor";
  let personId = input.personId || "";
  let fullName = input.fullName;
  let email = input.email || "";
  let phone = input.phone || "";

  if (input.checkInType === "member" || personType === "member") {
    // Members identify themselves by picking their name from the type-ahead,
    // which hands back a signed handle rather than an id. The old code matched
    // on phone-or-email typed into a box: it failed for anyone whose number had
    // changed, and because a hit and a miss read differently, a stranger could
    // type numbers until they learned who attends this church.
    const scope = input.handleScope || session.id;
    const memberId = input.memberHandle ? verifyMemberHandle(input.memberHandle, scope) : null;
    const member = memberId ? await memberById(memberId) : null;
    // One message for every failure. A tampered handle, one minted for another
    // gathering, an expired one and a deleted member are indistinguishable from
    // outside, so nothing here confirms whether a given person is a member.
    if (!member) throw new PublicCheckInError("Please pick your name from the list again, then check in.");
    personType = "member";
    personId = member.id;
    fullName = member.fullName;
    email = member.email;
    phone = member.phone;
  }

  if (input.checkInType === "first_timer" || personType === "first_timer") {
    const firstTimer = await createFirstTimerSubmission({
      fullName,
      phone,
      email,
      preferredContactMethod: email ? "email" : phone ? "whatsapp" : "none",
      prayerRequest: input.prayerRequest || "",
      departmentInterest: input.departmentInterest || "",
      location: input.location || "",
      invitedBy: "",
      serviceDate: session.eventDate
    });
    personType = "first_timer";
    personId = firstTimer.id;
    fullName = firstTimer.fullName;
    email = firstTimer.email;
    phone = firstTimer.phone;
  }

  if (input.checkInType === "pending_profile" || personType === "pending_profile") {
    const result = await createMemberProfileSubmission({
      fullName,
      phone,
      email,
      location: input.location || "",
      departmentInterest: input.departmentInterest || "",
      notes: input.prayerRequest || ""
    });
    personType = "pending_profile";
    personId = result.member.id;
    fullName = result.member.fullName;
    email = result.member.email;
    phone = result.member.phone;
  }

  // Independent reads, so they go together. This is the hottest path in the
  // system and every avoidable round trip is time somebody spends standing in a
  // doorway watching a spinner.
  //
  // Only a member can duplicate: the first-timer and profile branches above have
  // just created a brand-new person, so there is nothing yet to collide with.
  const [paymentQrSettings, existing] = await Promise.all([
    activePaymentQrSettings(),
    personType === "member" ? findExistingCheckIn(session.id, personId) : Promise.resolve(null)
  ]);
  if (existing) return { record: existing, duplicate: true, session, paymentQrSettings };

  const id = randomUUID();
  const record: AttendanceRecord = {
    id,
    sessionId: session.id,
    personType,
    personId,
    memberId: personType === "member" ? personId : "",
    firstTimerId: personType === "first_timer" ? personId : "",
    profileSubmissionId: personType === "pending_profile" ? personId : "",
    fullNameSnapshot: fullName,
    phoneSnapshot: phone,
    emailSnapshot: email,
    scanTime: createdAt,
    attendanceStatus: "present",
    source: "qr",
    metadata: {
      ...(input.qrToken ? { qrToken: input.qrToken } : { kiosk: true }),
      ...(input.flagged ? { flaggedByAntiBot: true } : {})
    },
    createdAt
  };

  const client = supabaseAdmin();
  if (client) {
    const optional = ["member_id", "first_timer_id", "profile_submission_id", "full_name", "phone", "email", "checked_in_at", "check_in_method", "status", "updated_at"];
    const row = directRecordRow("attendanceRecords", record, id);
    try {
      await mutateTableWithOptionalRetry("attendance_records", "create", undefined, row, optional);
    } catch (error) {
      if (!isSharedPhoneCollision(error)) throw error;
      // attendance_records_session_phone_unique keys uniqueness on the phone
      // number, so a husband and wife who share one cannot both be marked
      // present -- and neither can any two people who have no number on file,
      // because their empty strings collide too. It is dropped by
      // 20260909_attendance_kiosk.sql; until that is run in the SQL editor this
      // keeps the door working. NULL is distinct from NULL in a Postgres unique
      // index, so the row goes in, and the number is kept in metadata rather
      // than thrown away.
      await mutateTableWithOptionalRetry("attendance_records", "create", undefined, {
        ...row,
        phone: null,
        phone_snapshot: null,
        metadata: { ...(record.metadata || {}), phone, phoneMovedBySharedNumberConstraint: true }
      }, optional);
      return { record: { ...record, phoneSnapshot: "" }, duplicate: false, session, paymentQrSettings };
    }
    return { record, duplicate: false, session, paymentQrSettings };
  }

  if (process.env.VERCEL || process.env.NODE_ENV === "production") {
    throw new Error("Permanent attendance storage is not configured.");
  }

  await updateDb((draft) => {
    draft.attendanceRecords.unshift(record);
  });
  return { record, duplicate: false, session, paymentQrSettings };
}

/**
 * A public form behind a QR token, or null.
 *
 * /first-timer/[qrToken] used to take its token and ignore it entirely, so
 * /first-timer/anything rendered a live, submittable form and admin edits to
 * the real form had no effect on that route.
 */
export async function findPublicForm(qrToken: string, formType?: CustomForm["formType"]): Promise<CustomForm | null> {
  const client = supabaseAdmin();
  if (!client || !qrToken) return null;
  const result = await scopedSelect(client, "custom_forms").eq("qr_token", qrToken).limit(1);
  if (result.error) throw result.error;
  const row = (result.data || [])[0] as Record<string, unknown> | undefined;
  if (!row) return null;
  const form = rowToCustomForm(row);
  if (form.status !== "active" || form.visibility !== "public") return null;
  if (formType && form.formType !== formType) return null;
  return form;
}

export async function createCustomFormSubmission(qrToken: string, input: {
  respondentName?: string;
  respondentEmail?: string;
  respondentPhone?: string;
  responseJson: Record<string, unknown>;
}) {
  const db = await readDb();
  const form = db.customForms.find((item) => item.qrToken === qrToken && item.status === "active" && item.visibility === "public");
  if (!form) throw new Error("This form is not open for submissions.");
  const id = randomUUID();
  const submittedAt = new Date().toISOString();
  const response: CustomFormResponse = {
    id,
    formId: form.id,
    respondentName: input.respondentName || "",
    respondentEmail: input.respondentEmail || "",
    respondentPhone: input.respondentPhone || "",
    responseJson: input.responseJson,
    submittedAt
  };

  const client = supabaseAdmin();
  if (client) {
    const result = await client.from("custom_form_responses").insert(tenantRowForTable("custom_form_responses", directRecordRow("customFormResponses", response, id))).select("*").single();
    if (result.error) throw new Error(sanitizeSupabaseError(result.error));
    return rowToCustomFormResponse(result.data);
  }

  if (process.env.VERCEL || process.env.NODE_ENV === "production") {
    throw new Error("Permanent form response storage is not configured.");
  }

  await updateDb((draft) => {
    draft.customFormResponses.unshift(response);
  });
  return response;
}

export async function createMemberProfileSubmission(input: {
  fullName: string;
  profileType?: Member["profileType"];
  phone?: string;
  /**
   * Kept apart from `phone` because they are frequently different numbers here,
   * and the follow-up team messages people on WhatsApp specifically -- see the
   * `whatsapp_manual` channel on the communication log this function writes.
   * `members` has no column for it, so it goes into the member's notes beside
   * the department and growth-group interests, which are recorded that way for
   * the same reason.
   */
  whatsapp?: string;
  email?: string;
  gender?: string;
  address?: string;
  location?: string;
  departmentInterest?: string;
  growthGroupInterest?: string;
  dateJoined?: string;
  baptismStatus?: string;
  serviceUnit?: string;
  emergencyContact?: string;
  notes?: string;
  /**
   * The anti-bot trap came back filled. The submission is still stored; this
   * only marks it for review and stops the outbound email. Discarding it was
   * how a real person's form disappeared while the page said it was saved.
   */
  flagged?: boolean;
}) {
  const db = await readDb();
  const email = (input.email || "").trim().toLowerCase();
  const phone = (input.phone || "").trim();
  const whatsapp = (input.whatsapp || "").trim();

  // Both numbers are checked against the roster. Matching on `phone` alone meant
  // somebody who filled in only the WhatsApp box always looked new, so a
  // returning member would quietly acquire a second record.
  const duplicate = findDuplicateMember(db.members, { email, phone, whatsapp });
  const now = new Date().toISOString();

  if (duplicate) {
    const message = `Possible duplicate public member profile submitted for ${input.fullName}. Please review existing member details before updating.`;
    const client = supabaseAdmin();
    if (client && isUuid(duplicate.id)) {
      const actionWrite = await client.from("follow_up_actions").insert(tenantRowForTable("follow_up_actions", directRecordRow("followUpActions", {
        targetType: "member",
        targetId: duplicate.id,
        actionType: "admin_note",
        message,
        status: "pending",
        createdAt: now
      })));
      if (actionWrite.error) reportWriteFailure("membership duplicate follow-up", actionWrite.error);
      const logWrite = await client.from("communication_logs").insert(tenantRowForTable("communication_logs", directRecordRow("communicationLogs", {
        targetType: "member",
        targetId: duplicate.id,
        channel: "whatsapp_manual",
        message,
        status: "draft",
        createdAt: now
      })));
      if (logWrite.error) reportWriteFailure("membership duplicate log", logWrite.error);
    } else if (!process.env.VERCEL && process.env.NODE_ENV !== "production") {
      await updateDb((draft) => {
        draft.followUpActions.unshift({
          id: randomUUID(),
          targetType: "member",
          targetId: duplicate.id,
          assignedTo: "",
          actionType: "admin_note",
          message,
          outcome: "",
          nextFollowUpDate: "",
          status: "pending",
          createdAt: now
        });
      });
    }
    // Deliberately no early return. A repeat submission used to collapse into
    // the existing member and leave the Members list unchanged, so the person
    // saw "submitted" and the church saw nothing new. The new row is stored,
    // marked as a possible duplicate, and staff merge it. A duplicate note on
    // two rows is recoverable; a vanished submission is not.
  }

  const id = randomUUID();
  const member: Member = {
    id,
    fullName: input.fullName,
    phone,
    email,
    gender: input.gender || "",
    address: input.address || "",
    location: input.location || input.address || "",
    departmentId: "",
    growthGroupId: "",
    dateJoined: input.dateJoined || "",
    membershipStatus: "pending_review",
    baptismStatus: input.baptismStatus || "",
    leadershipRole: "",
    serviceUnit: input.serviceUnit || "",
    emergencyContact: input.emergencyContact || "",
    notes: [
      `Profile type: ${input.profileType || "new_member"}`,
      // Ahead of the free-text note, so a number never scrolls out of sight
      // underneath a long one.
      whatsapp ? `WhatsApp: ${whatsapp}` : "",
      input.flagged ? "Flagged by the anti-bot check. Please verify before approving." : "",
      duplicate ? duplicateNote(duplicate.id, now.slice(0, 10)) : "",
      input.notes || "",
      input.departmentInterest ? `Department interest: ${input.departmentInterest}` : "",
      input.growthGroupInterest ? `Growth group interest: ${input.growthGroupInterest}` : ""
    ].filter(Boolean).join("\n"),
    isPublic: false,
    profileType: input.profileType || "new_member",
    possibleDuplicate: Boolean(duplicate),
    createdAt: now,
    updatedAt: now
  };

  const followUp: FollowUpAction = {
    id: randomUUID(),
    targetType: "member",
    targetId: id,
    assignedTo: "",
    actionType: "admin_note",
    message: "New member profile submitted. Please review, approve, and assign department or growth group if needed.",
    outcome: "",
    nextFollowUpDate: "",
    status: "pending",
    createdAt: now,
    updatedAt: now
  };

  const communication: CommunicationLog = {
    id: randomUUID(),
    targetType: "member",
    targetId: id,
    channel: "whatsapp_manual",
    message: `Hello ${input.fullName}, thank you for creating your MCC member profile. The church team will review it and follow up if needed.`,
    status: "draft",
    sentBy: "",
    sentAt: "",
    createdAt: now
  };

  const client = supabaseAdmin();
  if (client) {
    await mutateTableWithOptionalRetry("members", "create", undefined, directRecordRow("members", member, id), ["profile_type", "possible_duplicate"]);
    const actionWrite = await client.from("follow_up_actions").insert(tenantRowForTable("follow_up_actions", directRecordRow("followUpActions", followUp, followUp.id)));
    if (actionWrite.error) reportWriteFailure("membership follow-up", actionWrite.error);
    const logWrite = await client.from("communication_logs").insert(tenantRowForTable("communication_logs", directRecordRow("communicationLogs", communication, communication.id)));
    if (logWrite.error) reportWriteFailure("membership communication log", logWrite.error);
    // `duplicate` here means "matched an existing member", not "nothing was
    // saved". The row above exists. The route uses this only to skip a second
    // welcome email to somebody the church already knows.
    return { member, duplicate: Boolean(duplicate) };
  }

  if (process.env.VERCEL || process.env.NODE_ENV === "production") {
    throw new Error("Permanent member profile storage is not configured.");
  }

  await updateDb((draft) => {
    draft.members.unshift(member);
    draft.followUpActions.unshift(followUp);
    draft.communicationLogs.unshift(communication);
  });
  return { member, duplicate: Boolean(duplicate) };
}

export async function deleteRecord(collection: keyof Database, id: string) {
  // Same guard as saveDirectSupabaseRecord: members are soft-deleted only.
  if (collection === "members") {
    throw new Error("Members use soft delete. Move the member to Trash instead, then purge from Trash.");
  }

  const client = supabaseAdmin();
  if (!client) {
    const db = await readLocalDb();
    const value = db[collection];
    if (Array.isArray(value)) {
      // Cast through unknown: Database now also carries failedCollections
      // (string[]), so keyof-indexing widens the element union to include
      // string and the predicate no longer narrows on its own.
      (db[collection] as unknown as Array<{ id: string }>) = (value as unknown as Array<{ id: string }>).filter(
        (item) => item.id !== id
      );
      await writeLocalDb(db);
    }
    return readLocalDb();
  }

  const table = tableByCollection[String(collection)];
  if (!table) throw new Error("Unsupported collection.");
  const query = client.from(table).delete().eq("id", id);
  const result = tenantScopedTables.has(table) ? await query.eq("workspace_id", MOSAIC_WORKSPACE_ID) : await query;
  if (result.error) throw result.error;
  return readDb();
}

export async function recordAiChat(input: Omit<AiChatLog, "id" | "createdAt" | "adminResponse"> & { adminResponse?: string }) {
  const id = randomUUID();
  const createdAt = new Date().toISOString();
  const status = input.status || (input.routed ? "unread" : "answered");
  const row = tenantRowForTable("ai_chat_logs", {
    id,
    visitor_name: input.visitorName || "",
    visitor_contact: input.visitorContact || "",
    user_message: input.userMessage,
    bot_response: input.botResponse,
    status,
    needs_admin_review: status === "unread" || status === "read" || (input.routed && !input.answered),
    admin_notes: input.adminNotes || "",
    created_at: createdAt
  });

  const client = supabaseAdmin();
  if (client) {
    const result = await client.from("ai_chat_logs").insert(row);
    if (!result.error) return { ok: true };
    return { ok: false, error: sanitizeSupabaseError(result.error) };
  }

  if (process.env.VERCEL || process.env.NODE_ENV === "production") {
    return { ok: false, error: "AI chat logging is not configured." };
  }

  try {
    await updateDb((db) => {
      db.aiChatLogs.unshift({ id, createdAt, updatedAt: createdAt, ...input, status, adminResponse: input.adminResponse || "" });
    });
    return { ok: true };
  } catch {
    return { ok: false, error: "AI chat log could not be saved." };
  }
}

export async function createMediaAsset(asset: Omit<MediaAsset, "id" | "createdAt">) {
  const id = randomUUID();
  const createdAt = new Date().toISOString();
  const mediaAsset: MediaAsset = { id, createdAt, ...asset };
  const client = supabaseAdmin();
  if (client) {
    const richRow = tenantRowForTable("media_assets", {
      id,
      title: asset.name,
      file_name: asset.name,
      file_url: asset.url,
      file_type: asset.contentType,
      file_size: asset.size,
      storage_path: asset.path,
      visibility: asset.visibility || "admin_only",
      linked_table: asset.linkedTable || "media_library",
      linked_record_id: isUuid(asset.linkedRecordId) ? asset.linkedRecordId : null,
      uploaded_by: asset.uploadedBy || null,
      uploaded_at: createdAt,
      created_at: createdAt
    });
    const fallbackRow = tenantRowForTable("media_assets", {
      id,
      title: asset.name,
      file_url: asset.url,
      file_type: asset.contentType,
      uploaded_by: asset.uploadedBy || null,
      created_at: createdAt
    });
    const result = await client.from("media_assets").insert(richRow);
    // PostgREST reports a missing column on insert as PGRST204 ("Could not find
    // the 'x' column ... in the schema cache"), not as SQLSTATE 42703. Matching
    // only "does not exist" meant a deployment with the older table wrote the
    // storage object and then failed the insert.
    const missingColumn = result.error && (
      result.error.code === "PGRST204" ||
      /column .* does not exist|could not find the .* column|schema cache/i.test(result.error.message)
    );
    if (missingColumn) {
      const fallback = await client.from("media_assets").insert(fallbackRow);
      if (fallback.error) throw fallback.error;
      return mediaAsset;
    }
    if (result.error) throw result.error;
    const attachmentWrite = await client.from("mosaic_file_attachments").insert(withMosaicTenant({
      linked_table: asset.linkedTable || "media_library",
      linked_record_id: isUuid(asset.linkedRecordId) ? asset.linkedRecordId : null,
      file_name: asset.name,
      file_type: asset.contentType,
      mime_type: asset.contentType,
      file_size: asset.size,
      storage_path: asset.path,
      public_url: asset.url,
      visibility: asset.visibility || "admin_only",
      uploaded_by: asset.uploadedBy || null,
      uploaded_at: createdAt,
      status: "active"
    }));
    if (attachmentWrite.error) reportWriteFailure("media attachment mirror", attachmentWrite.error);
    return mediaAsset;
  }

  await updateDb((db) => {
    db.mediaAssets.unshift(mediaAsset);
  });
  return mediaAsset;
}

/**
 * The tables publicSnapshot actually reads.
 *
 * readPublicDb below fetches exactly these. The public pages used to call
 * readDb(), which fans out 29 selects, and then throw ~17 of those tables away
 * -- including the entire members table, so every visitor page load was
 * pulling the church's full member PII to render service times.
 */
async function readPublicTables() {
  const client = supabaseAdmin();
  if (!client) return null;
  try {
    const [sections, events, departments, resources, givingItems, biblePlan, attendanceSessions, customForms, paymentQrSettings, announcements, affirmations, businesses] =
      await Promise.all([
        scopedSelect(client, "site_sections").not("section_key", "like", "s3c:%").order("section_key"),
        scopedSelect(client, "events").order("event_date", { ascending: true }),
        scopedSelect(client, "departments").order("name"),
        scopedSelect(client, "resources").order("title"),
        scopedSelect(client, "giving_items").order("title"),
        scopedSelect(client, "bible_plan").order("created_at", { ascending: true }),
        scopedSelect(client, "attendance_sessions").order("event_date", { ascending: false }),
        scopedSelect(client, "custom_forms").order("created_at", { ascending: false }),
        scopedSelect(client, "payment_qr_settings").order("created_at", { ascending: false }),
        scopedSelect(client, "announcements").order("created_at", { ascending: false }),
        scopedSelect(client, "affirmations").order("week", { ascending: false }),
        scopedSelect(client, "businesses").order("name")
      ]);

    const allSections = safeData(sections).map((row) => rowToSection(row)).sort((a, b) => a.sortOrder - b.sortOrder);
    return {
      ...emptyDatabase(),
      connected: true,
      dataError: undefined,
      settings: settingsFromSections(allSections),
      siteSections: allSections.filter((section) => section.key !== "settings"),
      events: safeData(events).map((row) => rowToEvent(row)),
      departments: safeData(departments).map((row) => rowToDepartment(row)),
      resources: safeData(resources).map((row) => rowToResource(row)),
      givingItems: safeData(givingItems).map((row) => rowToGivingItem(row)),
      bibleReadings: safeData(biblePlan).map((row) => rowToBibleReading(row)),
      attendanceSessions: safeData(attendanceSessions).map((row) => rowToAttendanceSession(row)),
      customForms: safeData(customForms).map((row) => rowToCustomForm(row)),
      paymentQrSettings: safeData(paymentQrSettings).map((row) => rowToPaymentQrSetting(row)),
      announcements: safeData(announcements).map((row) => rowToAnnouncement(row)),
      affirmations: safeData(affirmations).map((row) => rowToAffirmation(row)),
      businesses: safeData(businesses).map((row) => rowToBusiness(row))
    } as Database;
  } catch {
    return null;
  }
}

/**
 * Database for the public pages: 12 selects instead of 29, and no member,
 * visitor, follow-up, attendance-record, communication-log or admin data at
 * all. Falls back to the full readDb only when Supabase is unavailable, so the
 * JSON-store path keeps working.
 */
/**
 * Read a single collection.
 *
 * The generic admin module endpoint used to call readDb() -- 29 selects -- and
 * then return exactly one of the results, discarding the other 28. This reads
 * only the table asked for.
 *
 * Returns null when Supabase is unavailable so the caller can fall back to the
 * whole-database path, which is the only thing the JSON store can do.
 */
export async function readCollection(collection: string): Promise<Record<string, unknown>[] | null> {
  const client = supabaseAdmin();
  if (!client) return null;
  const table = tableByCollection[collection];
  if (!table) return null;

  const orderByTable: Record<string, { column: string; ascending: boolean }> = {
    members: { column: "full_name", ascending: true },
    first_timers: { column: "created_at", ascending: false },
    follow_up_actions: { column: "created_at", ascending: false },
    attendance_sessions: { column: "event_date", ascending: false },
    attendance_records: { column: "scan_time", ascending: false },
    member_health_snapshots: { column: "generated_at", ascending: false },
    growth_groups: { column: "name", ascending: true },
    growth_group_attendance: { column: "meeting_date", ascending: false },
    department_reports: { column: "created_at", ascending: false },
    secretariat_report_cycles: { column: "created_at", ascending: false },
    meeting_minutes: { column: "created_at", ascending: false },
    church_tasks: { column: "created_at", ascending: false },
    custom_forms: { column: "created_at", ascending: false },
    custom_form_responses: { column: "submitted_at", ascending: false },
    payment_qr_settings: { column: "created_at", ascending: false }
  };

  const order = orderByTable[table];
  let query = scopedSelect(client, table);
  // Trashed members are excluded from every read path, same as readDb.
  if (table === "members") query = query.is("deleted_at", null);
  if (order) query = query.order(order.column, { ascending: order.ascending });

  const result = await query;
  if (result.error) throw result.error;
  return safeData(result);
}

/**
 * One published department, for the public join form.
 *
 * The client sends an id, never a name, so the row the church reads cannot be
 * spoofed from the browser. The rule mirrors publicSnapshot exactly: the mapped
 * status has to be published. Older rows carry both `status` and `is_public`
 * and they disagree, so checking only `is_public` could serve a department the
 * page itself hides.
 */
export async function readPublishedDepartment(id: string): Promise<Department | null> {
  const client = supabaseAdmin();
  if (!client) {
    const db = await readDb();
    return (
      db.departments.find(
        (department) =>
          department.id === id &&
          department.status === "published" &&
          Boolean(department.name.trim())
      ) || null
    );
  }

  // departments.id is a uuid in Supabase. A malformed id would otherwise reach
  // Postgres as 22P02 (invalid input syntax) instead of a clean "not found".
  if (!isUuid(id)) return null;

  const result = await scopedSelect(client, "departments")
    .eq("id", id)
    .eq("is_public", true)
    .maybeSingle();

  if (result.error) throw result.error;
  if (!result.data) return null;

  const department = rowToDepartment(result.data as Record<string, unknown>);
  return department.status === "published" && department.name.trim() ? department : null;
}

export async function readPublicDb(): Promise<Database> {
  const narrow = await readPublicTables();
  return narrow || readDb();
}

export function publicSnapshot(db: Database) {
  const publicDepartments = uniqueRows(
    db.departments.filter((item) => item.status === "published"),
    (department) => department.name
  );
  const publicEvents = db.events
    .filter((item) => item.status === "published" && (item.visibility || "public") === "public")
    .sort((a, b) => `${a.startsAt || a.date} ${a.time}`.localeCompare(`${b.startsAt || b.date} ${b.time}`));
  // Publishing a gathering is what puts it on the website -- no separate
  // per-row flag, and no settings pointer to keep in sync by hand.
  const activeAttendanceSessions = db.attendanceSessions.filter((item) => item.isActive);
  const publicPaymentQrSettings = db.paymentQrSettings.filter((item) =>
    item.isActive &&
    item.status !== "archived" &&
    (item.displayOnHomepage === true || item.status === "active" || item.isActive)
  );
  return {
    settings: db.settings,
    siteSections: db.siteSections.filter((item) => item.status === "published").sort((a, b) => a.sortOrder - b.sortOrder),
    events: publicEvents,
    departments: publicDepartments,
    resources: db.resources.filter((item) => item.status === "published"),
    businesses: db.businesses.filter((item) => item.status === "approved" && item.publicConsent),
    givingItems: db.givingItems.filter((item) => item.status === "published"),
    paymentQrSettings: publicPaymentQrSettings,
    announcements: db.announcements.filter((item) => item.status === "published" && item.audience === "public"),
    bibleReadings: db.bibleReadings.filter((item) => item.status === "published").slice(0, 7),
    affirmations: db.affirmations.filter((item) => item.status === "published"),
    customForms: db.customForms.filter((item) => item.visibility === "public" && item.status === "active"),
    attendanceSessions: activeAttendanceSessions
  };
}

export { applySavedItem };
export type { SavedItem };
