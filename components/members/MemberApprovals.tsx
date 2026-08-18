"use client";

import { Check, X } from "lucide-react";
import type { Member, MemberLookups } from "@/lib/types";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Button } from "@/components/ui/Button";
import type { ActionPhase } from "@/lib/adminClient";

/**
 * Approve or reject publicly-submitted member profiles.
 *
 * Members self-register through /membership/create and land as
 * membership_status = 'pending_review'. Nothing in the admin ever moved them
 * out of that state -- there was no approve action anywhere in the UI -- so
 * every self-registered profile sat pending indefinitely while the Members list
 * showed a "pending" badge with no way to act on it.
 *
 * Reject archives rather than deletes. The submission is a real person's
 * details; Trash stays the separate, reversible path for removal.
 */
export function MemberApprovals({
  pending,
  lookups,
  canManage,
  actions,
  onDecide,
  onOpen
}: {
  pending: Member[];
  lookups: MemberLookups;
  canManage: boolean;
  actions: Record<string, ActionPhase>;
  onDecide: (id: string, decision: "approve" | "reject") => void;
  onOpen: (id: string) => void;
}) {
  const departmentNames = new Map(lookups.departments.map((row) => [row.id, row.name]));

  const columns: Array<Column<Member>> = [
    { key: "fullName", label: "Full name", width: "w-52" },
    { key: "phone", label: "Phone", numeric: true, value: (member) => member.phone || "—" },
    { key: "email", label: "Email", value: (member) => member.email || "—" },
    {
      key: "departmentId",
      label: "Department interest",
      value: (member) => (member.departmentId ? departmentNames.get(member.departmentId) || member.departmentId : "—")
    },
    {
      key: "createdAt",
      label: "Submitted",
      numeric: true,
      value: (member) => (member.createdAt ? member.createdAt.slice(0, 10) : "—")
    },
    ...(canManage
      ? [
          {
            key: "decide",
            label: "Decision",
            sortable: false,
            width: "w-56",
            render: (member: Member) => {
              const phase = actions[`decide:${member.id}`] || "idle";
              const busy = phase === "saving" || phase === "deleting";
              return (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busy}
                    onClick={(event) => {
                      event.stopPropagation();
                      onDecide(member.id, "approve");
                    }}
                  >
                    <Check size={15} aria-hidden="true" />
                    {phase === "saving" ? "Approving..." : "Approve"}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    onClick={(event) => {
                      event.stopPropagation();
                      onDecide(member.id, "reject");
                    }}
                  >
                    <X size={15} aria-hidden="true" />
                    {phase === "deleting" ? "Rejecting..." : "Reject"}
                  </Button>
                </div>
              );
            }
          } as Column<Member>
        ]
      : [])
  ];

  return (
    <section className="grid gap-4">
      <div className="glass-panel rounded-3xl p-5">
        <p className="font-sans-ui text-xs font-black uppercase tracking-[0.18em] text-clay">Approvals</p>
        <h2 className="mt-1 text-2xl font-bold text-ink">Profiles awaiting review</h2>
        <p className="font-sans-ui mt-1 text-sm leading-6 text-ink/65">
          Submitted through the public membership form. Approving sets the member to active so the follow-up team can
          work with them. Rejecting archives the profile — it is kept, not deleted, and can be changed later from the
          member&rsquo;s own record.
        </p>
      </div>

      <DataTable
        columns={columns}
        rows={pending}
        getRowId={(member) => member.id}
        onRowClick={(member) => onOpen(member.id)}
        caption="Member profiles awaiting approval. Click a row to open the full record."
        searchPlaceholder="Filter pending profiles..."
        noun="pending profiles"
        pageSize={20}
        emptyState={
          <div>
            <p className="font-sans-ui text-sm font-semibold text-ink/60">Nothing waiting for review.</p>
            <p className="font-sans-ui mt-1 text-xs text-ink/45">
              New public submissions appear here automatically.
            </p>
          </div>
        }
      />
    </section>
  );
}
