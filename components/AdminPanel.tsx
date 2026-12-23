"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Copy, ImageIcon, KeyRound, Plus, Save, ShieldCheck, Trash2, Upload, UserPlus } from "lucide-react";
import type { AdminUser, DashboardCounts, Database, MediaAsset, MemberLookups, MessageTemplate } from "@/lib/types";
import { applySavedItem } from "@/lib/savedItem";
import { actionKey, formValues, type ActionPhase } from "@/lib/adminClient";
import { canManageRole, hasPermission } from "@/lib/permissions";
import { ChurchOperationsPanel, canSeeChurchOperationsTab, churchOperationsTabs, type ChurchOperationsTab } from "./ChurchOperationsPanel";
import { MembersPanel } from "./members/MembersPanel";
import { AdminSidebar } from "./AdminSidebar";
import { OverviewDashboard } from "./admin/OverviewDashboard";
import { AdminTabProvider } from "./admin/AdminTabContext";
import { BiblePlanTab, DepartmentsTab, EventsTab, GivingTab, ResourcesTab, SiteContentTab } from "./admin/ContentTabs";
import {
  actionLabel,
  Checkbox,
  CopyButton,
  EditableList,
  Field,
  FormHeader,
  SaveButton,
  Select,
  SelectField,
  StatusSelect,
  TextArea
} from "./admin/fields";
import { UploadField } from "./UploadField";
import { StatusBadge } from "./StatusBadge";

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
      // The response is the saved row, not the whole database. Merge it in
      // place rather than replacing all of state -- see the Phase 5a note in
      // app/api/records/route.ts.
      if (data.saved) setDb((current) => applySavedItem(current, data.saved));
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

  // Which tabs this admin may see.
  //
  // The original gate covered only "Members" and the church-operations tabs, so
  // Settings, Admin Users and Role Permissions appeared in every role's sidebar.
  // The server refused the actions, but a hidden button is not the permission
  // check and a visible one advertises the church's administrative surface to
  // roles that have no business in it. Every tab is mapped to the permission
  // that governs it; anything unmapped falls back to the church-operations
  // helper and then to "hide".
  const tabPermission = (tab: Tab) => {
    switch (tab) {
      case "Site Content":
      case "Events":
      case "Departments":
      case "Bible Plan":
      case "Resources":
      case "Giving":
      case "Media Library":
        return hasPermission(adminRole, "view_public_content");
      case "Visitors":
      case "Message Templates":
        return hasPermission(adminRole, "view_follow_up");
      case "AI Monitoring":
        return hasPermission(adminRole, "view_ai_knowledge");
      case "Admin Users":
      case "Role Permissions":
        return canManageAdmins;
      case "Settings":
        return hasPermission(adminRole, "manage_settings");
      case "Members":
        return canManageMembers;
      default:
        return true;
    }
  };

  const visibleGroups = tabGroups
    .map((group) => ({
      label: group.label,
      tabs: group.tabs.filter((tab) =>
        tabs.includes(tab)
        && tabPermission(tab)
        && (!churchOperationsTabs.includes(tab as ChurchOperationsTab) || canSeeChurchOperationsTab(adminRole, tab as ChurchOperationsTab)))
    }))
    .filter((group) => group.tabs.length > 0);

  // The surface every extracted tab reads. These are the same four things the
  // tab bodies closed over when they were inline in this file, which is what
  // made moving them out mechanical rather than a rewrite.
  const tabApi = {
    db,
    adminRole,
    saveRecord,
    saveForm,
    getActionPhase,
    setNotice
  };

  return (
    <main className="admin-canvas min-h-screen">
      <header className="sticky top-0 z-30 border-b border-white/50 bg-white/70 backdrop-blur-glass">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-5 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-clay">MCC Admin</p>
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
          <div role="alert" className="glass-panel rounded-2xl px-4 py-3 ring-2 ring-wine/40">
            <p className="text-sm font-black uppercase tracking-[0.14em] text-wine">Database unavailable</p>
            <p className="font-sans-ui mt-1 text-sm leading-6 text-ink">
              The lists below are empty because the church database could not be read, not because there are no records.
              Do not add or edit anything until this clears.
              {db.dataError ? ` (${db.dataError})` : ""}
            </p>
          </div>
        )}

        {/* Individual tables that failed while the rest of the read succeeded.
            safeData() turns each of those into an empty array, so without this
            a broken table is indistinguishable from an empty one. */}
        {db.connected !== false && db.failedCollections && db.failedCollections.length > 0 && (
          <div role="alert" className="glass-panel rounded-2xl px-4 py-3 ring-1 ring-wine/30">
            <p className="font-sans-ui text-sm font-black uppercase tracking-[0.14em] text-wine">Some tables failed to load</p>
            <p className="font-sans-ui mt-1 text-sm leading-6 text-ink">
              These are showing as empty because their query failed, not because they have no records:{" "}
              <span className="font-bold">{db.failedCollections.join(", ")}</span>. Do not add records to them until this clears.
            </p>
          </div>
        )}

        {/* A table that does not exist yet is a pending migration, not a fault.
            Reported separately from failedCollections so deploying code ahead
            of its migration does not read as a broken database. */}
        {db.connected !== false && db.missingTables && db.missingTables.length > 0 && (
          <div role="status" className="glass-panel rounded-2xl px-4 py-3 ring-1 ring-brass/40">
            <p className="font-sans-ui text-sm font-black uppercase tracking-[0.14em] text-[#8a6a26]">Migration pending</p>
            <p className="font-sans-ui mt-1 text-sm leading-6 text-ink">
              These tables have not been created yet, so their tabs will be empty:{" "}
              <span className="font-bold">{db.missingTables.join(", ")}</span>. Run{" "}
              <span className="font-mono text-xs">supabase/migrations/20260818_content_collections.sql</span> in the
              Supabase SQL editor to enable them. Nothing else is affected.
            </p>
          </div>
        )}

        {notice && <p role="status" className="glass-panel rounded-2xl px-4 py-3 text-sm font-semibold text-moss">{notice}</p>}

        <AdminTabProvider value={tabApi}>
        {activeTab === "Overview" && (
          <OverviewDashboard
            counts={dashboardCounts}
            countsConnected={dashboardCounts.connected !== false}
            aiPrompt={aiPrompt}
            aiDraft={aiDraft}
            loading={loading}
            onAiPromptChange={setAiPrompt}
            onAiSubmit={adminAi}
          />
        )}

        {activeTab === "Members" && (
          canManageMembers ? (
            <MembersPanel canManage={canManageMembers} initialMembers={db.members} lookups={memberLookups} />
          ) : (
            <section className="glass-panel rounded-3xl p-5">
              <p className="font-semibold text-ink/70">This role does not have access to Members.</p>
            </section>
          )
        )}

        {activeTab === "Site Content" && <SiteContentTab />}

        {activeTab === "Events" && <EventsTab />}

        {activeTab === "Departments" && <DepartmentsTab />}

        {activeTab === "Bible Plan" && <BiblePlanTab />}

        {activeTab === "Resources" && <ResourcesTab />}

        {activeTab === "Giving" && <GivingTab />}

        {activeTab === "Visitors" && (
          <section className="grid gap-4">
            {db.visitors.map((visitor) => (
              <form key={visitor.id} onSubmit={(event) => saveForm(event, "visitors", visitor.id)} className="glass-panel rounded-3xl p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-bold">{visitor.name}</h2>
                    <p className="text-sm text-ink/65">{visitor.email} / {visitor.phone || "No phone"} / {new Date(visitor.createdAt).toLocaleString()}</p>
                    <p className="mt-1 text-xs font-bold uppercase tracking-[0.12em] text-clay">{visitor.inquiryType} / {visitor.source}</p>
                  </div>
                  <StatusBadge status={visitor.status} />
                </div>
                <Select name="inquiryType" label="Inquiry type" defaultValue={visitor.inquiryType} options={["visit", "prayer", "general", "department"]} />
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
              <form key={template.id} onSubmit={(event) => saveForm(event, "messageTemplates", template.id)} className="glass-panel rounded-3xl p-5">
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
            <form onSubmit={uploadMedia} className="glass-panel rounded-3xl p-5">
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
                <div key={asset.id} className="glass-panel rounded-3xl p-4">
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
              <div className="grid gap-3 glass-panel rounded-3xl p-4 md:grid-cols-[0.8fr_1fr]">
                <Select name="kbCategoryFilter" label="Category filter" defaultValue={kbCategory} options={["all", ...kbCategories]} onChange={setKbCategory} />
                <label className="mt-3 grid gap-1 text-sm font-semibold text-ink/70">
                  Search
                  <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3 font-normal text-ink" value={kbSearch} onChange={(event) => setKbSearch(event.target.value)} placeholder="Search question, answer, or keyword" />
                </label>
              </div>
              {filteredKnowledge.map((item) => (
                <form key={item.id} onSubmit={(event) => saveForm(event, "aiKnowledgeBase", item.id, (values) => ({ ...values, active: values.active === "true" }))} className="glass-panel rounded-3xl p-5">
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
                })} className="glass-panel rounded-3xl p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm font-bold uppercase tracking-[0.14em] text-clay">{log.status} / {log.source} / {log.confidence}</p>
                    <StatusBadge status={log.status === "unread" || log.status === "routed" ? "draft" : "published"} />
                  </div>
                  <p className="mt-3 font-bold">User</p>
                  <p className="mt-1 glass-inset rounded-2xl p-3 text-sm leading-6 text-ink/75">{log.userMessage}</p>
                  <p className="mt-3 font-bold">Assistant</p>
                  <p className="mt-1 glass-inset rounded-2xl p-3 text-sm leading-6 text-ink/75">{log.botResponse}</p>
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
              <form onSubmit={createAdmin} className="glass-panel rounded-3xl p-5">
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
              }} className="glass-panel rounded-3xl p-5">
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
            // Set unconditionally, and NOT by spreading `...values`. An
            // unchecked box is absent from FormData, and the settings writer
            // merges over the stored blob -- so an absent key would leave the
            // old `true` in place and unticking the box would report success
            // while changing nothing.
            showAttendanceOnHomepage: values.showAttendanceOnHomepage === "on"
          }))} className="glass-panel rounded-3xl p-5">
            <Field name="churchName" label="Church name" defaultValue={db.settings.churchName} />
            <Field name="tagline" label="Tagline" defaultValue={db.settings.tagline} />
            <Field name="serviceTimes" label="Service times" defaultValue={db.settings.serviceTimes} />
            <Field name="location" label="Location (short label)" defaultValue={db.settings.location} />
            <TextArea name="locationAddress" label="Full address (English) — shown with a copy button on the visit page" defaultValue={db.settings.locationAddress || ""} />
            <TextArea name="locationAddressZh" label="Full address (中文) — the version that resolves in local map apps. Verify the street characters." defaultValue={db.settings.locationAddressZh || ""} />
            <TextArea name="mission" label="Mission" defaultValue={db.settings.mission} />
            <TextArea name="vision" label="Vision" defaultValue={db.settings.vision} />
            <TextArea name="aboutHistory" label="About page: our story" defaultValue={db.settings.aboutHistory || ""} />
            <TextArea name="aboutBeliefs" label="About page: what we believe" defaultValue={db.settings.aboutBeliefs || ""} />
            <TextArea name="aboutPastors" label="About page: pastors and leadership" defaultValue={db.settings.aboutPastors || ""} />
            <TextArea name="aboutMinistries" label="About page: ministries and groups" defaultValue={db.settings.aboutMinistries || ""} />
            <TextArea name="aboutPrograms" label="Events page: special programs (Through the year)" defaultValue={db.settings.aboutPrograms || ""} />
            <Field name="telegramChannel" label="Telegram channel" defaultValue={db.settings.telegramChannel} />
            <Field name="whatsappGroup" label="WhatsApp group" defaultValue={db.settings.whatsappGroup} />
            {/* What each offering QR encodes, so the code can be tapped as well
                as scanned. Replace an offering image and replace the link here
                too, or the tap will send people to the old account. */}
            <Field name="alipayPaymentUrl" label="Alipay payment link — what the Alipay offering QR encodes (https://qr.alipay.com/...)" defaultValue={db.settings.alipayPaymentUrl || ""} />
            <Field name="wechatPaymentUrl" label="WeChat payment link — what the WeChat offering QR encodes (wxp://...). WeChat may ignore it outside its own browser." defaultValue={db.settings.wechatPaymentUrl || ""} />
            <Field name="homepageFirstTimerFormId" label="Homepage first-timer form ID" defaultValue={db.settings.homepageFirstTimerFormId || ""} />
            <SelectField name="showFirstTimerOnHomepage" label="Show first-timer form on homepage" defaultValue={String(db.settings.showFirstTimerOnHomepage ?? true)} options={["true", "false"]} />
            <Field name="homepageAttendanceSessionId" label="Homepage attendance session ID" defaultValue={db.settings.homepageAttendanceSessionId || ""} />
            <Checkbox
              name="showAttendanceOnHomepage"
              label="Attendance Tracking QR code"
              hint="Shows the check-in QR under the weekly affirmation on the homepage. Unticked, that card reads as text only."
              defaultChecked={db.settings.showAttendanceOnHomepage !== false}
            />
            <SaveButton phase={getActionPhase("save", "settings")} />
          </form>
        )}

        {churchOperationsTabs.includes(activeTab as ChurchOperationsTab) && (
          <ChurchOperationsPanel module={activeTab as ChurchOperationsTab} db={db} setDb={setDb} adminRole={adminRole} />
        )}
        </AdminTabProvider>
        </div>
      </div>
    </main>
  );
}

function responseTemplate(template: MessageTemplate, name: string) {
  return `Hi ${name},\n\n${template.body}\n\n- MCC Admin`;
}

