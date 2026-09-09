"use client";

import { FormEvent, ReactNode, useCallback, useEffect, useState } from "react";
import { ChevronDown, ChevronRight, Download, Loader2, Merge, Pencil, Plus, RefreshCw, Scissors } from "lucide-react";
import type { RegisterEntry, RegisterPerson } from "@/lib/attendance";
import type { AdminRole } from "@/lib/types";
import { hasPermission } from "@/lib/permissions";
import { ATTENDANCE_WINDOW_HOURS } from "@/lib/attendanceWindow";
import { GeneratedQrCode, downloadQrImage } from "../GeneratedQrCode";
import { DataTable, type Column } from "../ui/DataTable";

type SaveRecord = (
  collection: string,
  id: string | undefined,
  record: Record<string, unknown>,
  action?: "create" | "update" | "delete"
) => Promise<void>;

type CreateRecord = (collection: string, record: Record<string, unknown>) => Promise<void>;

/** The payload shape every correction action shares. */
type ActionPayload = Record<string, string>;

function timeLeft(expiresAt?: string) {
  if (!expiresAt) return "";
  const remaining = Date.parse(expiresAt) - Date.now();
  if (!Number.isFinite(remaining) || remaining <= 0) return "expired";
  const hours = Math.floor(remaining / 3600000);
  const minutes = Math.floor((remaining % 3600000) / 60000);
  return hours ? `${hours}h ${minutes}m left` : `${minutes}m left`;
}

function formatTime(value: string) {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleString();
}

export function AttendancePanel({ role, saveRecord, notice }: { role: AdminRole; saveRecord: SaveRecord; notice: string }) {
  const [register, setRegister] = useState<RegisterEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const canManage = hasPermission(role, "manage_attendance");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/attendance");
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error || "Could not load attendance.");
        return;
      }
      setRegister(data.register || []);
      setError("");
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Creating goes through the shared writer (a create supplies every field,
  // so it is safe), then the register is re-read -- the counts come from a
  // different query than /api/records returns, so refreshing the panel's `db`
  // alone would leave them stale.
  const create = useCallback(async (collection: string, record: Record<string, unknown>) => {
    await saveRecord(collection, undefined, record, "create");
    await load();
  }, [saveRecord, load]);

  // Publish / close / void are one-column writes. They must NOT go through
  // /api/records, which rebuilds the whole row from a partial payload and would
  // blank the gathering's start time, location and offering flag.
  const act = useCallback(async (payload: ActionPayload): Promise<boolean> => {
    setError("");
    try {
      const response = await fetch("/api/admin/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        // Rename, split and merge come back with a specific reason -- "nobody
        // checked in after that time" -- and the form stays open so it can be
        // corrected rather than retyped.
        setError(data.error || "That change did not save.");
        return false;
      }
      setRegister(data.register || []);
      return true;
    } catch {
      setError("Could not reach the server. Please try again.");
      return false;
    }
  }, []);

  return (
    <section className="grid gap-5">
      {notice && <p className="rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-moss shadow-soft">{notice}</p>}
      <KioskCard />
      {canManage && <Generator onCreate={create} />}
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-ink">Attendance by date</h2>
        <button type="button" onClick={load} className="focus-ring inline-flex items-center gap-2 rounded-full border border-moss/20 bg-white px-4 py-2 text-sm font-bold text-ink">
          <RefreshCw className="h-4 w-4" aria-hidden /> Refresh
        </button>
      </div>
      {error && <p className="rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-clay shadow-soft">{error}</p>}
      {loading && <p className="text-sm font-semibold text-ink/60">Loading attendance...</p>}
      {!loading && !error && !register.length && (
        <p className="rounded-3xl bg-white p-5 text-sm font-semibold text-ink/65 shadow-soft">
          No gatherings yet. Generate a QR code above and the register will start here.
        </p>
      )}
      {register.map((entry) => (
        <GatheringCard
          key={entry.session.id}
          entry={entry}
          canManage={canManage}
          onCreate={create}
          onAct={act}
          others={register.filter((item) => item.session.id !== entry.session.id)}
        />
      ))}
    </section>
  );
}

/**
 * The permanent code.
 *
 * This is the one that gets printed and put on the wall, and the whole point is
 * that it never changes: no button to press before a service, no new QR to
 * reprint each week. The first person to scan opens a gathering, everyone in
 * the next few hours joins it, and it closes itself.
 *
 * The per-gathering codes below still work, so anything already printed keeps
 * working, but nothing new needs one.
 */
function KioskCard() {
  const [url, setUrl] = useState("");
  // The origin is only knowable in the browser, and rendering a bare "/checkin"
  // into a QR code would produce something no phone can resolve.
  useEffect(() => setUrl(`${window.location.origin}/checkin`), []);

  return (
    <section className="glass-panel rounded-3xl p-5">
      <h2 className="text-2xl font-bold text-ink">The church check-in code</h2>
      <p className="mt-1 text-sm font-semibold text-ink/65">
        Print this once and display it. It never expires. Scanning it opens a {ATTENDANCE_WINDOW_HOURS}-hour window, and
        the next scan after that window opens a fresh one.
      </p>
      <div className="glass-inset mt-4 grid gap-4 rounded-2xl p-4 md:grid-cols-[160px_1fr] md:items-center">
        <GeneratedQrCode value={url} label="Church attendance check-in QR" />
        <div className="min-w-0">
          <p className="text-sm font-bold text-ink">Check-in page</p>
          <a className="mt-1 block break-all text-sm font-semibold text-moss" href="/checkin" target="_blank" rel="noreferrer">
            {url || "/checkin"}
          </a>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => navigator.clipboard?.writeText(url)} disabled={!url} className="focus-ring rounded-full bg-white px-4 py-2 text-sm font-bold text-ink ring-1 ring-moss/20 disabled:opacity-60">Copy link</button>
            <button type="button" onClick={() => downloadQrImage(url, "mcc-check-in-qr.png")} disabled={!url} className="focus-ring rounded-full bg-white px-4 py-2 text-sm font-bold text-ink ring-1 ring-moss/20 disabled:opacity-60">Download QR</button>
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * One box, one button. Date, start time, token, type and location are all
 * derived -- nobody running a service on a Sunday morning should be typing a
 * UUID or an ISO timestamp into a form.
 */
function Generator({ onCreate }: { onCreate: CreateRecord }) {
  const [title, setTitle] = useState("");
  const [offering, setOffering] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    const stamp = new Date();
    try {
      await onCreate("attendanceSessions", {
        title: trimmed,
        sessionType: "service",
        eventDate: stamp.toISOString().slice(0, 10),
        startTime: stamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        startsAt: stamp.toISOString(),
        endsAt: "",
        location: "",
        qrToken: crypto.randomUUID(),
        // Generating never opens check-in. Publishing does, and that is a
        // separate deliberate click.
        status: "draft",
        enableOfferingPrompt: offering,
        createdAt: stamp.toISOString()
      });
      setTitle("");
      setOffering(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="glass-panel rounded-3xl p-5">
      <h2 className="text-2xl font-bold text-ink">Generate attendance QR code</h2>
      <p className="mt-1 text-sm font-semibold text-ink/65">
        The code is stamped with today&rsquo;s date and works for {ATTENDANCE_WINDOW_HOURS} hours once published.
      </p>
      <div className="mt-4 grid gap-3 md:grid-cols-[1fr_auto] md:items-end">
        <label className="grid gap-1 text-sm font-semibold text-ink/70">
          Code title
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Sunday Service"
            className="focus-ring rounded-2xl border border-moss/15 px-4 py-3 text-lg font-normal text-ink"
            required
          />
        </label>
        <button
          type="submit"
          disabled={busy || !title.trim()}
          className="focus-ring inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-ink px-5 text-sm font-black text-white transition-[background-color,transform] hover:-translate-y-0.5 hover:bg-moss disabled:opacity-60 disabled:hover:translate-y-0"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Plus className="h-4 w-4" aria-hidden />}
          Generate QR code
        </button>
      </div>
      <label className="mt-3 flex items-center gap-2 text-sm font-semibold text-ink/70">
        <input type="checkbox" checked={offering} onChange={(event) => setOffering(event.target.checked)} className="h-4 w-4" />
        Show the offering codes after someone checks in
      </label>
    </form>
  );
}

function GatheringCard({ entry, canManage, onCreate, onAct, others }: { entry: RegisterEntry; canManage: boolean; onCreate: CreateRecord; onAct: (payload: ActionPayload) => Promise<boolean>; others: RegisterEntry[] }) {
  const { session, counts } = entry;
  const [openDetail, setOpenDetail] = useState(false);
  const [openAbsent, setOpenAbsent] = useState(false);
  const [addingName, setAddingName] = useState("");
  const [addingPhone, setAddingPhone] = useState("");
  const [editing, setEditing] = useState<"" | "rename" | "split" | "merge">("");

  const expired = Boolean(session.expiresAt) && Date.parse(session.expiresAt || "") <= Date.now();
  const state = session.status === "published" && !expired ? "Open" : session.status === "published" ? "Expired" : session.status === "draft" ? "Draft" : "Closed";
  const url = typeof window === "undefined" ? "" : `${window.location.origin}/attendance/check-in?token=${encodeURIComponent(session.qrToken)}`;

  async function addManually(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = addingName.trim();
    if (!name) return;
    await onCreate("attendanceRecords", {
      sessionId: session.id,
      personType: "visitor",
      personId: "",
      fullNameSnapshot: name,
      phoneSnapshot: addingPhone.trim(),
      emailSnapshot: "",
      scanTime: new Date().toISOString(),
      attendanceStatus: "present",
      source: "manual",
      createdAt: new Date().toISOString()
    });
    setAddingName("");
    setAddingPhone("");
  }

  return (
    <article className="glass-panel rounded-3xl p-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-xl font-bold text-ink">{session.title}</h3>
          <p className="mt-1 text-sm font-semibold text-ink/60">
            {session.eventDate} {session.startTime}
            {state === "Open" && session.expiresAt ? ` · ${timeLeft(session.expiresAt)}` : ""}
          </p>
        </div>
        <StateBadge state={state} />
      </header>

      <dl className="mt-4 grid gap-3 sm:grid-cols-3">
        <Figure label="Present" value={counts.present} tone="text-moss" />
        <Figure label="Absent members" value={counts.absent} tone="text-clay" />
        <Figure label="First-timers & visitors" value={counts.guests} tone="text-ink" />
      </dl>
      <p className="mt-2 text-xs font-semibold text-ink/50 tabular-nums">
        {counts.members} of {counts.roster} active members checked in.
      </p>

      {canManage && (
        <div className="mt-4 flex flex-wrap gap-2">
          {session.status === "draft" && (
            <button type="button" onClick={() => onAct({ action: "publish", sessionId: session.id })} className="focus-ring rounded-full bg-moss px-4 py-2 text-sm font-bold text-white">
              Publish to homepage
            </button>
          )}
          {session.status === "published" && !expired && (
            <button type="button" onClick={() => onAct({ action: "close", sessionId: session.id })} className="focus-ring rounded-full border border-moss/20 bg-white px-4 py-2 text-sm font-bold text-ink">
              Close now
            </button>
          )}
          <button type="button" onClick={() => navigator.clipboard?.writeText(url)} className="focus-ring rounded-full bg-white px-4 py-2 text-sm font-bold text-ink ring-1 ring-moss/20">Copy link</button>
          <button type="button" onClick={() => downloadQrImage(url, `${session.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-qr.png`)} className="focus-ring rounded-full bg-white px-4 py-2 text-sm font-bold text-ink ring-1 ring-moss/20">Download QR</button>
          {/* Server-side: the browser only ever held the rows it had already
              loaded, and exported voided ones as though they counted. */}
          <a
            href={`/api/admin/attendance/export.csv?sessionId=${encodeURIComponent(session.id)}`}
            className="focus-ring inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold text-ink ring-1 ring-moss/20"
          >
            <Download className="h-4 w-4" aria-hidden /> Export CSV
          </a>
          <button type="button" onClick={() => setEditing(editing === "rename" ? "" : "rename")} aria-expanded={editing === "rename"} className="focus-ring inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold text-ink ring-1 ring-moss/20">
            <Pencil className="h-4 w-4" aria-hidden /> Rename
          </button>
          {entry.present.length > 1 && (
            <button type="button" onClick={() => setEditing(editing === "split" ? "" : "split")} aria-expanded={editing === "split"} className="focus-ring inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold text-ink ring-1 ring-moss/20">
              <Scissors className="h-4 w-4" aria-hidden /> Split
            </button>
          )}
          {others.length > 0 && (
            <button type="button" onClick={() => setEditing(editing === "merge" ? "" : "merge")} aria-expanded={editing === "merge"} className="focus-ring inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold text-ink ring-1 ring-moss/20">
              <Merge className="h-4 w-4" aria-hidden /> Merge
            </button>
          )}
        </div>
      )}

      {canManage && editing === "rename" && (
        <RenameForm entry={entry} onAct={onAct} onClose={() => setEditing("")} />
      )}
      {canManage && editing === "split" && (
        <SplitForm entry={entry} onAct={onAct} onClose={() => setEditing("")} />
      )}
      {canManage && editing === "merge" && (
        <MergeForm entry={entry} others={others} onAct={onAct} onClose={() => setEditing("")} />
      )}

      {session.status !== "closed" && (
        <div className="mt-4 grid gap-3 glass-inset rounded-2xl p-4 md:grid-cols-[160px_1fr]">
          <GeneratedQrCode value={url} label={`${session.title} attendance QR`} />
          <div className="min-w-0">
            <p className="text-sm font-bold text-ink">Check-in link</p>
            <a className="mt-1 block break-all text-sm font-semibold text-moss" href={`/attendance/check-in?token=${encodeURIComponent(session.qrToken)}`} target="_blank" rel="noreferrer">{url}</a>
            {session.status === "draft" && (
              <p className="mt-2 text-xs font-semibold text-ink/60">Nobody can check in until you publish this.</p>
            )}
          </div>
        </div>
      )}

      <Disclosure open={openDetail} onToggle={() => setOpenDetail((value) => !value)} label={`Who checked in (${entry.present.length})`}>
        <DataTable
          columns={[
            {
              key: "name",
              label: "Name",
              width: "w-56",
              render: (person) => (
                <span className={person.status === "voided" ? "text-ink/40 line-through" : "font-semibold text-ink"}>
                  {person.name}
                </span>
              )
            },
            { key: "phone", label: "Contact", numeric: true, value: (person) => person.phone || "—" },
            {
              key: "personType",
              label: "Type",
              value: (person) => person.personType.replaceAll("_", " ")
            },
            {
              key: "scanTime",
              label: "Time",
              numeric: true,
              value: (person) => formatTime(person.scanTime)
            },
            ...(canManage
              ? [
                  {
                    key: "actions",
                    label: "",
                    sortable: false,
                    width: "w-24",
                    render: (person: RegisterPerson) =>
                      person.status !== "voided" ? (
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            onAct({ action: "void", recordId: person.id });
                          }}
                          className="focus-ring rounded-full px-3 py-1 text-xs font-bold text-clay transition-[background-color,color] duration-200 hover:bg-clay/10"
                        >
                          Void
                        </button>
                      ) : (
                        <span className="text-xs text-ink/35">Voided</span>
                      )
                  } as Column<RegisterPerson>
                ]
              : [])
          ]}
          rows={entry.present}
          getRowId={(person) => person.id}
          caption={`Who checked in to ${entry.session.title}. Click a column heading to sort.`}
          searchPlaceholder="Filter attendees..."
          noun="attendees"
          pageSize={20}
          emptyState={<p className="font-sans-ui text-sm font-semibold text-ink/60">Nobody yet.</p>}
        />
        {canManage && (
          <form onSubmit={addManually} className="mt-4 flex flex-wrap items-end gap-2 border-t border-moss/10 pt-4">
            <label className="grid gap-1 text-xs font-bold uppercase tracking-[0.12em] text-ink/50">
              Add someone manually
              <input value={addingName} onChange={(event) => setAddingName(event.target.value)} placeholder="Full name" className="focus-ring rounded-2xl border border-moss/15 px-3 py-2 text-sm font-normal normal-case tracking-normal text-ink" />
            </label>
            <input value={addingPhone} onChange={(event) => setAddingPhone(event.target.value)} placeholder="Phone" className="focus-ring rounded-2xl border border-moss/15 px-3 py-2 text-sm text-ink" />
            <button type="submit" disabled={!addingName.trim()} className="focus-ring rounded-full bg-ink px-4 py-2 text-sm font-bold text-white disabled:opacity-60">Add</button>
          </form>
        )}
      </Disclosure>

      <Disclosure open={openAbsent} onToggle={() => setOpenAbsent((value) => !value)} label={`Members not here (${entry.absent.length})`}>
        {entry.absent.length === 0 ? (
          <p className="text-sm font-semibold text-moss">Everyone on the roster checked in.</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {entry.absent.map((member) => (
              <li key={member.id} className="rounded-2xl bg-cloud px-4 py-2 text-sm">
                <span className="font-semibold text-ink">{member.name}</span>
                {member.phone && <span className="ml-2 tabular-nums text-ink/60">{member.phone}</span>}
              </li>
            ))}
          </ul>
        )}
      </Disclosure>
    </article>
  );
}

/**
 * Rename a gathering.
 *
 * Safe to do at any time, and the note on screen says so: attendance rows key
 * on the gathering's id and carry their own name and time snapshots, so a
 * rename cannot rewrite anybody's record. Staff asked before using it.
 */
function RenameForm({ entry, onAct, onClose }: { entry: RegisterEntry; onAct: (payload: ActionPayload) => Promise<boolean>; onClose: () => void }) {
  const [title, setTitle] = useState(entry.session.title);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true);
    const done = await onAct({ action: "rename", sessionId: entry.session.id, title: title.trim() });
    setBusy(false);
    if (done) onClose();
  }

  return (
    <form onSubmit={submit} className="glass-inset mt-4 grid gap-3 rounded-2xl p-4">
      <label className="grid gap-1 text-xs font-bold uppercase tracking-[0.12em] text-ink/50">
        New name
        <input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          className="focus-ring rounded-2xl border border-moss/15 px-3 py-2 text-sm font-normal normal-case tracking-normal text-ink"
          maxLength={160}
          required
        />
      </label>
      <p className="text-xs font-semibold text-ink/55">Renaming changes the heading only. Every check-in already recorded stays exactly as it is.</p>
      <FormButtons busy={busy} label="Save name" onClose={onClose} />
    </form>
  );
}

/**
 * Split one gathering in two at a moment in time.
 *
 * The rolling window cannot tell that the 9am service ended and the 11am one
 * began -- it only knows four hours passed. This is where that gets corrected.
 * The time input is local, so what staff type is what they saw on the clock.
 */
function SplitForm({ entry, onAct, onClose }: { entry: RegisterEntry; onAct: (payload: ActionPayload) => Promise<boolean>; onClose: () => void }) {
  const [cutOff, setCutOff] = useState("");
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = new Date(cutOff);
    if (!cutOff || Number.isNaN(parsed.getTime()) || !title.trim() || busy) return;
    setBusy(true);
    const done = await onAct({
      action: "split",
      sessionId: entry.session.id,
      // datetime-local has no zone; toISOString reads it in the browser's, which
      // is the church's, which is the one the times on screen are shown in.
      cutOffIso: parsed.toISOString(),
      newTitle: title.trim()
    });
    setBusy(false);
    if (done) onClose();
  }

  return (
    <form onSubmit={submit} className="glass-inset mt-4 grid gap-3 rounded-2xl p-4 sm:grid-cols-2">
      <label className="grid gap-1 text-xs font-bold uppercase tracking-[0.12em] text-ink/50">
        Everyone from this time onwards
        <input
          type="datetime-local"
          value={cutOff}
          onChange={(event) => setCutOff(event.target.value)}
          className="focus-ring rounded-2xl border border-moss/15 px-3 py-2 text-sm font-normal normal-case tracking-normal text-ink"
          required
        />
      </label>
      <label className="grid gap-1 text-xs font-bold uppercase tracking-[0.12em] text-ink/50">
        Name for the second gathering
        <input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Second Service"
          className="focus-ring rounded-2xl border border-moss/15 px-3 py-2 text-sm font-normal normal-case tracking-normal text-ink"
          maxLength={160}
          required
        />
      </label>
      <p className="text-xs font-semibold text-ink/55 sm:col-span-2">
        Everyone who checked in at or after that time moves across. The new gathering is closed, not open — it is a record of something that already happened.
      </p>
      <div className="sm:col-span-2">
        <FormButtons busy={busy} label="Split gathering" onClose={onClose} />
      </div>
    </form>
  );
}

/**
 * Move every record from another gathering into this one.
 *
 * Anyone who ends up recorded twice -- they checked in, the window rolled over,
 * they scanned again -- is collapsed to a single row, so merging cannot inflate
 * the headcount. The other gathering is closed, not deleted, so the trail of
 * where its people went stays readable.
 */
function MergeForm({ entry, others, onAct, onClose }: { entry: RegisterEntry; others: RegisterEntry[]; onAct: (payload: ActionPayload) => Promise<boolean>; onClose: () => void }) {
  const [sourceId, setSourceId] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!sourceId || busy) return;
    setBusy(true);
    const done = await onAct({ action: "merge", sourceId, targetId: entry.session.id });
    setBusy(false);
    if (done) onClose();
  }

  return (
    <form onSubmit={submit} className="glass-inset mt-4 grid gap-3 rounded-2xl p-4">
      <label className="grid gap-1 text-xs font-bold uppercase tracking-[0.12em] text-ink/50">
        Move everyone from
        <select
          value={sourceId}
          onChange={(event) => setSourceId(event.target.value)}
          className="focus-ring rounded-2xl border border-moss/15 px-3 py-2 text-sm font-normal normal-case tracking-normal text-ink"
          required
        >
          <option value="">Choose a gathering…</option>
          {others.map((item) => (
            <option key={item.session.id} value={item.session.id}>
              {item.session.title} — {item.session.eventDate} ({item.counts.present})
            </option>
          ))}
        </select>
      </label>
      <p className="text-xs font-semibold text-ink/55">
        Into <span className="font-bold text-ink">{entry.session.title}</span>. Anyone recorded in both is counted once; the other gathering is closed, not deleted.
      </p>
      <FormButtons busy={busy} label="Merge into this gathering" onClose={onClose} />
    </form>
  );
}

function FormButtons({ busy, label, onClose }: { busy: boolean; label: string; onClose: () => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      <button type="submit" disabled={busy} className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-4 text-sm font-bold text-white disabled:opacity-60">
        {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        {busy ? "Saving…" : label}
      </button>
      <button type="button" onClick={onClose} className="focus-ring min-h-11 rounded-full border border-moss/20 bg-white px-4 text-sm font-bold text-ink">
        Cancel
      </button>
    </div>
  );
}

// StatusBadge only knows the stored statuses; this shows the state that
// matters to staff -- whether the code works right now.
function StateBadge({ state }: { state: string }) {
  const tone = state === "Open"
    ? "bg-moss/10 text-moss"
    : state === "Draft"
      ? "bg-gold/20 text-ink"
      : "bg-clay/15 text-clay";
  return <span className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-[0.12em] ${tone}`}>{state}</span>;
}

function Figure({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="rounded-2xl bg-cloud px-4 py-3">
      <dt className="text-xs font-bold uppercase tracking-[0.12em] text-ink/50">{label}</dt>
      <dd className={`mt-1 text-3xl font-black tabular-nums ${tone}`}>{value}</dd>
    </div>
  );
}

function Disclosure({ open, onToggle, label, children }: { open: boolean; onToggle: () => void; label: string; children: ReactNode }) {
  return (
    <div className="mt-4 border-t border-moss/10 pt-3">
      <button type="button" onClick={onToggle} aria-expanded={open} className="focus-ring inline-flex items-center gap-2 text-sm font-bold text-ink">
        {open ? <ChevronDown className="h-4 w-4" aria-hidden /> : <ChevronRight className="h-4 w-4" aria-hidden />}
        {label}
      </button>
      {open && <div className="mt-3">{children}</div>}
    </div>
  );
}
