"use client";

import { FormEvent, useMemo, useState } from "react";
import { Plus, RefreshCw, Trash2 } from "lucide-react";
import { hasPermission, type PermissionKey, rolePermissions } from "@/lib/permissions";
import type { AdminRole, Database } from "@/lib/types";
import { applySavedItem } from "@/lib/savedItem";
import { formValues, type ActionPhase } from "@/lib/adminClient";
import { AttendancePanel } from "./attendance/AttendancePanel";
import { GeneratedQrCode, downloadQrImage } from "./GeneratedQrCode";
import { StatusBadge } from "./StatusBadge";
import { UploadField } from "./UploadField";
import { DataTable, type Column } from "./ui/DataTable";
import { Badge, type BadgeTone } from "./ui/Badge";

// "Members" deliberately absent: it has its own panel (components/members/) with
// metrics, cards, a spreadsheet view and Trash, and it must not offer the generic
// create/hard-delete CRUD this module provides.
export type ChurchOperationsTab =
  | "First-Timers"
  | "Follow-Up"
  | "Attendance"
  | "Member Health"
  | "Growth Groups"
  | "Department Reports"
  | "Secretariat Reports"
  | "Meeting Minutes"
  | "Tasks"
  | "Forms"
  | "Payment QR / Offering Flow"
  | "AI Insights"
  | "Role Permissions";

export const churchOperationsTabs: ChurchOperationsTab[] = [
  "First-Timers",
  "Follow-Up",
  "Attendance",
  "Member Health",
  "Growth Groups",
  "Department Reports",
  "Secretariat Reports",
  "Meeting Minutes",
  "Tasks",
  "Forms",
  "Payment QR / Offering Flow",
  "AI Insights",
  "Role Permissions"
];

type FieldConfig = {
  name: string;
  label: string;
  type?: string;
  textarea?: boolean;
  options?: string[];
  upload?: boolean;
  visibility?: "public" | "private" | "admin_only";
  /**
   * A picker over real records, for columns the database stores as UUIDs.
   * These were free-text boxes labelled "Assigned admin ID": typing a name got
   * a raw Postgres cast error, and nobody has a UUID to hand anyway.
   */
  pickFrom?: "admins" | "members" | "departments" | "growthGroups" | "firstTimers";
};

type ModuleConfig = {
  title: string;
  description: string;
  collection: keyof Database;
  permission: PermissionKey;
  createRecord: () => Record<string, unknown>;
  fields: FieldConfig[];
  getTitle: (row: Record<string, unknown>) => string;
  getStatus?: (row: Record<string, unknown>) => string;
};

const today = () => new Date().toISOString().slice(0, 10);
const now = () => new Date().toISOString();

const moduleConfigs: Record<Exclude<ChurchOperationsTab, "Attendance" | "Member Health" | "Forms" | "AI Insights" | "Role Permissions">, ModuleConfig> = {
  "First-Timers": {
    title: "First-Timers",
    description: "QR capture records and follow-up conversion status.",
    collection: "firstTimers",
    permission: "manage_first_timers",
    createRecord: () => ({ fullName: "New First Timer", phone: "", email: "", preferredContactMethod: "whatsapp", prayerRequest: "", departmentInterest: "", location: "", invitedBy: "", serviceDate: today(), followUpStatus: "new", assignedTo: "", followUpNotes: "", convertedMemberId: "", createdAt: now() }),
    fields: [
      { name: "fullName", label: "Full name" },
      { name: "phone", label: "Phone" },
      { name: "email", label: "Email", type: "email" },
      { name: "preferredContactMethod", label: "Preferred contact", options: ["whatsapp", "email", "phone", "none"] },
      { name: "departmentInterest", label: "Department interest" },
      { name: "location", label: "Location" },
      { name: "invitedBy", label: "Invited by" },
      { name: "serviceDate", label: "Service date", type: "date" },
      { name: "followUpStatus", label: "Follow-up status", options: ["new", "contacted", "invited_again", "joined", "inactive", "closed"] },
      { name: "assignedTo", label: "Assigned admin", pickFrom: "admins" },
      { name: "convertedMemberId", label: "Converted to member", pickFrom: "members" },
      { name: "prayerRequest", label: "Prayer request", textarea: true },
      { name: "followUpNotes", label: "Follow-up notes", textarea: true }
    ],
    getTitle: (row) => String(row.fullName || "First timer"),
    getStatus: (row) => String(row.followUpStatus || "new")
  },
  "Follow-Up": {
    title: "Follow-Up Actions",
    description: "Manual follow-up assignments, outcomes, and next dates.",
    collection: "followUpActions",
    permission: "manage_follow_up",
    createRecord: () => ({ targetType: "first_timer", targetId: "", assignedTo: "", actionType: "whatsapp", message: "", outcome: "", nextFollowUpDate: "", status: "pending", createdAt: now() }),
    fields: [
      { name: "targetType", label: "Target type", options: ["first_timer", "member", "growth_group_member"] },
      { name: "targetId", label: "Target person", pickFrom: "firstTimers" },
      { name: "assignedTo", label: "Assigned admin", pickFrom: "admins" },
      { name: "actionType", label: "Action type", options: ["call", "whatsapp", "email", "visit", "prayer", "admin_note"] },
      { name: "nextFollowUpDate", label: "Next follow-up date", type: "date" },
      { name: "status", label: "Status", options: ["pending", "completed", "overdue", "cancelled"] },
      { name: "message", label: "Message", textarea: true },
      { name: "outcome", label: "Outcome", textarea: true }
    ],
    getTitle: (row) => `${String(row.actionType || "Follow-up")} / ${String(row.targetType || "target")}`,
    getStatus: (row) => String(row.status || "pending")
  },
  "Growth Groups": {
    title: "Growth Groups",
    description: "Small group leaders, schedules, and member care structure.",
    collection: "growthGroups",
    permission: "manage_growth_groups",
    createRecord: () => ({ name: "New Growth Group", leaderId: "", meetingDay: "", meetingTime: "", location: "", description: "", isActive: true, createdAt: now() }),
    fields: [
      { name: "name", label: "Name" },
      { name: "leaderId", label: "Leader", pickFrom: "members" },
      { name: "meetingDay", label: "Meeting day" },
      { name: "meetingTime", label: "Meeting time" },
      { name: "location", label: "Location" },
      { name: "isActive", label: "Active", options: ["true", "false"] },
      { name: "description", label: "Description", textarea: true }
    ],
    getTitle: (row) => String(row.name || "Growth group"),
    getStatus: (row) => String(row.isActive) === "false" ? "hidden" : "published"
  },
  "Department Reports": {
    title: "Department Monthly Reports",
    description: "Department leader monthly reporting with secretariat review.",
    collection: "departmentReports",
    permission: "submit_department_reports",
    createRecord: () => ({ departmentName: "Department", reportingMonth: today().slice(0, 7), activitiesCompleted: "", attendanceParticipation: "", achievements: "", challenges: "", testimonies: "", needsSupport: "", plansNextMonth: "", tasksCompleted: "", pendingTasks: "", rawVoiceTranscript: "", aiStructuredSummary: "", status: "draft", createdAt: now() }),
    fields: [
      { name: "departmentId", label: "Department", pickFrom: "departments" },
      { name: "departmentName", label: "Department name" },
      { name: "reportingMonth", label: "Reporting month" },
      { name: "status", label: "Status", options: ["not_submitted", "draft", "submitted", "reviewed", "returned"] },
      { name: "activitiesCompleted", label: "Activities completed", textarea: true },
      { name: "attendanceParticipation", label: "Attendance / participation", textarea: true },
      { name: "achievements", label: "Achievements", textarea: true },
      { name: "challenges", label: "Challenges", textarea: true },
      { name: "testimonies", label: "Testimonies", textarea: true },
      { name: "needsSupport", label: "Needs / support", textarea: true },
      { name: "plansNextMonth", label: "Plans next month", textarea: true },
      { name: "tasksCompleted", label: "Tasks completed", textarea: true },
      { name: "pendingTasks", label: "Pending tasks", textarea: true },
      { name: "rawVoiceTranscript", label: "Raw voice transcript", textarea: true },
      { name: "aiStructuredSummary", label: "AI structured summary", textarea: true },
      { name: "fileUrl", label: "Attached file URL", upload: true, visibility: "admin_only" }
    ],
    getTitle: (row) => `${String(row.departmentName || "Department")} / ${String(row.reportingMonth || "Month")}`,
    getStatus: (row) => String(row.status || "draft")
  },
  "Secretariat Reports": {
    title: "Secretariat Report Cycles",
    description: "Track reporting cycles, due dates, submitted departments, and missing reports.",
    collection: "secretariatReportCycles",
    permission: "manage_secretariat_reports",
    createRecord: () => ({ title: "New Report Cycle", reportingMonth: today().slice(0, 7), dueDate: today(), status: "open", createdAt: now() }),
    fields: [
      { name: "title", label: "Title" },
      { name: "reportingMonth", label: "Reporting month" },
      { name: "dueDate", label: "Due date", type: "date" },
      { name: "status", label: "Status", options: ["open", "closed", "archived"] }
    ],
    getTitle: (row) => String(row.title || "Report cycle"),
    getStatus: (row) => String(row.status || "open")
  },
  "Meeting Minutes": {
    title: "Meeting Minutes",
    description: "Capture meeting decisions and action items for church leadership.",
    collection: "meetingMinutes",
    permission: "manage_meeting_minutes",
    createRecord: () => ({ meetingTitle: "New Meeting", meetingType: "Leaders Meeting", meetingDate: today(), attendees: "", agenda: "", discussions: "", resolutions: "", actionItems: "", rawTranscript: "", aiGeneratedMinutes: "", status: "draft", createdAt: now() }),
    fields: [
      { name: "meetingTitle", label: "Meeting title" },
      { name: "meetingType", label: "Meeting type" },
      { name: "meetingDate", label: "Meeting date", type: "date" },
      { name: "status", label: "Status", options: ["draft", "reviewed", "approved", "archived"] },
      { name: "attendees", label: "Attendees", textarea: true },
      { name: "agenda", label: "Agenda", textarea: true },
      { name: "discussions", label: "Discussions", textarea: true },
      { name: "resolutions", label: "Resolutions", textarea: true },
      { name: "actionItems", label: "Action items", textarea: true },
      { name: "rawTranscript", label: "Raw transcript", textarea: true },
      { name: "aiGeneratedMinutes", label: "AI generated minutes", textarea: true },
      { name: "fileUrl", label: "Attached file URL", upload: true, visibility: "admin_only" }
    ],
    getTitle: (row) => String(row.meetingTitle || "Meeting"),
    getStatus: (row) => String(row.status || "draft")
  },
  Tasks: {
    title: "Church Tasks",
    description: "Track ministry assignments from meetings, reports, and manual church work.",
    collection: "churchTasks",
    permission: "manage_church_tasks",
    createRecord: () => ({ title: "New Task", description: "", sourceType: "manual", sourceId: "", assignedTo: "", assignedDepartmentId: "", priority: "normal", dueDate: "", status: "pending", completionNotes: "", createdAt: now() }),
    fields: [
      { name: "title", label: "Title" },
      { name: "sourceType", label: "Source type", options: ["meeting", "department_report", "manual"] },
      { name: "assignedTo", label: "Assigned admin", pickFrom: "admins" },
      { name: "assignedDepartmentId", label: "Assigned department", pickFrom: "departments" },
      { name: "priority", label: "Priority", options: ["low", "normal", "high", "urgent"] },
      { name: "dueDate", label: "Due date", type: "date" },
      { name: "status", label: "Status", options: ["pending", "in_progress", "completed", "overdue", "cancelled"] },
      { name: "description", label: "Description", textarea: true },
      { name: "completionNotes", label: "Completion notes", textarea: true }
    ],
    getTitle: (row) => String(row.title || "Task"),
    getStatus: (row) => String(row.status || "pending")
  },
  "Payment QR / Offering Flow": {
    title: "Payment QR / Offering Flow",
    description: "Display approved Alipay/WeChat QR instructions only. No payment is processed or verified.",
    collection: "paymentQrSettings",
    permission: "manage_payment_qr",
    createRecord: () => ({ label: "New Payment QR", paymentMethod: "alipay", qrImageUrl: "", storagePath: "", instructions: "External QR display only. No payment is processed on this website.", isActive: false, displayOnHomepage: false, status: "inactive", createdAt: now() }),
    fields: [
      { name: "label", label: "Label" },
      { name: "paymentMethod", label: "Payment method", options: ["alipay", "wechat", "other"] },
      { name: "qrImageUrl", label: "QR image upload", upload: true, visibility: "public" },
      { name: "storagePath", label: "Storage path" },
      { name: "isActive", label: "Active", options: ["false", "true"] },
      { name: "displayOnHomepage", label: "Show on homepage", options: ["false", "true"] },
      { name: "status", label: "Status", options: ["active", "inactive", "archived"] },
      { name: "instructions", label: "Instructions", textarea: true }
    ],
    getTitle: (row) => String(row.label || "Payment QR"),
    getStatus: (row) => String(row.isActive) === "true" || row.isActive === true ? "published" : "draft"
  }
};

export function canSeeChurchOperationsTab(role: AdminRole, tab: ChurchOperationsTab) {
  if (tab === "Role Permissions") return hasPermission(role, "manage_admin_users");
  if (tab === "AI Insights") return hasPermission(role, "view_ai_insights");
  if (tab === "Attendance") return hasPermission(role, "view_attendance");
  if (tab === "Member Health") return hasPermission(role, "view_member_health");
  if (tab === "Forms") return hasPermission(role, "view_forms") || hasPermission(role, "view_form_responses");
  const config = moduleConfigs[tab as keyof typeof moduleConfigs];
  return config ? hasPermission(role, config.permission) : false;
}

export function ChurchOperationsPanel({ module, db, setDb, adminRole }: { module: ChurchOperationsTab; db: Database; setDb: (db: Database) => void; adminRole: AdminRole }) {
  const [notice, setNotice] = useState("");
  const [actions, setActions] = useState<Record<string, ActionPhase>>({});

  const canView = canSeeChurchOperationsTab(adminRole, module);
  const healthCounts = useMemo(() => ({
    green: db.memberHealthSnapshots.filter((item) => item.healthStatus === "green").length,
    yellow: db.memberHealthSnapshots.filter((item) => item.healthStatus === "yellow").length,
    red: db.memberHealthSnapshots.filter((item) => item.healthStatus === "red").length
  }), [db.memberHealthSnapshots]);

  if (!canView) {
    return <section className="glass-panel rounded-3xl p-5"><p className="font-semibold text-ink/70">This role does not have access to {module}.</p></section>;
  }

  async function saveRecord(collection: string, id: string | undefined, record: Record<string, unknown>, action: "create" | "update" | "delete" = id ? "update" : "create") {
    const key = `${collection}:${id || "new"}:${action}`;
    setActions((current) => ({ ...current, [key]: action === "delete" ? "deleting" : "saving" }));
    setNotice(action === "delete" ? "Deleting..." : "Saving...");
    try {
      const response = await fetch("/api/records", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ collection, action, id, record })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setNotice(data.error || (action === "delete" ? "Failed to delete." : "Failed to save."));
        setActions((current) => ({ ...current, [key]: "failed" }));
        return;
      }
      // The response is the saved row, not the whole database. Merge it in
      // place rather than replacing all of state -- see the Phase 5a note in
      // app/api/records/route.ts.
      if (data.saved) setDb(applySavedItem(db, data.saved));
      setNotice(action === "delete" ? "Deleted successfully." : "Saved successfully.");
      setActions((current) => ({ ...current, [key]: action === "delete" ? "deleted" : "saved" }));
    } catch {
      setNotice(action === "delete" ? "Failed to delete: network issue." : "Failed to save: network issue.");
      setActions((current) => ({ ...current, [key]: "failed" }));
    }
  }

  async function recalculateHealth() {
    setNotice("Saving...");
    const response = await fetch("/api/admin/member-health/recalculate", { method: "POST" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setNotice(data.error || "Failed to save: member health was not recalculated.");
      return;
    }
    // The route returns the snapshots it produced, not the whole database.
    if (Array.isArray(data.data)) {
      setDb({ ...db, memberHealthSnapshots: data.data as Database["memberHealthSnapshots"] });
    }
    setNotice("Saved successfully.");
  }

  if (module === "Attendance") {
    // The two generic CRUD forms that used to live here are gone. Generating a
    // gathering is one box and one button; the register below it is a real
    // read of the database rather than the last 20 rows readDb happened to
    // return.
    return <AttendancePanel role={adminRole} saveRecord={saveRecord} notice={notice} />;
  }

  if (module === "Member Health") {
    return (
      <section className="grid gap-5">
        {notice && <p className="rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-moss shadow-soft">{notice}</p>}
        <div className="glass-panel rounded-3xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold text-ink">Member Health</h2>
              <p className="mt-1 text-sm text-ink/65">Green: consistent. Yellow: irregular. Red: missed 3+ expected meetings or inactive.</p>
            </div>
            {hasPermission(adminRole, "manage_members") && (
              <button onClick={recalculateHealth} className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-2xl bg-ink px-5 py-3 font-semibold text-white">
                <RefreshCw size={17} aria-hidden="true" /> Recalculate
              </button>
            )}
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <Metric label="Green" value={healthCounts.green} />
            <Metric label="Yellow" value={healthCounts.yellow} />
            <Metric label="Red" value={healthCounts.red} />
          </div>
        </div>
        {/* Snapshots outlive their member when one is moved to Trash, so drop the
            orphans rather than rendering a bare UUID where a name should be. */}
        <ReadOnlyTable
          title="Members needing follow-up"
          noun="members"
          statusLabel="Health"
          metaLabel="Reason"
          tone={(status) => (status === "red" ? "danger" : status === "yellow" ? "warning" : "success")}
          rows={db.memberHealthSnapshots
            .filter((item) => item.healthStatus !== "green" && db.members.some((member) => member.id === item.memberId))
            .map((snapshot) => ({
              name: db.members.find((member) => member.id === snapshot.memberId)?.fullName || snapshot.memberId,
              status: snapshot.healthStatus,
              meta: `${snapshot.missedCount} missed / ${snapshot.reason}`
            }))}
        />
      </section>
    );
  }

  if (module === "Forms") {
    return (
      <section className="grid gap-5">
        {notice && <p className="rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-moss shadow-soft">{notice}</p>}
        <OperationList config={{
          title: "Central Forms",
          description: "Simple QR-ready forms with JSON field definitions.",
          collection: "customForms",
          permission: "manage_forms",
          createRecord: () => ({ title: "New Form", description: "", formType: "custom", schemaJson: JSON.stringify({ fields: [{ label: "Name", field_key: "name", field_type: "text", required: true }] }, null, 2), qrToken: crypto.randomUUID(), status: "draft", visibility: "public", createdAt: now() }),
          fields: [
            { name: "title", label: "Title" },
            { name: "description", label: "Description", textarea: true },
            { name: "formType", label: "Form type", options: ["membership", "first_timer", "event_registration", "questionnaire", "seminar", "magazine", "department_application", "volunteer", "prayer_request", "testimony", "custom"] },
            { name: "qrToken", label: "QR token" },
            { name: "status", label: "Status", options: ["draft", "active", "closed", "archived"] },
            { name: "visibility", label: "Visibility", options: ["public", "private", "internal"] },
            { name: "schemaJson", label: "Schema JSON", textarea: true }
          ],
          getTitle: (row) => String(row.title || "Form"),
          getStatus: (row) => String(row.status || "draft")
        }} db={db} saveRecord={saveRecord} actions={actions} />
        <ReadOnlyTable
          title="Form Responses"
          noun="responses"
          statusLabel="Contact"
          metaLabel="Submitted"
          rows={db.customFormResponses.map((response) => ({
            name: response.respondentName || "Anonymous",
            status: response.respondentEmail || response.respondentPhone || "No contact",
            meta: new Date(response.submittedAt).toLocaleString()
          }))}
        />
      </section>
    );
  }

  if (module === "AI Insights") {
    return (
      <section className="glass-panel rounded-3xl p-5">
        <h2 className="text-2xl font-bold text-ink">AI Leadership Insights</h2>
        <p className="mt-2 text-sm leading-6 text-ink/65">AI insights use the configured provider. Anthropic is active now; Gemini can be enabled later when a Google key is added.</p>
        <div className="mt-5 grid gap-3 md:grid-cols-3">
          <Metric label="Reports" value={db.departmentReports.length} />
          <Metric label="Open tasks" value={db.churchTasks.filter((task) => task.status === "pending" || task.status === "in_progress").length} />
          <Metric label="Health alerts" value={db.memberHealthSnapshots.filter((health) => health.healthStatus !== "green").length} />
        </div>
      </section>
    );
  }

  if (module === "Role Permissions") {
    return (
      <section className="glass-panel rounded-3xl p-5">
        <h2 className="text-2xl font-bold text-ink">Role Permissions</h2>
        <p className="mt-2 text-sm text-ink/65">Permission map is enforced by admin UI visibility and protected write APIs.</p>
        <div className="mt-5 grid gap-3">
          {Object.entries(rolePermissions).map(([role, permissions]) => (
            <div key={role} className="glass-inset rounded-2xl p-4">
              <p className="font-bold text-ink">{role.replaceAll("_", " ")}</p>
              <p className="mt-2 text-sm leading-6 text-ink/65">{permissions.join(", ") || "No permissions"}</p>
            </div>
          ))}
        </div>
      </section>
    );
  }

  const config = moduleConfigs[module as keyof typeof moduleConfigs];
  return (
    <section className="grid gap-4">
      {notice && <p className="rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-moss shadow-soft">{notice}</p>}
      <OperationList config={config} db={db} saveRecord={saveRecord} actions={actions} />
    </section>
  );
}

function OperationList({ config, db, saveRecord, actions }: { config: ModuleConfig; db: Database; saveRecord: (collection: string, id: string | undefined, record: Record<string, unknown>, action?: "create" | "update" | "delete") => Promise<void>; actions: Record<string, ActionPhase> }) {
  const rows = db[config.collection] as unknown as Array<Record<string, unknown>>;
  return (
    <section className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-ink">{config.title}</h2>
          <p className="mt-1 text-sm text-ink/65">{config.description}</p>
        </div>
        <button onClick={() => saveRecord(String(config.collection), undefined, config.createRecord(), "create")} className="focus-ring inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-ink px-5 py-3 font-semibold text-white transition-[opacity,transform] duration-200 active:scale-[0.96] sm:w-auto">
          <Plus size={17} aria-hidden="true" /> {actions[`${String(config.collection)}:new:create`] === "saving" ? "Saving..." : "Add"}
        </button>
      </div>
      {rows.length === 0 && <p className="rounded-3xl bg-white p-5 text-sm font-semibold text-ink/65 shadow-soft">No records yet.</p>}
      {rows.map((row) => (
        <form key={String(row.id)} onSubmit={(event) => {
          event.preventDefault();
          saveRecord(String(config.collection), String(row.id), formValues(event.currentTarget), "update");
        }} className="glass-panel rounded-3xl p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-xl font-bold text-ink">{config.getTitle(row)}</h3>
              {config.getStatus && <StatusBadge status={config.getStatus(row)} />}
            </div>
            <button type="button" onClick={() => saveRecord(String(config.collection), String(row.id), {}, "delete")} className="focus-ring inline-flex min-h-10 items-center gap-2 rounded-2xl border border-clay/25 px-4 py-2 text-sm font-bold text-clay">
              <Trash2 size={16} aria-hidden="true" /> {actions[`${String(config.collection)}:${String(row.id)}:delete`] === "deleting" ? "Deleting..." : "Delete"}
            </button>
          </div>
          <QrLinkTools collection={String(config.collection)} row={row} />
          <div className="grid gap-3 md:grid-cols-2">
            {config.fields.map((field) => <OperationField key={field.name} field={field} value={row[field.name]} collection={String(config.collection)} recordId={String(row.id || "")} db={db} />)}
          </div>
          <button className="focus-ring mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-2xl bg-moss px-5 py-3 font-semibold text-white sm:w-auto">
            {actions[`${String(config.collection)}:${String(row.id)}:update`] === "saving" ? "Saving..." : "Save"}
          </button>
        </form>
      ))}
    </section>
  );
}

function QrLinkTools({ collection, row }: { collection: string; row: Record<string, unknown> }) {
  const token = String(row.qrToken || "");
  if (!token || collection !== "customForms") return null;

  const formType = String(row.formType || "custom");
  const path = formType === "first_timer" ? `/first-timer/${token}` : `/forms/${token}`;
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const url = `${origin}${path}`;

  return (
    <div className="mb-4 grid gap-3 glass-inset rounded-2xl p-4 md:grid-cols-[180px_1fr]">
      <GeneratedQrCode value={url} label={`${String(row.title || "QR")} code`} />
      <div className="min-w-0">
        <p className="text-sm font-bold text-ink">Public QR link</p>
        <a className="mt-2 block break-all text-sm font-semibold text-moss" href={path} target="_blank" rel="noreferrer">{url}</a>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => navigator.clipboard?.writeText(url)} className="focus-ring rounded-full bg-white px-4 py-2 text-sm font-bold text-ink">Copy link</button>
          <button type="button" onClick={() => downloadQrImage(url, `${String(row.title || "mosaic-live").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-qr.png`)} className="focus-ring rounded-full bg-ink px-4 py-2 text-sm font-bold text-white">Download QR</button>
          <button type="button" onClick={() => window.print()} className="focus-ring rounded-full border border-moss/20 bg-white px-4 py-2 text-sm font-bold text-ink">Print QR</button>
        </div>
        {collection === "customForms" && formType === "first_timer" && (
          <p className="mt-3 text-xs font-semibold text-ink/60">To display this first-timer form on the homepage, copy this form ID into Settings as the homepage first-timer form ID and set the homepage toggle to true.</p>
        )}
      </div>
    </div>
  );
}

/** The choices behind a pickFrom field: real records, labelled by name. */
function pickerChoices(db: Database, source: NonNullable<FieldConfig["pickFrom"]>) {
  if (source === "admins") return db.admins.map((item) => ({ value: item.id, label: item.displayName || item.email }));
  if (source === "members") return db.members.map((item) => ({ value: item.id, label: item.fullName }));
  if (source === "departments") return db.departments.map((item) => ({ value: item.id, label: item.name }));
  if (source === "growthGroups") return db.growthGroups.map((item) => ({ value: item.id, label: item.name }));
  return db.firstTimers.map((item) => ({ value: item.id, label: item.fullName }));
}

function OperationField({ field, value, collection, recordId, db }: { field: FieldConfig; value: unknown; collection: string; recordId: string; db: Database }) {
  const defaultValue = field.name === "schemaJson" && typeof value === "object" && value !== null ? JSON.stringify(value, null, 2) : String(value ?? "");
  if (field.upload) {
    return <UploadField name={field.name} label={field.label} defaultValue={defaultValue} linkedTable={collection} linkedRecordId={recordId} visibility={field.visibility || "admin_only"} />;
  }
  if (field.pickFrom) {
    const choices = pickerChoices(db, field.pickFrom);
    return (
      <label className="mt-3 grid gap-1 text-sm font-semibold text-ink/70">
        {field.label}
        <select name={field.name} defaultValue={defaultValue} className="focus-ring rounded-2xl border border-moss/15 px-4 py-3 font-normal text-ink">
          <option value="">Not assigned</option>
          {/* A value already stored but no longer in the list (a deleted
              member, say) would otherwise be silently reset to blank on the
              next save. */}
          {defaultValue && !choices.some((choice) => choice.value === defaultValue) && (
            <option value={defaultValue}>Previously set (no longer listed)</option>
          )}
          {choices.map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}
        </select>
      </label>
    );
  }
  return (
    <label className={`mt-3 grid gap-1 text-sm font-semibold text-ink/70 ${field.textarea ? "md:col-span-2" : ""}`}>
      {field.label}
      {field.options ? (
        <select name={field.name} defaultValue={defaultValue} className="focus-ring rounded-2xl border border-moss/15 px-4 py-3 font-normal text-ink">
          {field.options.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
      ) : field.textarea ? (
        <textarea name={field.name} defaultValue={defaultValue} className="focus-ring min-h-24 rounded-2xl border border-moss/15 px-4 py-3 font-normal text-ink" />
      ) : (
        <input name={field.name} type={field.type || "text"} defaultValue={defaultValue} className="focus-ring rounded-2xl border border-moss/15 px-4 py-3 font-normal text-ink" />
      )}
    </label>
  );
}

/**
 * Despite the name this rendered stacked cards, not a table -- and both callers
 * hard-sliced their input (.slice(0,30) and .slice(0,20)) with nothing on
 * screen saying so, which is exactly the "records don't reflect the database"
 * complaint. It is now a real sortable, searchable, paginated table over the
 * full row set.
 */
function ReadOnlyTable({
  title,
  rows,
  noun = "records",
  statusLabel = "Status",
  metaLabel = "Detail",
  tone
}: {
  title: string;
  rows: Array<{ name: string; status: string; meta: string }>;
  noun?: string;
  statusLabel?: string;
  metaLabel?: string;
  tone?: (status: string) => BadgeTone;
}) {
  const columns: Array<Column<{ name: string; status: string; meta: string }>> = [
    { key: "name", label: "Name", width: "w-64" },
    {
      key: "status",
      label: statusLabel,
      render: tone ? (row) => <Badge tone={tone(row.status)}>{row.status}</Badge> : undefined
    },
    { key: "meta", label: metaLabel }
  ];

  return (
    <section className="grid gap-3">
      <h2 className="text-2xl font-bold text-ink">{title}</h2>
      <DataTable
        columns={columns}
        rows={rows}
        getRowId={(row) => `${row.name}-${row.meta}`}
        caption={`${title}. Click a column heading to sort.`}
        searchPlaceholder={`Filter ${noun}...`}
        noun={noun}
        pageSize={15}
      />
    </section>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="glass-inset rounded-2xl p-4">
      <p className="text-sm font-semibold text-moss">{label}</p>
      <p className="mt-2 text-3xl font-bold text-ink">{value}</p>
    </div>
  );
}
