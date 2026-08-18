"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Search, Trash2, Users } from "lucide-react";
import type { Member, MemberLookups, MemberMetrics, MemberPeriod } from "@/lib/types";
import { MemberApprovals } from "./MemberApprovals";
import { MemberCard } from "./MemberCard";
import { MemberDetailModal } from "./MemberDetailModal";
import { MemberMetricsBoard } from "./MemberMetricsBoard";
import { MemberPeriodFilter } from "./MemberPeriodFilter";
import { MembersSegmentedControl, type MembersView } from "./MembersSegmentedControl";
import { MembersSpreadsheet } from "./MembersSpreadsheet";
import { MembersTrash } from "./MembersTrash";
import { Modal } from "./Modal";

type ActionPhase = "idle" | "saving" | "saved" | "failed" | "deleting" | "deleted";

/**
 * recharts is large and browser-only. Loading it eagerly pulls the whole charting
 * library into the /admin module graph, which exhausted the V8 heap during
 * Turbopack dev compilation. Deferring it keeps /admin compiling and means the
 * charts only download when an admin actually opens the Members tab.
 */
const MemberCharts = dynamic(() => import("./MemberCharts").then((mod) => mod.MemberCharts), {
  ssr: false,
  loading: () => (
    <div className="grid gap-5 lg:grid-cols-2">
      {[0, 1].map((index) => (
        <div key={index} className="glass-panel rounded-3xl p-5">
          <div className="grid min-h-[260px] place-items-center rounded-2xl bg-cloud">
            <p className="text-sm font-semibold text-ink/50">Loading charts...</p>
          </div>
        </div>
      ))}
    </div>
  )
});

const statusFilters = ["all", "pending_review", "active", "inconsistent", "relocated", "graduated", "inactive", "transferred", "archived"] as const;

/**
 * Members admin surface: metrics + cards, spreadsheet, and Trash.
 *
 * Members self-register through the public site, so there is deliberately no
 * create action here — only view, edit, trash, restore and permanent delete.
 */
export function MembersPanel({
  canManage,
  initialMembers,
  lookups
}: {
  canManage: boolean;
  initialMembers: Member[];
  lookups: MemberLookups;
}) {
  const [view, setView] = useState<MembersView>("Overview");
  const [period, setPeriod] = useState<MemberPeriod>("monthly");
  const [members, setMembers] = useState<Member[]>(initialMembers);
  const [trashed, setTrashed] = useState<Member[]>([]);
  const [metrics, setMetrics] = useState<MemberMetrics | null>(null);
  const [metricsLoading, setMetricsLoading] = useState(true);
  const [trashLoading, setTrashLoading] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [purgeTarget, setPurgeTarget] = useState<Member | null>(null);
  const [notice, setNotice] = useState("");
  const [actions, setActions] = useState<Record<string, ActionPhase>>({});
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<(typeof statusFilters)[number]>("all");
  const trashLoadedRef = useRef(false);

  const setPhase = (key: string, phase: ActionPhase) => setActions((current) => ({ ...current, [key]: phase }));

  const loadMetrics = useCallback(async (next: MemberPeriod) => {
    setMetricsLoading(true);
    try {
      const response = await fetch(`/api/admin/members/metrics?period=${next}`);
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setNotice(data.error || "Failed to load membership metrics.");
        setMetrics(null);
        return;
      }
      setMetrics(data.metrics ?? null);
    } catch {
      setNotice("Failed to load membership metrics: network issue.");
      setMetrics(null);
    } finally {
      setMetricsLoading(false);
    }
  }, []);

  const loadMembers = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/members?view=active");
      const data = await response.json().catch(() => ({}));
      if (response.ok && Array.isArray(data.members)) setMembers(data.members);
    } catch {
      // Keep the server-rendered list; the notice surface is reserved for actions.
    }
  }, []);

  const loadTrash = useCallback(async () => {
    setTrashLoading(true);
    try {
      const response = await fetch("/api/admin/members?view=trash");
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setNotice(data.error || "Failed to load Trash.");
        return;
      }
      if (Array.isArray(data.members)) setTrashed(data.members);
      trashLoadedRef.current = true;
    } catch {
      setNotice("Failed to load Trash: network issue.");
    } finally {
      setTrashLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMetrics(period);
  }, [period, loadMetrics]);

  useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  // Trash is only fetched the first time it is opened.
  useEffect(() => {
    if (view === "Trash" && !trashLoadedRef.current) loadTrash();
  }, [view, loadTrash]);

  const selected = useMemo(() => members.find((member) => member.id === selectedId) || null, [members, selectedId]);

  // Public submissions land as pending_review and had no route out of it until
  // the Approvals view existed.
  const pendingMembers = useMemo(
    () => members.filter((member) => member.membershipStatus === "pending_review"),
    [members]
  );

  const filteredMembers = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return members.filter((member) => {
      if (statusFilter !== "all" && member.membershipStatus !== statusFilter) return false;
      if (!needle) return true;
      return [member.fullName, member.phone, member.email, member.location, member.serviceUnit, member.leadershipRole]
        .some((value) => String(value || "").toLowerCase().includes(needle));
    });
  }, [members, search, statusFilter]);

  async function saveMember(id: string, patch: Record<string, unknown>) {
    const key = `members:${id}:update`;
    setPhase(key, "saving");
    setNotice("Saving...");
    try {
      const response = await fetch(`/api/admin/members/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch)
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setNotice(data.error || "Failed to save.");
        setPhase(key, "failed");
        return;
      }
      setMembers((current) => current.map((member) => (member.id === id ? data.member : member)));
      setNotice("Saved successfully.");
      setPhase(key, "saved");
      loadMetrics(period);
    } catch {
      setNotice("Failed to save: network issue.");
      setPhase(key, "failed");
    }
  }

  async function decideMember(id: string, decision: "approve" | "reject") {
    const key = `decide:${id}`;
    setPhase(key, decision === "approve" ? "saving" : "deleting");
    setNotice(decision === "approve" ? "Approving..." : "Rejecting...");
    try {
      const response = await fetch(`/api/admin/members/${id}/decide`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setNotice(data.error || "Failed to save.");
        setPhase(key, "failed");
        return;
      }
      setMembers((current) => current.map((member) => (member.id === id ? data.member : member)));
      setNotice(decision === "approve" ? "Member approved." : "Profile rejected and archived.");
      setPhase(key, decision === "approve" ? "saved" : "deleted");
      loadMetrics(period);
    } catch {
      setNotice("Failed to save: network issue.");
      setPhase(key, "failed");
    }
  }

  async function trashMember(id: string) {
    const key = `members:${id}:delete`;
    setPhase(key, "deleting");
    setNotice("Deleting...");
    try {
      const response = await fetch(`/api/admin/members/${id}/trash`, { method: "POST" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setNotice(data.error || "Failed to delete.");
        setPhase(key, "failed");
        return;
      }
      setMembers((current) => current.filter((member) => member.id !== id));
      setTrashed((current) => [data.member, ...current.filter((member) => member.id !== id)]);
      setSelectedId(null);
      setNotice("Deleted successfully.");
      setPhase(key, "deleted");
      loadMetrics(period);
    } catch {
      setNotice("Failed to delete: network issue.");
      setPhase(key, "failed");
    }
  }

  async function restoreMember(id: string) {
    const key = `members:${id}:restore`;
    setPhase(key, "saving");
    setNotice("Saving...");
    try {
      const response = await fetch(`/api/admin/members/${id}/restore`, { method: "POST" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setNotice(data.error || "Failed to save.");
        setPhase(key, "failed");
        return;
      }
      setTrashed((current) => current.filter((member) => member.id !== id));
      setMembers((current) => [...current.filter((member) => member.id !== id), data.member]
        .sort((a, b) => a.fullName.localeCompare(b.fullName)));
      setNotice("Saved successfully.");
      setPhase(key, "saved");
      loadMetrics(period);
    } catch {
      setNotice("Failed to save: network issue.");
      setPhase(key, "failed");
    }
  }

  async function purgeMember(id: string) {
    const key = `members:${id}:purge`;
    setPhase(key, "deleting");
    setNotice("Deleting...");
    try {
      const response = await fetch(`/api/admin/members/${id}/purge?confirm=true`, { method: "DELETE" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setNotice(data.error || "Failed to delete.");
        setPhase(key, "failed");
        return;
      }
      setTrashed((current) => current.filter((member) => member.id !== id));
      setPurgeTarget(null);
      setNotice("Deleted successfully.");
      setPhase(key, "deleted");
      loadMetrics(period);
    } catch {
      setNotice("Failed to delete: network issue.");
      setPhase(key, "failed");
    }
  }

  const departmentName = (id: string) => lookups.departments.find((row) => row.id === id)?.name;
  const growthGroupName = (id: string) => lookups.growthGroups.find((row) => row.id === id)?.name;

  return (
    <section className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <MembersSegmentedControl
          value={view}
          onChange={setView}
          counts={{ members: members.length, trashed: trashLoadedRef.current ? trashed.length : metrics?.trashed ?? null, pending: pendingMembers.length }}
        />
        {view === "Overview" && <MemberPeriodFilter value={period} onChange={setPeriod} disabled={metricsLoading} />}
      </div>

      {notice && <p className="rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-moss shadow-soft">{notice}</p>}

      {view === "Overview" && (
        <>
          <MemberMetricsBoard metrics={metrics} loading={metricsLoading} />
          <MemberCharts metrics={metrics} />

          <div className="glass-panel rounded-3xl p-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-2xl font-bold text-ink">Member records</h2>
                <p className="mt-1 text-sm text-ink/65">
                  Members register themselves on the public site. Open a card to review or update their record.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="relative flex items-center">
                  <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-4 text-ink/40" />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search members..."
                    aria-label="Search members"
                    className="focus-ring min-h-11 rounded-2xl border border-moss/15 bg-white pl-11 pr-4 py-3 text-sm text-ink"
                  />
                </label>
                <select
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value as (typeof statusFilters)[number])}
                  aria-label="Filter by membership status"
                  className="focus-ring min-h-11 rounded-2xl border border-moss/15 bg-white px-4 py-3 text-sm font-semibold text-ink"
                >
                  {statusFilters.map((status) => (
                    <option key={status} value={status}>
                      {status === "all" ? "All statuses" : status.replace(/_/g, " ")}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {members.length === 0 ? (
              <div className="mt-5 grid place-items-center gap-2 rounded-2xl bg-cloud px-4 py-10 text-center">
                <Users size={22} aria-hidden="true" className="text-moss" />
                <p className="font-semibold text-ink/70">No members yet.</p>
                <p className="text-sm text-ink/55">Records appear here as people register on the public site.</p>
              </div>
            ) : filteredMembers.length === 0 ? (
              <p className="mt-5 rounded-2xl bg-cloud px-4 py-6 text-center font-semibold text-ink/60">
                No members match that search.
              </p>
            ) : (
              <>
                <p className="mt-4 text-sm text-ink/60">
                  Showing <span className="font-sans-ui font-bold tabular-nums text-ink">{filteredMembers.length}</span> of{" "}
                  <span className="font-sans-ui font-bold tabular-nums text-ink">{members.length}</span>
                </p>
                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredMembers.map((member) => (
                    <MemberCard
                      key={member.id}
                      member={member}
                      departmentName={departmentName(member.departmentId)}
                      growthGroupName={growthGroupName(member.growthGroupId)}
                      onOpen={setSelectedId}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        </>
      )}

      {view === "Approvals" && (
        <MemberApprovals
          pending={pendingMembers}
          lookups={lookups}
          canManage={canManage}
          actions={actions}
          onDecide={decideMember}
          onOpen={setSelectedId}
        />
      )}

      {view === "Spreadsheet" && (
        <MembersSpreadsheet
          members={members}
          lookups={lookups}
          onOpen={setSelectedId}
          exportHref="/api/admin/members/export.xlsx?view=active"
        />
      )}

      {view === "Trash" && (
        <MembersTrash
          members={trashed}
          canManage={canManage}
          loading={trashLoading}
          actions={actions}
          onRestore={restoreMember}
          onPurge={setPurgeTarget}
          exportHref="/api/admin/members/export.xlsx?view=trash"
        />
      )}

      {selected && (
        <MemberDetailModal
          member={selected}
          canManage={canManage}
          lookups={lookups}
          savePhase={actions[`members:${selected.id}:update`] || "idle"}
          deletePhase={actions[`members:${selected.id}:delete`] || "idle"}
          onClose={() => setSelectedId(null)}
          onSave={(patch) => saveMember(selected.id, patch)}
          onTrash={() => trashMember(selected.id)}
        />
      )}

      {purgeTarget && (
        <Modal
          title="Delete permanently?"
          description="This cannot be undone."
          size="sm"
          onClose={() => setPurgeTarget(null)}
          footer={
            <>
              <button
                type="button"
                onClick={() => purgeMember(purgeTarget.id)}
                disabled={actions[`members:${purgeTarget.id}:purge`] === "deleting"}
                className="focus-ring inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-clay px-5 py-3 font-semibold text-white transition-[opacity,transform] duration-200 active:scale-[0.96] disabled:opacity-70 sm:w-auto"
              >
                <Trash2 size={15} aria-hidden="true" />
                {actions[`members:${purgeTarget.id}:purge`] === "deleting" ? "Deleting..." : "Delete permanently"}
              </button>
              <button
                type="button"
                onClick={() => setPurgeTarget(null)}
                className="focus-ring inline-flex min-h-11 w-full items-center justify-center rounded-2xl border border-moss/20 px-5 py-3 font-semibold text-ink transition-[opacity,transform] duration-200 active:scale-[0.96] sm:w-auto"
              >
                Cancel
              </button>
            </>
          }
        >
          <p className="text-sm text-ink/75">
            <span className="font-bold text-ink">{purgeTarget.fullName || "This member"}</span> and their health snapshots will
            be erased from the database. Attendance history is kept, because those records carry their own name and phone
            snapshot.
          </p>
        </Modal>
      )}
    </section>
  );
}
