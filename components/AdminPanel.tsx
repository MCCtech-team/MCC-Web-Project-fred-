"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Bot, Copy, ImageIcon, KeyRound, Plus, Save, Send, ShieldCheck, Trash2, Upload, UserPlus } from "lucide-react";
import type { AdminUser, DashboardCounts, Database, MediaAsset, MemberLookups, MessageTemplate } from "@/lib/types";
import { canManageRole, hasPermission } from "@/lib/permissions";
import { ChurchOperationsPanel, canSeeChurchOperationsTab, churchOperationsTabs, type ChurchOperationsTab } from "./ChurchOperationsPanel";
import { MembersPanel } from "./members/MembersPanel";
import { AdminSidebar } from "./AdminSidebar";
import { UploadField } from "./UploadField";
import { StatusBadge } from "./StatusBadge";

type ActionPhase = "idle" | "saving" | "saved" | "failed" | "deleting" | "deleted";

const kbCategories = ["services", "visiting", "departments", "giving", "events", "bible_plan", "resources", "prayer", "contact", "general"];
const adminRoleOptions = ["admin", "super_admin", "pastor", "technical_admin", "secretariat", "follow_up_unit", "department_leader", "growth_group_leader", "finance_admin", "media_admin", "general_admin"];

type Tab =
  | "Overview"
  | "Members"
  | "Site Content"
  | "Events"
  | "Departments"
  | "Bible Plan"
  | "Resources"
  | "Giving"
  | "Visitors"
  | "Message Templates"
  | "Media Library"
  | "AI Monitoring"
  | "Admin Users"
  | "Settings"
  | ChurchOperationsTab;

const tabs: Tab[] = [
  "Overview",
  "Members",
  "Site Content",
  "Events",
  "Departments",
  "Bible Plan",
  "Resources",
  "Giving",
  "Visitors",
  "Message Templates",
  "Media Library",
  "AI Monitoring",
  "Admin Users",
  "Settings",
  ...churchOperationsTabs
];

// "Members" sits second inside the Dashboard group so it renders immediately after
// "Overview" with no group heading between the two buttons.
const tabGroups: Array<{ label: string; tabs: Tab[] }> = [
  { label: "Dashboard", tabs: ["Overview", "Members"] },
  { label: "Public Content", tabs: ["Site Content", "Events", "Departments", "Bible Plan", "Resources", "Giving", "Media Library"] },
  { label: "People & Care", tabs: ["First-Timers", "Follow-Up", "Attendance", "Member Health", "Growth Groups", "Visitors", "Message Templates"] },
  { label: "Operations", tabs: ["Department Reports", "Secretariat Reports", "Meeting Minutes", "Tasks", "Forms", "Payment QR / Offering Flow"] },
  { label: "AI", tabs: ["AI Monitoring", "AI Insights"] },
  { label: "System", tabs: ["Admin Users", "Settings", "Role Permissions"] }
];

const emptyCounts: DashboardCounts = {
  events: null,
  departments: null,
  newVisitors: null,
  unreadAi: null,
  admins: null,
  connected: false,
  note: "Not connected"
};

export function AdminPanel({ initialDb, initialCounts = emptyCounts, adminName, adminRole }: { initialDb: Database; initialCounts?: DashboardCounts; adminName: string; adminRole: AdminUser["role"] }) {
  const [db, setDb] = useState(initialDb);
  const [dashboardCounts] = useState(initialCounts);
  const [activeTab, setActiveTab] = useState<Tab>("Overview");
  const [aiPrompt, setAiPrompt] = useState("Draft a warm Sunday service reminder for approved church channels.");
  const [aiDraft, setAiDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const [actionStates, setActionStates] = useState<Record<string, ActionPhase>>({});
  const [kbCategory, setKbCategory] = useState("all");
  const [kbSearch, setKbSearch] = useState("");
  const [chatFilter, setChatFilter] = useState("unread");
  const canManageAdmins = canManageRole(adminRole);
  const canManageMembers = hasPermission(adminRole, "manage_members");

  const stats = useMemo<Array<[string, number | null]>>(
    () => [
      ["Events", dashboardCounts.events],
      ["Departments", dashboardCounts.departments],
      ["New visitors", dashboardCounts.newVisitors],
      ["Unread AI", dashboardCounts.unreadAi],
      ["Admins", dashboardCounts.admins]
    ],
    [dashboardCounts]
  );
  const operationsStats = useMemo<Array<[string, number | null | undefined]>>(
    () => [
      ["Members", dashboardCounts.members],
      ["Active members", dashboardCounts.activeMembers],
      ["First-timers this month", dashboardCounts.firstTimersThisMonth],
      ["Pending follow-ups", dashboardCounts.pendingFollowUps],
      ["Attendance this week", dashboardCounts.attendanceThisWeek],
      ["Health green", dashboardCounts.healthGreen],
      ["Health yellow", dashboardCounts.healthYellow],
      ["Health red", dashboardCounts.healthRed],
      ["Reports submitted", dashboardCounts.submittedDepartmentReports],
      ["Missing reports", dashboardCounts.missingDepartmentReports],
      ["Open tasks", dashboardCounts.openTasks],
      ["Overdue tasks", dashboardCounts.overdueTasks],
      ["Active forms", dashboardCounts.activeForms],
      ["Attendance sessions", dashboardCounts.attendanceSessions]
    ],
    [dashboardCounts]
  );
  // Department / growth-group names for the members panel, taken from the snapshot
  // already in state rather than fetched again.
  const memberLookups = useMemo<MemberLookups>(
    () => ({
      departments: db.departments.map((department) => ({ id: department.id, name: department.name })),
      growthGroups: db.growthGroups.map((group) => ({ id: group.id, name: group.name }))
    }),
    [db.departments, db.growthGroups]
  );

  const filteredKnowledge = useMemo(() => {
    const query = kbSearch.trim().toLowerCase();
    return db.aiKnowledgeBase.filter((item) => {
      const categoryMatch = kbCategory === "all" || item.category === kbCategory;
      const queryMatch = !query || `${item.question} ${item.answer} ${item.category} ${item.keywords}`.toLowerCase().includes(query);
      return categoryMatch && queryMatch;
    });
  }, [db.aiKnowledgeBase, kbCategory, kbSearch]);

  const filteredChatLogs = useMemo(() => {
    if (chatFilter === "all") return db.aiChatLogs;
    if (chatFilter === "archived") return db.aiChatLogs.filter((log) => log.status === "archived" || log.status === "closed");
    return db.aiChatLogs.filter((log) => log.status === chatFilter || (chatFilter === "unread" && log.status === "routed"));
  }, [chatFilter, db.aiChatLogs]);

  function actionKey(kind: "save" | "delete" | "create" | "upload", collection: string, id?: string) {
    return `${kind}:${collection}:${id || "new"}`;
  }

  function setActionPhase(key: string, phase: ActionPhase) {
    setActionStates((current) => ({ ...current, [key]: phase }));
  }

  function clearActionPhaseSoon(key: string) {
    window.setTimeout(() => {
      setActionStates((current) => {
        const next = { ...current };
        delete next[key];
        return next;
      });
    }, 2200);
  }

  function getActionPhase(kind: "save" | "delete" | "create" | "upload", collection: string, id?: string) {
    return actionStates[actionKey(kind, collection, id)] || "idle";
  }

  async function adminAi(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setNotice("Saving...");
    const response = await fetch("/api/admin-ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: aiPrompt })
    });
    const data = await response.json();
    setAiDraft(data.draft || data.error || "No draft returned.");
    setNotice(response.ok ? "Draft generated." : `Failed to save: ${data.error || "Unable to generate draft."}`);
    setLoading(false);
  }

  async function saveRecord(collection: string, id: string | undefined, record: Record<string, unknown>, action: "create" | "update" | "delete" = id ? "update" : "create", keyOverride?: string) {
    const key = keyOverride || actionKey(action === "delete" ? "delete" : action === "create" ? "create" : "save", collection, id);
    const pendingPhase = action === "delete" ? "deleting" : "saving";
    setNotice(action === "delete" ? "Deleting..." : "Saving...");
    setActionPhase(key, pendingPhase);
    try {
      const response = await fetch("/api/records", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ collection, action, id, record })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const message = action === "delete" ? data.error || "Failed to delete: unable to persist changes." : data.error || "Failed to save: unable to persist changes.";
        setNotice(message);
        setActionPhase(key, "failed");
        clearActionPhaseSoon(key);
        return;
      }
      if (data.db) setDb(data.db);
      const message = action === "delete" ? "Deleted successfully." : "Saved successfully.";
      setNotice(message);
      setActionPhase(key, action === "delete" ? "deleted" : "saved");
      clearActionPhaseSoon(key);
    } catch {
      const message = action === "delete" ? "Failed to delete: network connection issue." : "Failed to save: network connection issue.";
      setNotice(message);
      setActionPhase(key, "failed");
      clearActionPhaseSoon(key);
    }
  }

  async function saveForm(event: FormEvent<HTMLFormElement>, collection: string, id?: string, transform?: (values: Record<string, string>) => Record<string, unknown>) {
    event.preventDefault();
    const values = formValues(event.currentTarget);
    await saveRecord(collection, id, transform ? transform(values) : values, id ? "update" : "create", actionKey("save", collection, id));
  }

  async function createAdmin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("Saving...");
    const key = actionKey("create", "adminUsers");
    setActionPhase(key, "saving");
    const values = formValues(event.currentTarget);
    const response = await fetch("/api/admin-users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values)
    });
    const data = await response.json();
    if (!response.ok) {
      setNotice(data.error || "Failed to save: unable to create admin.");
      setActionPhase(key, "failed");
      clearActionPhaseSoon(key);
      return;
    }
    setDb((current) => ({ ...current, admins: [data.admin, ...current.admins] }));
    event.currentTarget.reset();
    setNotice("Saved successfully.");
    setActionPhase(key, "saved");
    clearActionPhaseSoon(key);
  }

  async function updateAdmin(id: string, record: Record<string, unknown>) {
    const key = actionKey("save", "adminUsers", id);
    setNotice("Saving...");
    setActionPhase(key, "saving");
    const response = await fetch("/api/admin-users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...record })
    });
    const data = await response.json();
    if (!response.ok) {
      setNotice(data.error || "Failed to save: unable to update admin.");
      setActionPhase(key, "failed");
      clearActionPhaseSoon(key);
      return;
    }
    setDb((current) => ({ ...current, admins: current.admins.map((admin) => (admin.id === data.admin.id ? data.admin : admin)) }));
    setNotice("Saved successfully.");
    setActionPhase(key, "saved");
    clearActionPhaseSoon(key);
  }

  async function uploadMedia(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const key = actionKey("upload", "mediaAssets");
    setNotice("Saving...");
    setActionPhase(key, "saving");
    const formData = new FormData(event.currentTarget);
    const response = await fetch("/api/media", { method: "POST", body: formData });
    const data = await response.json();
    if (!response.ok) {
      setNotice(data.error || "Failed to save: upload failed.");
      setActionPhase(key, "failed");
      clearActionPhaseSoon(key);
      return;
    }
    setDb((current) => ({ ...current, mediaAssets: [data.asset as MediaAsset, ...current.mediaAssets] }));
    event.currentTarget.reset();
    setNotice("Saved successfully.");
    setActionPhase(key, "saved");
    clearActionPhaseSoon(key);
  }

  async function copyText(value: string) {
    await navigator.clipboard?.writeText(value);
    setNotice("Copied.");
  }

  const firstTemplate = db.messageTemplates[0];

  // Which tabs this admin may see. Unchanged from when this lived inline in the
  // nav: "Members" is no longer a church-ops tab, so it needs its own gate —
  // without one it would be visible to every role.
  const visibleGroups = tabGroups
    .map((group) => ({
      label: group.label,
      tabs: group.tabs.filter((tab) =>
        tabs.includes(tab)
        && (tab !== "Members" || canManageMembers)
        && (!churchOperationsTabs.includes(tab as ChurchOperationsTab) || canSeeChurchOperationsTab(adminRole, tab as ChurchOperationsTab)))
    }))
    .filter((group) => group.tabs.length > 0);

  return (
    <main className="min-h-screen bg-cloud">
      <header className="border-b border-moss/10 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-5 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-clay">Mosaic Live Admin</p>
            <h1 className="text-3xl font-bold text-ink">Operations center</h1>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-2 rounded-full bg-moss/10 px-4 py-2 font-semibold text-moss">
              <ShieldCheck size={17} aria-hidden="true" /> {adminName} / {adminRole.replace("_", " ")}
            </span>
            <a className="focus-ring inline-flex items-center gap-2 rounded-full border border-moss/20 px-4 py-2 font-semibold text-ink" href="/admin/change-password">
              <KeyRound size={16} aria-hidden="true" /> Password
            </a>
            <form action="/api/auth/logout" method="post">
              <button className="focus-ring rounded-full border border-moss/20 px-4 py-2 font-semibold text-ink">Sign out</button>
            </form>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 px-5 py-8 lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start">
        <AdminSidebar groups={visibleGroups} activeTab={activeTab} onSelect={(tab) => setActiveTab(tab as Tab)} />

        <div className="grid min-w-0 gap-6">
        {/* The panel used to render a fictional demo dataset whenever the
            database could not be read, with no indication. Now it says so. */}
        {db.connected === false && (
          <div role="alert" className="rounded-2xl border-2 border-wine bg-wine/5 px-4 py-3 shadow-soft">
            <p className="text-sm font-black uppercase tracking-[0.14em] text-wine">Database unavailable</p>
            <p className="font-sans-ui mt-1 text-sm leading-6 text-ink">
              The lists below are empty because the church database could not be read, not because there are no records.
              Do not add or edit anything until this clears.
              {db.dataError ? ` (${db.dataError})` : ""}
            </p>
          </div>
        )}

        {notice && <p className="rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-moss shadow-soft">{notice}</p>}

        {activeTab === "Overview" && (
          <>
            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {stats.map(([label, value]) => (
                <div key={label} className="min-w-0 rounded-3xl bg-white p-5 shadow-soft">
                  <p className="text-sm font-semibold text-moss">{label}</p>
                  <p className="mt-2 font-sans-ui text-3xl font-bold tabular-nums text-ink">{formatMetricValue(value)}</p>
                </div>
              ))}
            </section>
            <section className="rounded-3xl bg-white p-5 shadow-soft">
              <h2 className="text-2xl font-bold text-ink">Church operations metrics</h2>
              <p className="mt-1 text-sm text-ink/65">Live Supabase counts where available. Missing tables show neutral values, never fake numbers.</p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {operationsStats.map(([label, value]) => (
                  <div key={label} className="min-w-0 rounded-2xl bg-cloud p-4">
                    <p className="text-sm font-semibold text-moss">{label}</p>
                    <p className="mt-2 font-sans-ui text-2xl font-bold tabular-nums text-ink">{formatMetricValue(value ?? null)}</p>
                  </div>
                ))}
              </div>
            </section>
            <section className="rounded-3xl bg-white p-5 shadow-soft">
              <div className="mb-4 flex items-center gap-3">
                <Bot className="text-moss" aria-hidden="true" />
                <div>
                  <h2 className="text-2xl font-bold">Admin AI assistant</h2>
                  <p className="text-sm text-ink/65">Drafts only. Admin approval still controls publishing and sending.</p>
                </div>
              </div>
              <form onSubmit={adminAi} className="grid gap-3">
                <textarea className="focus-ring min-h-28 rounded-2xl border border-moss/15 px-4 py-3" value={aiPrompt} onChange={(event) => setAiPrompt(event.target.value)} />
                <button className="focus-ring inline-flex items-center justify-center gap-2 rounded-2xl bg-ink px-5 py-3 font-semibold text-white">
                  <Send size={18} aria-hidden="true" /> {loading ? "Drafting..." : "Generate draft"}
                </button>
              </form>
              {aiDraft && <pre className="mt-4 whitespace-pre-wrap rounded-2xl bg-cloud p-4 text-sm leading-6 text-ink">{aiDraft}</pre>}
            </section>
          </>
        )}

        {activeTab === "Members" && (
          canManageMembers ? (
            <MembersPanel canManage={canManageMembers} initialMembers={db.members} lookups={memberLookups} />
          ) : (
            <section className="rounded-3xl bg-white p-5 shadow-soft">
              <p className="font-semibold text-ink/70">This role does not have access to Members.</p>
            </section>
          )
        )}

        {activeTab === "Site Content" && (
          <section className="grid gap-4">
            {db.siteSections.map((section) => (
              <form
                key={section.id}
                onSubmit={(event) =>
                  saveForm(event, "siteSections", section.id, (values) => ({
                    title: values.title,
                    subtitle: values.subtitle,
                    body: values.body,
                    status: values.status,
                    sortOrder: Number(values.sortOrder || section.sortOrder),
                    metadata: {
                      ...section.metadata,
                      aiPrompt: values.aiPrompt,
                      buttonLabel: values.buttonLabel,
                      buttonHref: values.buttonHref,
                      secondaryButtonLabel: values.secondaryButtonLabel,
                      secondaryButtonHref: values.secondaryButtonHref,
                      tertiaryButtonLabel: values.tertiaryButtonLabel,
                      tertiaryButtonHref: values.tertiaryButtonHref,
                      imageUrl: values.imageUrl,
                      sortOrder: Number(values.sortOrder || section.sortOrder)
                    }
                  }))
                }
                className="rounded-3xl bg-white p-5 shadow-soft"
              >
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-clay">{section.key.replace("_", " / ")}</p>
                <div className="grid gap-3 md:grid-cols-2">
                  <Field name="title" label="Title" defaultValue={section.title} />
                  <Field name="subtitle" label="Subtitle" defaultValue={section.subtitle} />
                </div>
                <TextArea name="body" label="Body" defaultValue={section.body} />
                <div className="grid gap-3 md:grid-cols-2">
                  <Field name="buttonLabel" label="Primary button label" defaultValue={String(section.metadata?.buttonLabel || "")} />
                  <Field name="buttonHref" label="Primary button action/link" defaultValue={String(section.metadata?.buttonHref || "")} />
                  <Field name="secondaryButtonLabel" label="Second button label" defaultValue={String(section.metadata?.secondaryButtonLabel || "")} />
                  <Field name="secondaryButtonHref" label="Second button action/link" defaultValue={String(section.metadata?.secondaryButtonHref || "")} />
                  <Field name="tertiaryButtonLabel" label="Third button label" defaultValue={String(section.metadata?.tertiaryButtonLabel || "")} />
                  <Field name="tertiaryButtonHref" label="Third button action/link" defaultValue={String(section.metadata?.tertiaryButtonHref || "")} />
                  <Field name="imageUrl" label="Image/media URL" defaultValue={String(section.metadata?.imageUrl || "")} />
                  <Field name="aiPrompt" label="AI chat intro/copy" defaultValue={String(section.metadata?.aiPrompt || "")} />
                  <Field name="sortOrder" label="Sort order" defaultValue={String(section.sortOrder)} type="number" />
                  <StatusSelect defaultValue={section.status} />
                </div>
                <SaveButton phase={getActionPhase("save", "siteSections", section.id)} />
              </form>
            ))}
          </section>
        )}

        {activeTab === "Events" && (
          <EditableList title="Events and yearly calendar" onCreate={() => saveRecord("events", undefined, { title: "New Event", description: "", date: new Date().toISOString().slice(0, 10), time: "", startsAt: "", endsAt: "", location: "", category: "Church", eventType: "service", visibility: "public", displayOnHomepage: false, recurrence: "none", recurrenceRule: "", imageUrl: "", status: "draft", reminder: "" })} phase={getActionPhase("create", "events")}>
            {db.events.map((event) => (
              <form key={event.id} onSubmit={(submitEvent) => saveForm(submitEvent, "events", event.id)} className="rounded-3xl bg-white p-5 shadow-soft">
                <FormHeader title={event.title} status={event.status} deletePhase={getActionPhase("delete", "events", event.id)} onDelete={() => saveRecord("events", event.id, {}, "delete", actionKey("delete", "events", event.id))} />
                <Field name="title" label="Title" defaultValue={event.title} />
                <TextArea name="description" label="Description" defaultValue={event.description} />
                <div className="grid gap-3 md:grid-cols-4">
                  <Field name="date" label="Date" defaultValue={event.date} type="date" />
                  <Field name="time" label="Time" defaultValue={event.time} />
                  <Field name="category" label="Category" defaultValue={event.category} />
                  <Select name="recurrence" label="Recurring" defaultValue={event.recurrence} options={["none", "weekly", "monthly", "yearly"]} />
                </div>
                <div className="grid gap-3 md:grid-cols-4">
                  <Field name="startsAt" label="Starts at" defaultValue={event.startsAt || ""} />
                  <Field name="endsAt" label="Ends at" defaultValue={event.endsAt || ""} />
                  <Select name="visibility" label="Visibility" defaultValue={event.visibility || "public"} options={["public", "private", "admin_only"]} />
                  <Select name="displayOnHomepage" label="Show on homepage" defaultValue={String(event.displayOnHomepage || false)} options={["false", "true"]} />
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <Field name="eventType" label="Event type" defaultValue={event.eventType || event.category} />
                  <Field name="recurrenceRule" label="Recurrence rule" defaultValue={event.recurrenceRule || ""} />
                </div>
                <Field name="location" label="Location" defaultValue={event.location} />
                <UploadField name="imageUrl" label="Event image/flyer upload" defaultValue={event.imageUrl || ""} linkedTable="events" linkedRecordId={event.id} visibility="public" />
                <Field name="reminder" label="Reminder notes" defaultValue={event.reminder} />
                <StatusSelect defaultValue={event.status} />
                <SaveButton phase={getActionPhase("save", "events", event.id)} />
              </form>
            ))}
          </EditableList>
        )}

        {activeTab === "Departments" && (
          <EditableList title="Departments" onCreate={() => saveRecord("departments", undefined, { name: "New Department", leader: "Leader pending", purpose: "", meetingSchedule: "", imageUrl: "", status: "draft" })} phase={getActionPhase("create", "departments")}>
            {db.departments.map((department) => (
              <form key={department.id} onSubmit={(event) => saveForm(event, "departments", department.id)} className="rounded-3xl bg-white p-5 shadow-soft">
                <FormHeader title={department.name} status={department.status} deletePhase={getActionPhase("delete", "departments", department.id)} onDelete={() => saveRecord("departments", department.id, {}, "delete", actionKey("delete", "departments", department.id))} />
                <Field name="name" label="Name" defaultValue={department.name} />
                <Field name="leader" label="Leader" defaultValue={department.leader} />
                <TextArea name="purpose" label="Purpose" defaultValue={department.purpose} />
                <Field name="meetingSchedule" label="Meeting schedule" defaultValue={department.meetingSchedule} />
                <UploadField name="imageUrl" label="Department image upload" defaultValue={department.imageUrl || ""} linkedTable="departments" linkedRecordId={department.id} visibility="public" />
                <StatusSelect defaultValue={department.status} />
                <SaveButton phase={getActionPhase("save", "departments", department.id)} />
              </form>
            ))}
          </EditableList>
        )}

        {activeTab === "Bible Plan" && (
          <EditableList title="Bible Plan" onCreate={() => saveRecord("bibleReadings", undefined, { title: "New Bible Plan", day: db.bibleReadings.length + 1, date: "", readings: "", reflection: "", monthlyTheme: "", weeklyAffirmation: "", prayerFocus: "", actionStep: "", status: "draft" })} phase={getActionPhase("create", "bibleReadings")}>
            {db.bibleReadings.map((reading) => (
              <form key={reading.id} onSubmit={(event) => saveForm(event, "bibleReadings", reading.id, (values) => ({ ...values, day: Number(values.day || reading.day) }))} className="rounded-3xl bg-white p-5 shadow-soft">
                <FormHeader title={reading.title} status={reading.status} deletePhase={getActionPhase("delete", "bibleReadings", reading.id)} onDelete={() => saveRecord("bibleReadings", reading.id, {}, "delete", actionKey("delete", "bibleReadings", reading.id))} />
                <div className="grid gap-3 md:grid-cols-3">
                  <Field name="title" label="Title" defaultValue={reading.title} />
                  <Field name="day" label="Day" defaultValue={String(reading.day)} type="number" />
                  <Field name="date" label="Date" defaultValue={reading.date} type="date" />
                </div>
                <TextArea name="readings" label="Reading text" defaultValue={reading.readings} />
                <TextArea name="reflection" label="Reflection" defaultValue={reading.reflection} />
                <div className="grid gap-3 md:grid-cols-2">
                  <Field name="monthlyTheme" label="Monthly theme" defaultValue={reading.monthlyTheme} />
                  <Field name="weeklyAffirmation" label="Weekly affirmation" defaultValue={reading.weeklyAffirmation} />
                  <Field name="prayerFocus" label="Prayer focus" defaultValue={reading.prayerFocus} />
                  <Field name="actionStep" label="Action step" defaultValue={reading.actionStep} />
                </div>
                <StatusSelect defaultValue={reading.status} />
                <SaveButton phase={getActionPhase("save", "bibleReadings", reading.id)} />
              </form>
            ))}
          </EditableList>
        )}

        {activeTab === "Resources" && (
            <EditableList title="Resources" onCreate={() => saveRecord("resources", undefined, { title: "New Resource", type: "document", accessType: "public", description: "", url: "", fileUrl: "", imageUrl: "", status: "draft" })} phase={getActionPhase("create", "resources")}>
            {db.resources.map((resource) => (
              <form key={resource.id} onSubmit={(event) => saveForm(event, "resources", resource.id)} className="rounded-3xl bg-white p-5 shadow-soft">
                <FormHeader title={resource.title} status={resource.status} deletePhase={getActionPhase("delete", "resources", resource.id)} onDelete={() => saveRecord("resources", resource.id, {}, "delete", actionKey("delete", "resources", resource.id))} />
                <Field name="title" label="Title" defaultValue={resource.title} />
                <div className="grid gap-3 md:grid-cols-2">
                  <Select name="type" label="Type" defaultValue={resource.type} options={["document", "book", "sermon", "bible_study", "department", "leadership"]} />
                  <Select name="accessType" label="Access" defaultValue={resource.accessType} options={["public", "free", "external_payment", "restricted"]} />
                </div>
                <Field name="url" label="External link URL" defaultValue={resource.url || ""} />
                <UploadField name="fileUrl" label="Resource file upload" defaultValue={resource.fileUrl || ""} linkedTable="resources" linkedRecordId={resource.id} visibility={resource.status === "published" ? "public" : "admin_only"} />
                <UploadField name="imageUrl" label="Resource image upload" defaultValue={resource.imageUrl || ""} linkedTable="resources" linkedRecordId={resource.id} visibility={resource.status === "published" ? "public" : "admin_only"} />
                <TextArea name="description" label="Description" defaultValue={resource.description} />
                <StatusSelect defaultValue={resource.status} />
                <SaveButton phase={getActionPhase("save", "resources", resource.id)} />
              </form>
            ))}
          </EditableList>
        )}

        {activeTab === "Giving" && (
          <EditableList title="Giving" onCreate={() => saveRecord("givingItems", undefined, { label: "New Giving Item", purpose: "", instructions: "External payment instruction only. No payment is processed inside Mosaic Live.", imageHint: "", qrUrl: "", status: "draft" })} phase={getActionPhase("create", "givingItems")}>
            <p className="rounded-2xl bg-white p-4 text-sm font-semibold leading-6 text-ink/70 shadow-soft">
              Disclaimer: Mosaic Live displays giving instructions only. No payment is processed inside the platform.
            </p>
            {db.givingItems.map((item) => (
              <form key={item.id} onSubmit={(event) => saveForm(event, "givingItems", item.id)} className="rounded-3xl bg-white p-5 shadow-soft">
                <FormHeader title={item.label} status={item.status} deletePhase={getActionPhase("delete", "givingItems", item.id)} onDelete={() => saveRecord("givingItems", item.id, {}, "delete", actionKey("delete", "givingItems", item.id))} />
                <Field name="label" label="Label" defaultValue={item.label} />
                <Field name="purpose" label="Purpose" defaultValue={item.purpose} />
                <TextArea name="instructions" label="External payment instructions" defaultValue={item.instructions} />
                <UploadField name="qrUrl" label="Giving QR image upload" defaultValue={item.qrUrl || item.imageHint} linkedTable="giving_items" linkedRecordId={item.id} visibility="public" />
                <Field name="imageHint" label="QR note" defaultValue={item.imageHint} />
                <StatusSelect defaultValue={item.status} />
                <SaveButton phase={getActionPhase("save", "givingItems", item.id)} />
              </form>
            ))}
          </EditableList>
        )}

        {activeTab === "Visitors" && (
          <section className="grid gap-4">
            {db.visitors.map((visitor) => (
              <form key={visitor.id} onSubmit={(event) => saveForm(event, "visitors", visitor.id)} className="rounded-3xl bg-white p-5 shadow-soft">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-bold">{visitor.name}</h2>
                    <p className="text-sm text-ink/65">{visitor.email} / {visitor.phone || "No phone"} / {new Date(visitor.createdAt).toLocaleString()}</p>
                    <p className="mt-1 text-xs font-bold uppercase tracking-[0.12em] text-clay">{visitor.inquiryType} / {visitor.source}</p>
                  </div>
                  <StatusBadge status={visitor.status} />
                </div>
                <Select name="inquiryType" label="Inquiry type" defaultValue={visitor.inquiryType} options={["visit", "prayer", "general"]} />
                <TextArea name="message" label="Message" defaultValue={visitor.message} />
                <TextArea name="followUpNotes" label="Follow-up notes" defaultValue={visitor.followUpNotes} />
                <TextArea name="adminResponse" label="Admin response" defaultValue={visitor.adminResponse} />
                <Select name="status" label="Status" defaultValue={visitor.status} options={["new", "contacted", "followed_up", "closed"]} />
                <div className="flex flex-wrap gap-2">
                  <SaveButton phase={getActionPhase("save", "visitors", visitor.id)} />
                  {firstTemplate && <CopyButton onClick={() => copyText(responseTemplate(firstTemplate, visitor.name))}>Copy response template</CopyButton>}
                </div>
              </form>
            ))}
          </section>
        )}

        {activeTab === "Message Templates" && (
          <EditableList title="Message Templates" onCreate={() => saveRecord("messageTemplates", undefined, { channel: "whatsapp", title: "New Template", body: "", status: "draft", createdAt: new Date().toISOString() })} phase={getActionPhase("create", "messageTemplates")}>
            {db.messageTemplates.map((template) => (
              <form key={template.id} onSubmit={(event) => saveForm(event, "messageTemplates", template.id)} className="rounded-3xl bg-white p-5 shadow-soft">
                <FormHeader title={template.title} status={template.status} deletePhase={getActionPhase("delete", "messageTemplates", template.id)} onDelete={() => saveRecord("messageTemplates", template.id, {}, "delete", actionKey("delete", "messageTemplates", template.id))} />
                <div className="grid gap-3 md:grid-cols-2">
                  <Select name="channel" label="Channel" defaultValue={template.channel} options={["telegram", "whatsapp", "email"]} />
                  <Select name="status" label="Status" defaultValue={template.status} options={["draft", "prepared", "sent"]} />
                </div>
                <Field name="title" label="Title" defaultValue={template.title} />
                <TextArea name="body" label="Body" defaultValue={template.body} />
                <SaveButton phase={getActionPhase("save", "messageTemplates", template.id)} />
              </form>
            ))}
          </EditableList>
        )}

        {activeTab === "Media Library" && (
          <section className="grid gap-4">
            <form onSubmit={uploadMedia} className="rounded-3xl bg-white p-5 shadow-soft">
              <div className="mb-4 flex items-center gap-2">
                <Upload className="text-moss" aria-hidden="true" />
                <h2 className="text-xl font-bold">Upload media</h2>
              </div>
              <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="file" type="file" accept="image/png,image/jpeg,image/webp,.jpg,.jpeg,.png,.webp,application/pdf,.pdf,.doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" required />
              <label className="mt-3 grid max-w-sm gap-1 text-sm font-semibold text-ink/70">
                Visibility
                <select name="visibility" defaultValue="admin_only" className="focus-ring rounded-2xl border border-moss/15 px-4 py-3 font-normal text-ink">
                  <option value="admin_only">Admin only</option>
                  <option value="private">Private</option>
                  <option value="public">Public resource</option>
                </select>
              </label>
              <button disabled={getActionPhase("upload", "mediaAssets") === "saving"} className="focus-ring mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-ink px-5 py-3 font-semibold text-white transition-[opacity,transform] duration-200 active:scale-[0.96] disabled:opacity-70 sm:w-auto">
                <Upload size={17} aria-hidden="true" /> {actionLabel(getActionPhase("upload", "mediaAssets"), "Upload")}
              </button>
            </form>
            <div className="grid gap-4 md:grid-cols-3">
              {db.mediaAssets.map((asset) => (
                <div key={asset.id} className="rounded-3xl bg-white p-4 shadow-soft">
                  <div className="grid aspect-video place-items-center overflow-hidden rounded-2xl bg-cloud">
                    {asset.contentType.startsWith("image/") ? <img src={asset.url} alt={asset.name} className="h-full w-full object-cover" /> : <ImageIcon className="text-moss" aria-hidden="true" />}
                  </div>
                  <h3 className="mt-3 truncate font-bold">{asset.name}</h3>
                  <p className="mt-1 text-xs text-ink/55">{asset.contentType} / {Math.round(asset.size / 1024)} KB</p>
                  <button onClick={() => copyText(asset.url)} className="focus-ring mt-3 inline-flex items-center gap-2 rounded-2xl border border-moss/20 px-4 py-2 text-sm font-semibold text-ink">
                    <Copy size={15} aria-hidden="true" /> Copy URL
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {activeTab === "AI Monitoring" && (
          <section className="grid gap-5">
            <EditableList title="AI Knowledge Base" onCreate={() => saveRecord("aiKnowledgeBase", undefined, { question: "New question", answer: "", keywords: "", category: "general", active: false, visibility: "public", status: "draft", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() })} phase={getActionPhase("create", "aiKnowledgeBase")}>
              <p className="rounded-3xl bg-white p-4 text-sm font-semibold text-ink/65 shadow-soft">Hidden or inactive entries will not be used by Mosaic AI. Use Publish for AI only after the answer is approved.</p>
              <div className="grid gap-3 rounded-3xl bg-white p-4 shadow-soft md:grid-cols-[0.8fr_1fr]">
                <Select name="kbCategoryFilter" label="Category filter" defaultValue={kbCategory} options={["all", ...kbCategories]} onChange={setKbCategory} />
                <label className="mt-3 grid gap-1 text-sm font-semibold text-ink/70">
                  Search
                  <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3 font-normal text-ink" value={kbSearch} onChange={(event) => setKbSearch(event.target.value)} placeholder="Search question, answer, or keyword" />
                </label>
              </div>
              {filteredKnowledge.map((item) => (
                <form key={item.id} onSubmit={(event) => saveForm(event, "aiKnowledgeBase", item.id, (values) => ({ ...values, active: values.active === "true" }))} className="rounded-3xl bg-white p-5 shadow-soft">
                  <FormHeader title={item.question} status={item.status} deletePhase={getActionPhase("delete", "aiKnowledgeBase", item.id)} onDelete={() => saveRecord("aiKnowledgeBase", item.id, {}, "delete", actionKey("delete", "aiKnowledgeBase", item.id))} />
                  <Field name="question" label="Question" defaultValue={item.question} />
                  <Select name="category" label="Category" defaultValue={item.category} options={kbCategories} />
                  <Field name="keywords" label="Keywords" defaultValue={item.keywords} />
                  <TextArea name="answer" label="Approved answer" defaultValue={item.answer} />
                  <Select name="active" label="Active" defaultValue={String(item.active)} options={["true", "false"]} />
                  <Select name="visibility" label="Visibility" defaultValue={item.visibility || "public"} options={["public", "internal", "admin_only"]} />
                  <Select name="status" label="Status" defaultValue={item.status} options={["draft", "published", "hidden", "archived"]} />
                  <div className="flex flex-wrap gap-2">
                    <SaveButton phase={getActionPhase("save", "aiKnowledgeBase", item.id)} />
                    <CopyButton onClick={() => saveRecord("aiKnowledgeBase", item.id, { question: item.question, answer: item.answer, keywords: item.keywords, category: item.category, active: true, visibility: "public", status: "published" }, "update")}>Publish for AI</CopyButton>
                  </div>
                </form>
              ))}
            </EditableList>
            <section className="grid gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-2xl font-bold text-ink">AI Chat Review Inbox</h2>
                <div className="flex gap-2 overflow-x-auto">
                  {["unread", "read", "addressed", "archived", "all"].map((status) => (
                    <button key={status} type="button" onClick={() => setChatFilter(status)} className={`focus-ring min-h-10 rounded-full px-4 text-sm font-bold transition-[background-color,color,transform] duration-200 active:scale-[0.96] ${chatFilter === status ? "bg-ink text-white" : "bg-white text-ink/70 hover:bg-cloud"}`}>
                      {status}
                    </button>
                  ))}
                </div>
              </div>
              {filteredChatLogs.map((log) => (
                <form key={log.id} onSubmit={(event) => saveForm(event, "aiChatLogs", log.id, (values) => {
                  const routed = values.status === "unread" || values.status === "read" || values.status === "routed";
                  const answered = values.status === "answered" || values.status === "addressed" || values.status === "archived" || values.status === "closed";
                  return { answered, routed, status: values.status, adminNotes: values.adminNotes, adminResponse: values.adminResponse };
                })} className="rounded-3xl bg-white p-5 shadow-soft">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm font-bold uppercase tracking-[0.14em] text-clay">{log.status} / {log.source} / {log.confidence}</p>
                    <StatusBadge status={log.status === "unread" || log.status === "routed" ? "draft" : "published"} />
                  </div>
                  <p className="mt-3 font-bold">User</p>
                  <p className="mt-1 rounded-2xl bg-cloud p-3 text-sm leading-6 text-ink/75">{log.userMessage}</p>
                  <p className="mt-3 font-bold">Assistant</p>
                  <p className="mt-1 rounded-2xl bg-cloud p-3 text-sm leading-6 text-ink/75">{log.botResponse}</p>
                  <Select name="status" label="Status" defaultValue={log.status === "closed" ? "archived" : log.status} options={["unread", "read", "addressed", "archived"]} />
                  <TextArea name="adminNotes" label="Admin notes" defaultValue={log.adminNotes} />
                  <TextArea name="adminResponse" label="Admin response" defaultValue={log.adminResponse} />
                  <div className="flex flex-wrap gap-2">
                    <SaveButton phase={getActionPhase("save", "aiChatLogs", log.id)} />
                    <CopyButton onClick={() => copyText(log.userMessage)}>Copy question</CopyButton>
                    <CopyButton onClick={() => saveRecord("aiKnowledgeBase", undefined, { question: log.userMessage, answer: log.adminResponse || log.botResponse || "", keywords: "", category: "general", active: true, status: "published", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() })}>Convert to KB</CopyButton>
                  </div>
                </form>
              ))}
            </section>
          </section>
        )}

        {activeTab === "Admin Users" && (
          <section className="grid gap-4">
            {canManageAdmins && (
              <form onSubmit={createAdmin} className="rounded-3xl bg-white p-5 shadow-soft">
                <div className="mb-4 flex items-center gap-2">
                  <UserPlus className="text-moss" aria-hidden="true" />
                  <h2 className="text-xl font-bold">Create admin</h2>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <Field name="displayName" label="Display name" defaultValue="" />
                  <Field name="email" label="Email" defaultValue="" />
                  <Field name="password" label="Temporary password" defaultValue="" type="password" />
                  <Select name="role" label="Role" defaultValue="admin" options={adminRoleOptions} />
                </div>
                <button disabled={getActionPhase("create", "adminUsers") === "saving"} className="focus-ring mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-ink px-5 py-3 font-semibold text-white transition-[opacity,transform] duration-200 active:scale-[0.96] disabled:opacity-70 sm:w-auto">
                  <Plus size={17} aria-hidden="true" /> {actionLabel(getActionPhase("create", "adminUsers"), "Create admin")}
                </button>
              </form>
            )}
            {db.admins.map((admin) => (
              <form key={admin.id} onSubmit={(event) => {
                event.preventDefault();
                const values = formValues(event.currentTarget);
                const update: Record<string, unknown> = { displayName: values.displayName };
                if (values.role) update.role = values.role;
                if (values.active) update.active = values.active === "true";
                updateAdmin(admin.id, update);
              }} className="rounded-3xl bg-white p-5 shadow-soft">
                <p className="text-sm font-semibold text-ink/60">{admin.email}</p>
                <div className="grid gap-3 md:grid-cols-3">
                  <Field name="displayName" label="Display name" defaultValue={admin.displayName} />
                  <Select name="role" label="Role" defaultValue={admin.role} options={adminRoleOptions} disabled={!canManageAdmins} />
                  <Select name="active" label="Active" defaultValue={String(admin.active)} options={["true", "false"]} disabled={!canManageAdmins} />
                </div>
                <p className="mt-2 text-sm text-ink/60">Must change password: {admin.mustChangePassword ? "Yes" : "No"}</p>
                <SaveButton phase={getActionPhase("save", "adminUsers", admin.id)} />
              </form>
            ))}
          </section>
        )}

        {activeTab === "Settings" && (
          <form onSubmit={(event) => saveForm(event, "settings", undefined, (values) => ({
            ...values,
            showFirstTimerOnHomepage: values.showFirstTimerOnHomepage === "true",
            showAttendanceOnHomepage: values.showAttendanceOnHomepage === "true"
          }))} className="rounded-3xl bg-white p-5 shadow-soft">
            <Field name="churchName" label="Church name" defaultValue={db.settings.churchName} />
            <Field name="tagline" label="Tagline" defaultValue={db.settings.tagline} />
            <Field name="serviceTimes" label="Service times" defaultValue={db.settings.serviceTimes} />
            <Field name="location" label="Location (short label)" defaultValue={db.settings.location} />
            <TextArea name="locationAddress" label="Full address (English) — shown with a copy button on the visit page" defaultValue={db.settings.locationAddress || ""} />
            <TextArea name="locationAddressZh" label="Full address (中文) — the version that resolves in local map apps. Verify the street characters." defaultValue={db.settings.locationAddressZh || ""} />
            <TextArea name="mission" label="Mission" defaultValue={db.settings.mission} />
            <TextArea name="vision" label="Vision" defaultValue={db.settings.vision} />
            <Field name="telegramChannel" label="Telegram channel" defaultValue={db.settings.telegramChannel} />
            <Field name="whatsappGroup" label="WhatsApp group" defaultValue={db.settings.whatsappGroup} />
            <Field name="homepageFirstTimerFormId" label="Homepage first-timer form ID" defaultValue={db.settings.homepageFirstTimerFormId || ""} />
            <SelectField name="showFirstTimerOnHomepage" label="Show first-timer form on homepage" defaultValue={String(db.settings.showFirstTimerOnHomepage ?? true)} options={["true", "false"]} />
            <Field name="homepageAttendanceSessionId" label="Homepage attendance session ID" defaultValue={db.settings.homepageAttendanceSessionId || ""} />
            <SelectField name="showAttendanceOnHomepage" label="Show attendance on homepage" defaultValue={String(db.settings.showAttendanceOnHomepage ?? true)} options={["true", "false"]} />
            <SaveButton phase={getActionPhase("save", "settings")} />
          </form>
        )}

        {churchOperationsTabs.includes(activeTab as ChurchOperationsTab) && (
          <ChurchOperationsPanel module={activeTab as ChurchOperationsTab} db={db} setDb={setDb} adminRole={adminRole} />
        )}
        </div>
      </div>
    </main>
  );
}

function responseTemplate(template: MessageTemplate, name: string) {
  return `Hi ${name},\n\n${template.body}\n\n- Mosaic Live Admin`;
}

function formValues(form: HTMLFormElement) {
  const values: Record<string, string> = {};
  const formData = new FormData(form);
  formData.forEach((value, key) => {
    values[key] = String(value);
  });
  return values;
}

function EditableList({ title, onCreate, children, phase = "idle" }: { title: string; onCreate: () => void; children: ReactNode; phase?: ActionPhase }) {
  const busy = phase === "saving" || phase === "deleting";
  return (
    <section className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-bold text-ink">{title}</h2>
        <button disabled={busy} onClick={onCreate} className="focus-ring inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-ink px-5 py-3 font-semibold text-white transition-[opacity,transform] duration-200 active:scale-[0.96] disabled:opacity-70 sm:w-auto">
          <Plus size={17} aria-hidden="true" /> {actionLabel(phase, "Add")}
        </button>
      </div>
      {children}
    </section>
  );
}

function FormHeader({ title, status, onDelete, deletePhase = "idle" }: { title: string; status: string; onDelete: () => void; deletePhase?: ActionPhase }) {
  const busy = deletePhase === "deleting";
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h3 className="text-xl font-bold text-ink">{title}</h3>
        <StatusBadge status={status} />
      </div>
      <button type="button" disabled={busy} onClick={onDelete} className="focus-ring inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-2xl border border-clay/25 px-4 py-2 text-sm font-bold text-clay transition-[opacity,transform] duration-200 active:scale-[0.96] disabled:opacity-60 sm:w-auto">
        <Trash2 size={15} aria-hidden="true" /> {actionLabel(deletePhase, "Delete")}
      </button>
    </div>
  );
}

function Field({ name, label, defaultValue, type = "text" }: { name: string; label: string; defaultValue: string; type?: string }) {
  return (
    <label className="mt-3 grid gap-1 text-sm font-semibold text-ink/70">
      {label}
      <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3 font-normal text-ink" name={name} type={type} defaultValue={defaultValue} />
    </label>
  );
}

function SelectField({ name, label, defaultValue, options }: { name: string; label: string; defaultValue: string; options: string[] }) {
  return (
    <label className="mt-3 grid gap-1 text-sm font-semibold text-ink/70">
      {label}
      <select className="focus-ring rounded-2xl border border-moss/15 px-4 py-3 font-normal text-ink" name={name} defaultValue={defaultValue}>
        {options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
    </label>
  );
}

function TextArea({ name, label, defaultValue }: { name: string; label: string; defaultValue: string }) {
  return (
    <label className="mt-3 grid gap-1 text-sm font-semibold text-ink/70">
      {label}
      <textarea className="focus-ring min-h-28 rounded-2xl border border-moss/15 px-4 py-3 font-normal text-ink" name={name} defaultValue={defaultValue} />
    </label>
  );
}

function Select({ name, label, defaultValue, options, disabled = false, onChange }: { name: string; label: string; defaultValue: string; options: string[]; disabled?: boolean; onChange?: (value: string) => void }) {
  return (
    <label className="mt-3 grid gap-1 text-sm font-semibold text-ink/70">
      {label}
      <select className="focus-ring rounded-2xl border border-moss/15 px-4 py-3 font-normal text-ink disabled:bg-cloud" name={name} defaultValue={defaultValue} disabled={disabled} onChange={onChange ? (event) => onChange(event.target.value) : undefined}>
        {options.map((option) => (
          <option key={option} value={option}>{option.replace("_", " ")}</option>
        ))}
      </select>
    </label>
  );
}

function StatusSelect({ defaultValue }: { defaultValue: string }) {
  return <Select name="status" label="Status" defaultValue={defaultValue} options={["draft", "published", "hidden"]} />;
}

function SaveButton({ phase = "idle" }: { phase?: ActionPhase }) {
  const busy = phase === "saving";
  return (
    <button disabled={busy} className="focus-ring mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-moss px-5 py-3 font-semibold text-white transition-[opacity,transform] duration-200 active:scale-[0.96] disabled:opacity-70 sm:w-auto">
      <Save size={17} aria-hidden="true" /> {actionLabel(phase, "Save")}
    </button>
  );
}

function CopyButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="focus-ring mt-4 inline-flex items-center gap-2 rounded-2xl border border-moss/20 px-5 py-3 font-semibold text-ink">
      <Copy size={17} aria-hidden="true" /> {children}
    </button>
  );
}


function formatMetricValue(value: number | null) {
  return typeof value === "number" ? String(value) : "—";
}

function actionLabel(phase: ActionPhase, fallback: string) {
  if (phase === "saving") return "Saving...";
  if (phase === "saved") return "Saved successfully";
  if (phase === "failed") return fallback.startsWith("Delete") ? "Failed to delete" : "Failed to save";
  if (phase === "deleting") return "Deleting...";
  if (phase === "deleted") return "Deleted successfully";
  return fallback;
}
