"use client";

import { CalendarDays, Mail, Phone, Users } from "lucide-react";
import { StatusBadge } from "../StatusBadge";
import type { Member } from "@/lib/types";

/** Compact, scannable summary. Clicking opens the detail modal. */
export function MemberCard({
  member,
  departmentName,
  growthGroupName,
  onOpen
}: {
  member: Member;
  departmentName?: string;
  growthGroupName?: string;
  onOpen: (id: string) => void;
}) {
  const joined = member.dateJoined || (member.createdAt ? member.createdAt.slice(0, 10) : "");

  return (
    <button
      type="button"
      onClick={() => onOpen(member.id)}
      className="focus-ring min-w-0 rounded-3xl bg-white p-5 text-left shadow-soft transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 active:scale-[0.99]"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 break-words text-lg font-bold text-ink">{member.fullName || "Unnamed member"}</p>
        <StatusBadge status={member.membershipStatus} />
      </div>

      <div className="mt-3 grid gap-1.5 text-sm text-ink/70">
        {member.phone && (
          <span className="flex items-center gap-2">
            <Phone size={14} aria-hidden="true" className="shrink-0 text-moss" />
            <span className="font-sans-ui truncate tabular-nums">{member.phone}</span>
          </span>
        )}
        {member.email && (
          <span className="flex items-center gap-2">
            <Mail size={14} aria-hidden="true" className="shrink-0 text-moss" />
            <span className="truncate">{member.email}</span>
          </span>
        )}
        {(departmentName || growthGroupName) && (
          <span className="flex items-center gap-2">
            <Users size={14} aria-hidden="true" className="shrink-0 text-moss" />
            <span className="truncate">{[departmentName, growthGroupName].filter(Boolean).join(" / ")}</span>
          </span>
        )}
        {joined && (
          <span className="flex items-center gap-2">
            <CalendarDays size={14} aria-hidden="true" className="shrink-0 text-moss" />
            <span className="font-sans-ui tabular-nums">Joined {joined}</span>
          </span>
        )}
      </div>

      <p className="mt-4 text-xs font-bold uppercase tracking-[0.14em] text-moss">View details</p>
    </button>
  );
}
