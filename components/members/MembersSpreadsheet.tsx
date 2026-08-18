"use client";

import { useMemo } from "react";
import { Download } from "lucide-react";
import type { Member, MemberLookups } from "@/lib/types";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { LinkButton } from "@/components/ui/Button";
import { Badge, toneForStatus } from "@/components/ui/Badge";

type Row = {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  gender: string;
  location: string;
  department: string;
  growthGroup: string;
  dateJoined: string;
  membershipStatus: string;
  baptismStatus: string;
  leadershipRole: string;
  serviceUnit: string;
  emergencyContact: string;
  isPublic: string;
  address: string;
  notes: string;
};

const columns: Array<Column<Row>> = [
  { key: "fullName", label: "Full name", width: "w-56" },
  { key: "phone", label: "Phone", numeric: true },
  { key: "email", label: "Email" },
  {
    key: "membershipStatus",
    label: "Status",
    render: (row) => (
      <Badge tone={toneForStatus(row.membershipStatus)}>{row.membershipStatus.replaceAll("_", " ")}</Badge>
    )
  },
  { key: "gender", label: "Gender" },
  { key: "location", label: "Location" },
  { key: "department", label: "Department" },
  { key: "growthGroup", label: "Growth group" },
  { key: "dateJoined", label: "Date joined", numeric: true },
  { key: "baptismStatus", label: "Baptism status" },
  { key: "leadershipRole", label: "Leadership role" },
  { key: "serviceUnit", label: "Service unit" },
  { key: "emergencyContact", label: "Emergency contact" },
  { key: "isPublic", label: "Public profile" },
  { key: "address", label: "Address" },
  { key: "notes", label: "Notes" }
];

/**
 * Spreadsheet-style grid over the shared DataTable.
 *
 * This used to be the only real table in the codebase and carried its own
 * sorting, filtering and sticky-header implementation. All of that now lives in
 * components/ui/DataTable; what remains here is the members-specific part --
 * resolving department and growth-group ids to names, and the column list.
 *
 * Behaviour gained in the move: pagination, an explicit empty state, and a
 * "showing X of Y" line. Previously every member rendered at once.
 */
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
  const departmentNames = useMemo(
    () => new Map(lookups.departments.map((row) => [row.id, row.name])),
    [lookups.departments]
  );
  const growthGroupNames = useMemo(
    () => new Map(lookups.growthGroups.map((row) => [row.id, row.name])),
    [lookups.growthGroups]
  );

  const rows = useMemo<Row[]>(() => {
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

  return (
    <DataTable
      columns={columns}
      rows={rows}
      getRowId={(row) => row.id}
      onRowClick={(row) => onOpen(row.id)}
      caption="Members spreadsheet. Click a column heading to sort, or a row to open the member."
      searchPlaceholder="Filter members..."
      noun="members"
      pageSize={25}
      toolbar={
        <LinkButton href={exportHref} download variant="primary">
          <Download size={17} aria-hidden="true" /> Download .xlsx
        </LinkButton>
      }
    />
  );
}
