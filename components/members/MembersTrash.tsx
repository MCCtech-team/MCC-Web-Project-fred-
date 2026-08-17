"use client";

import { Download, RotateCcw, Trash2 } from "lucide-react";
import { StatusBadge } from "../StatusBadge";
import type { Member } from "@/lib/types";

type ActionPhase = "idle" | "saving" | "saved" | "failed" | "deleting" | "deleted";

function actionLabel(phase: ActionPhase | undefined, fallback: string) {
  if (phase === "saving") return "Restoring...";
  if (phase === "deleting") return "Deleting...";
  if (phase === "failed") return "Try again";
  return fallback;
}

export function MembersTrash({
  members,
  canManage,
  loading,
  actions,
  onRestore,
  onPurge,
  exportHref
}: {
  members: Member[];
  canManage: boolean;
  loading: boolean;
  actions: Record<string, ActionPhase>;
  onRestore: (id: string) => void;
  onPurge: (member: Member) => void;
  exportHref: string;
}) {
  return (
    <section className="grid gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-3xl bg-white p-5 shadow-soft">
        <div>
          <h2 className="text-2xl font-bold text-ink">Trash</h2>
          <p className="mt-1 text-sm text-ink/65">
            Members here are hidden from the church database, attendance matching and all counts. Restore brings them back
            with their original status intact.
          </p>
        </div>
        {members.length > 0 && (
          <a
            href={exportHref}
            download
            className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-2xl border border-moss/20 px-5 py-3 text-sm font-semibold text-ink transition-[opacity,transform] duration-200 active:scale-[0.96]"
          >
            <Download size={17} aria-hidden="true" /> Download .xlsx
          </a>
        )}
      </div>

      {loading ? (
        <p className="rounded-3xl bg-white p-5 font-semibold text-ink/60 shadow-soft">Loading Trash...</p>
      ) : members.length === 0 ? (
        <p className="rounded-3xl bg-white p-5 font-semibold text-ink/60 shadow-soft">Trash is empty.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {members.map((member) => {
            const restorePhase = actions[`members:${member.id}:restore`];
            const purgePhase = actions[`members:${member.id}:purge`];
            const busy = restorePhase === "saving" || purgePhase === "deleting";
            return (
              <article key={member.id} className="min-w-0 rounded-3xl border border-clay/20 bg-white p-5 shadow-soft">
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 break-words text-lg font-bold text-ink">{member.fullName || "Unnamed member"}</p>
                  <StatusBadge status={member.membershipStatus} />
                </div>
                <div className="mt-2 grid gap-1 text-sm text-ink/70">
                  {member.phone && <span className="font-sans-ui truncate tabular-nums">{member.phone}</span>}
                  {member.email && <span className="truncate">{member.email}</span>}
                  <span className="mt-1 text-xs font-bold uppercase tracking-[0.14em] text-clay">
                    Moved to trash {member.deletedAt ? new Date(member.deletedAt).toLocaleString() : "—"}
                  </span>
                </div>

                {canManage && (
                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => onRestore(member.id)}
                      disabled={busy}
                      className="focus-ring inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-moss/20 px-4 py-3 text-sm font-semibold text-ink transition-[opacity,transform] duration-200 active:scale-[0.96] disabled:opacity-70"
                    >
                      <RotateCcw size={15} aria-hidden="true" /> {actionLabel(restorePhase, "Restore")}
                    </button>
                    <button
                      type="button"
                      onClick={() => onPurge(member)}
                      disabled={busy}
                      className="focus-ring inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-clay/25 px-4 py-3 text-sm font-semibold text-clay transition-[opacity,transform] duration-200 active:scale-[0.96] disabled:opacity-70"
                    >
                      <Trash2 size={15} aria-hidden="true" /> {actionLabel(purgePhase, "Delete forever")}
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
