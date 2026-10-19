import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { z } from "zod";
import { auditAdmin } from "@/lib/audit";
import { requireMemberAccess } from "@/lib/memberAuth";
import { listAdminMembers, listMemberLookups, listTrashedMembers } from "@/lib/members";
import { sanitizeSupabaseError } from "@/lib/supabase";
import type { Member } from "@/lib/types";

// exceljs is a Node library, not edge-compatible.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ViewSchema = z.enum(["active", "trash"]).default("active");

const MOSS_ARGB = "FF304B43";
const CREAM_ARGB = "FFF7F3EA";

type Column = { header: string; key: string; width: number };

const baseColumns: Column[] = [
  { header: "Full name", key: "fullName", width: 26 },
  { header: "Phone", key: "phone", width: 18 },
  { header: "Email", key: "email", width: 30 },
  { header: "Gender", key: "gender", width: 12 },
  { header: "Address", key: "address", width: 40 },
  { header: "Location", key: "location", width: 20 },
  { header: "Department", key: "department", width: 22 },
  { header: "Growth group", key: "growthGroup", width: 22 },
  { header: "Date joined", key: "dateJoined", width: 14 },
  { header: "Membership status", key: "membershipStatus", width: 18 },
  { header: "Baptism status", key: "baptismStatus", width: 16 },
  { header: "Leadership role", key: "leadershipRole", width: 20 },
  { header: "Service unit", key: "serviceUnit", width: 20 },
  { header: "Emergency contact", key: "emergencyContact", width: 24 },
  { header: "Public profile", key: "isPublic", width: 14 },
  { header: "Notes", key: "notes", width: 46 },
  { header: "Created at", key: "createdAt", width: 22 },
  { header: "Updated at", key: "updatedAt", width: 22 }
];

const trashColumn: Column = { header: "Moved to trash", key: "deletedAt", width: 22 };

export async function GET(request: Request) {
  // Auth failures return JSON, so the client must check response.ok before
  // treating the body as a spreadsheet.
  const gate = await requireMemberAccess("view_members");
  if (gate.error) return gate.error;

  const { searchParams } = new URL(request.url);
  const view = ViewSchema.safeParse(searchParams.get("view") || undefined);
  if (!view.success) {
    return NextResponse.json({ ok: false, error: "view must be 'active' or 'trash'." }, { status: 400 });
  }
  const isTrash = view.data === "trash";

  try {
    const [members, lookups] = await Promise.all([
      isTrash ? listTrashedMembers() : listAdminMembers(),
      listMemberLookups()
    ]);

    const departmentNames = new Map(lookups.departments.map((row) => [row.id, row.name]));
    const growthGroupNames = new Map(lookups.growthGroups.map((row) => [row.id, row.name]));
    // Fall back to the raw id so a dangling reference is visible, not blank.
    const resolve = (names: Map<string, string>, id: string) => (id ? names.get(id) || id : "");

    const columns = isTrash ? [...baseColumns, trashColumn] : baseColumns;

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "MCC Admin";
    workbook.created = new Date();

    const sheet = workbook.addWorksheet(isTrash ? "Trash" : "Members", {
      views: [{ state: "frozen", ySplit: 1 }]
    });
    sheet.columns = columns;

    for (const member of members as Member[]) {
      sheet.addRow({
        fullName: member.fullName,
        phone: member.phone,
        email: member.email,
        gender: member.gender,
        address: member.address,
        location: member.location,
        department: resolve(departmentNames, member.departmentId),
        growthGroup: resolve(growthGroupNames, member.growthGroupId),
        dateJoined: member.dateJoined || "",
        membershipStatus: member.membershipStatus,
        baptismStatus: member.baptismStatus,
        leadershipRole: member.leadershipRole,
        serviceUnit: member.serviceUnit,
        emergencyContact: member.emergencyContact,
        isPublic: member.isPublic ? "Yes" : "No",
        notes: member.notes,
        createdAt: member.createdAt || "",
        updatedAt: member.updatedAt || "",
        deletedAt: member.deletedAt || ""
      });
    }

    const header = sheet.getRow(1);
    header.font = { bold: true, size: 11, color: { argb: "FFFFFFFF" } };
    header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: MOSS_ARGB } };
    header.alignment = { vertical: "middle" };
    header.height = 22;

    sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: columns.length } };
    sheet.getColumn("notes").alignment = { wrapText: true, vertical: "top" };
    sheet.getColumn("address").alignment = { wrapText: true, vertical: "top" };
    sheet.getColumn("dateJoined").numFmt = "yyyy-mm-dd";

    sheet.eachRow((row, rowNumber) => {
      if (rowNumber > 1 && rowNumber % 2 === 0) {
        row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: CREAM_ARGB } };
      }
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const filename = `mosaic-members-${view.data}-${new Date().toISOString().slice(0, 10)}.xlsx`;

    // The whole register, including addresses and emergency contacts, is
    // leaving the system. Record who took it and how many rows they took.
    await auditAdmin(gate.admin, "export.members", "members", view.data, {
      rows: members.length,
      view: view.data
    });

    return new NextResponse(buffer as ArrayBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Content-Length": String((buffer as ArrayBuffer).byteLength),
        "Cache-Control": "no-store"
      }
    });
  } catch (error) {
    return NextResponse.json({ ok: false, error: `Failed to export: ${sanitizeSupabaseError(error)}` }, { status: 500 });
  }
}
