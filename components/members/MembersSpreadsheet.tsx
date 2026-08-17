"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Download, Search } from "lucide-react";
import type { Member, MemberLookups } from "@/lib/types";

type ColumnKey =
  | "fullName"
  | "phone"
  | "email"
  | "gender"
  | "location"
  | "department"
  | "growthGroup"
  | "dateJoined"
  | "membershipStatus"
  | "baptismStatus"
  | "leadershipRole"
  | "serviceUnit"
  | "emergencyContact"
  | "isPublic"
  | "address"
  | "notes";

const columns: Array<{ key: ColumnKey; label: string; numeric?: boolean }> = [
  { key: "fullName", label: "Full name" },
  { key: "phone", label: "Phone", numeric: true },
  { key: "email", label: "Email" },
  { key: "gender", label: "Gender" },
  { key: "location", label: "Location" },
  { key: "department", label: "Department" },
  { key: "growthGroup", label: "Growth group" },
  { key: "dateJoined", label: "Date joined", numeric: true },
  { key: "membershipStatus", label: "Membership status" },
  { key: "baptismStatus", label: "Baptism status" },
  { key: "leadershipRole", label: "Leadership role" },
  { key: "serviceUnit", label: "Service unit" },
  { key: "emergencyContact", label: "Emergency contact" },
  { key: "isPublic", label: "Public profile" },
  { key: "address", label: "Address" },
  { key: "notes", label: "Notes" }
];

/** Spreadsheet-style grid. The first real <table> in this codebase. */
export function MembersSpreadsheet({
  members,
  lookups,
  onOpen,
  exportHref
}: {
  members: Member[];
  lookups: MemberLookups;
  onOpen: (id: string) => void;
  exportHref: string;
}) {
  const [sortKey, setSortKey] = useState<ColumnKey>("fullName");
  const [sortAsc, setSortAsc] = useState(true);
  const [query, setQuery] = useState("");

  const departmentNames = useMemo(() => new Map(lookups.departments.map((row) => [row.id, row.name])), [lookups.departments]);
  const growthGroupNames = useMemo(() => new Map(lookups.growthGroups.map((row) => [row.id, row.name])), [lookups.growthGroups]);

  const rows = useMemo(() => {
    const resolve = (names: Map<string, string>, id: string) => (id ? names.get(id) || id : "");
    return members.map((member) => ({
      id: member.id,
      fullName: member.fullName,
      phone: member.phone,
      email: member.email,
      gender: member.gender,
      location: member.location,
      department: resolve(departmentNames, member.departmentId),
      growthGroup: resolve(growthGroupNames, member.growthGroupId),
      dateJoined: member.dateJoined || (member.createdAt ? member.createdAt.slice(0, 10) : ""),
      membershipStatus: member.membershipStatus,
      baptismStatus: member.baptismStatus,
      leadershipRole: member.leadershipRole,
      serviceUnit: member.serviceUnit,
      emergencyContact: member.emergencyContact,
      isPublic: member.isPublic ? "Yes" : "No",
      address: member.address,
      notes: member.notes
    }));
  }, [members, departmentNames, growthGroupNames]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = needle
      ? rows.filter((row) => columns.some((column) => String(row[column.key] || "").toLowerCase().includes(needle)))
      : rows;

    return [...filtered].sort((a, b) => {
      const left = String(a[sortKey] || "");
      const right = String(b[sortKey] || "");
      const compared = left.localeCompare(right, undefined, { numeric: true, sensitivity: "base" });
      return sortAsc ? compared : -compared;
    });
  }, [rows, query, sortKey, sortAsc]);

  function toggleSort(key: ColumnKey) {
    if (key === sortKey) {
      setSortAsc((current) => !current);
      return;
    }
    setSortKey(key);
    setSortAsc(true);
  }

  return (
    <section className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="relative flex min-w-60 flex-1 items-center">
          <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-4 text-ink/40" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filter members..."
            aria-label="Filter members"
            className="focus-ring min-h-11 w-full rounded-2xl border border-moss/15 bg-white pl-11 pr-4 py-3 text-sm text-ink"
          />
        </label>
        <a
          href={exportHref}
          download
          className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-2xl bg-ink px-5 py-3 text-sm font-semibold text-white transition-[opacity,transform] duration-200 active:scale-[0.96]"
        >
          <Download size={17} aria-hidden="true" /> Download .xlsx
        </a>
      </div>

      <p className="text-sm text-ink/60">
        Showing <span className="font-sans-ui font-bold tabular-nums text-ink">{visible.length}</span> of{" "}
        <span className="font-sans-ui font-bold tabular-nums text-ink">{rows.length}</span> members. Click any row to open it.
      </p>

      <div className="scrollbar-thin overflow-x-auto rounded-3xl bg-white p-5 shadow-soft">
        <table className="w-full min-w-[1600px] border-collapse text-sm">
          <caption className="sr-only">Members spreadsheet. Click a column heading to sort, or a row to open the member.</caption>
          <thead>
            <tr>
              {columns.map((column) => {
                const active = sortKey === column.key;
                return (
                  <th key={column.key} scope="col" className="sticky top-0 z-10 border border-cloud bg-smoke p-0 text-left">
                    <button
                      type="button"
                      onClick={() => toggleSort(column.key)}
                      aria-sort={active ? (sortAsc ? "ascending" : "descending") : "none"}
                      className="focus-ring flex w-full items-center gap-1.5 whitespace-nowrap px-3 py-2 font-bold text-ink"
                    >
                      {column.label}
                      {active ? (
                        sortAsc ? (
                          <ArrowUp size={13} aria-hidden="true" />
                        ) : (
                          <ArrowDown size={13} aria-hidden="true" />
                        )
                      ) : null}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="border border-cloud px-3 py-6 text-center font-semibold text-ink/60">
                  {rows.length === 0 ? "No members yet." : "No members match that filter."}
                </td>
              </tr>
            ) : (
              visible.map((row) => (
                <tr
                  key={row.id}
                  onClick={() => onOpen(row.id)}
                  tabIndex={0}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onOpen(row.id);
                    }
                  }}
                  className="focus-ring cursor-pointer odd:bg-cream hover:bg-moss/[0.07]"
                >
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className={`max-w-80 truncate border border-cloud px-3 py-2 text-ink/80 ${column.numeric ? "font-sans-ui tabular-nums" : ""}`}
                      title={String(row[column.key] || "")}
                    >
                      {String(row[column.key] || "")}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
