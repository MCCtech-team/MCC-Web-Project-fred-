import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminAccess } from "@/lib/adminGuard";
import { canManageCollection, hasPermission } from "@/lib/permissions";
import { readDb, saveRecordItem } from "@/lib/store";
import { sanitizeSupabaseError } from "@/lib/supabase";
import { jsonDepth, readJsonBody } from "@/lib/http";
import { applyDepartmentReportOwnership } from "@/lib/reportAccess";
import { redactForRole } from "@/lib/redact";
import { auditAdmin } from "@/lib/audit";
import type { AuditAction } from "@/lib/audit";

const ArrayCollectionSchema = z.enum([
  "siteSections",
  "events",
  "departments",
  "resources",
  "visitors",
  "messageTemplates",
  "bibleReadings",
  "givingItems",
  "announcements",
  "mediaAssets",
  "aiChatLogs",
  "aiKnowledgeBase",
  "members",
  "firstTimers",
  "followUpActions",
  "attendanceSessions",
  "attendanceRecords",
  "memberHealthSnapshots",
  "growthGroups",
  "growthGroupAttendance",
  "departmentReports",
  "secretariatReportCycles",
  "consolidatedReports",
  "meetingMinutes",
  "churchTasks",
  "customForms",
  "customFormResponses",
  "paymentQrSettings",
  "communicationLogs",
  // These three joined "announcements" as writable once they got real tables in
  // 20260818_content_collections.sql. announcements had been in this list all
  // along with nothing behind it, so its saves were accepted and discarded.
  "affirmations",
  "businesses",
  "messages"
]);

const RecordSchema = z.object({
  collection: z.union([ArrayCollectionSchema, z.literal("settings")]),
  action: z.enum(["create", "update", "delete"]),
  id: z.string().max(100).optional(),
  record: z.record(z.any())
});

const writeActions: Record<"create" | "update" | "delete", AuditAction> = {
  create: "record.created",
  update: "record.updated",
  delete: "record.deleted"
};

export async function GET() {
  // The forced-password-change gate was missing here, so a bootstrap account
  // could keep its temporary password and still read the database.
  const gate = await requireAdminAccess();
  if (gate.error) return gate.error;
  const db = await readDb();
  // Collections the role cannot view are emptied before the response leaves
  // the server; settings secrets are stripped too.
  return NextResponse.json({ db: redactForRole(db, gate.admin.role), admin: gate.admin });
}

export async function POST(request: Request) {
  const gate = await requireAdminAccess();
  if (gate.error) return gate.error;

  const parsed = await readJsonBody(request, 256 * 1024);
  if (!parsed.ok) return parsed.response;

  const body = RecordSchema.safeParse(parsed.data);
  if (!body.success) return NextResponse.json({ error: "Invalid record payload." }, { status: 400 });

  const { collection, action, id, record } = body.data;

  if (JSON.stringify(record).length > 128 * 1024 || jsonDepth(record) > 8) {
    return NextResponse.json({ error: "This record is too large or too deeply nested." }, { status: 413 });
  }

  // Members are never created or hard-deleted from the admin: creation is public
  // self-registration, deletion is soft delete via /api/admin/members/[id]/trash.
  // Updates still flow through here normally, and other collections are unaffected.
  if (collection === "members" && action === "delete") {
    return NextResponse.json({ error: "Failed to delete: members are moved to Trash from the Members panel." }, { status: 400 });
  }
  if (collection === "members" && action === "create") {
    return NextResponse.json({ error: "Failed to save: members self-register. Admins cannot create member records." }, { status: 400 });
  }

  // Deny by default. The previous check read `if (permission && ...)`, so a
  // collection missing from the map skipped the gate entirely -- which was the
  // case for eleven of them, including events, departments and the public
  // knowledge base.
  if (!canManageCollection(gate.admin.role, collection)) {
    const verb = action === "delete" ? "delete" : "save";
    return NextResponse.json({ error: `You do not have permission to ${verb} this record.` }, { status: 403 });
  }

  // Only the upload endpoint may write a media row: it is the path that put the
  // bytes in storage and knows the real object path. A generic write could
  // plant a `file_url` pointing at any private object, which the file route
  // would then sign. Deletion keeps flowing through here.
  if (collection === "mediaAssets" && action !== "delete") {
    return NextResponse.json({ error: "Media rows are created by the upload endpoint and cannot be edited here." }, { status: 400 });
  }

  // Submitting a report is not authority to destroy somebody else's. There is
  // no admin-to-department mapping to check ownership against, so deletion is
  // restricted to the role that owns the reporting cycle.
  if (collection === "departmentReports" && action === "delete" && !hasPermission(gate.admin.role, "manage_secretariat_reports")) {
    return NextResponse.json({ error: "Only the secretariat can delete a department report." }, { status: 403 });
  }

  // Department leaders may submit reports; `submitted_by` is what makes a
  // report theirs. Stamp it on create and refuse edits to someone else's.
  if (collection === "departmentReports") {
    const ownershipError = await applyDepartmentReportOwnership(gate.admin, action, id, record);
    if (ownershipError) return NextResponse.json({ error: ownershipError }, { status: 403 });
  }

  try {
    // Returns the saved row only. This used to run a full readDb() -- 29
    // selects -- and ship the entire database back so the client could replace
    // its whole state, which made a one-field edit cost ~31 round trips.
    const saved = await saveRecordItem(collection, action, id, record);
    await auditAdmin(
      gate.admin,
      collection === "settings" ? "settings.updated" : writeActions[action],
      collection,
      saved.id || id
    );
    return NextResponse.json({ saved });
  } catch (error) {
    const prefix = action === "delete" ? "Failed to delete" : "Failed to save";
    return NextResponse.json({ error: `${prefix}: ${sanitizeSupabaseError(error)}` }, { status: 500 });
  }
}
