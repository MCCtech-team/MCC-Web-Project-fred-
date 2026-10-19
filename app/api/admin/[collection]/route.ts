import { NextResponse } from "next/server";
import { currentAdmin } from "@/lib/auth";
import { hasPermission, type PermissionKey } from "@/lib/permissions";
import { readCollection, readDb, saveRecordItem } from "@/lib/store";
import { sanitizeSupabaseError } from "@/lib/supabase";
import { readJsonBody } from "@/lib/http";
import { applyDepartmentReportOwnership } from "@/lib/reportAccess";
import { auditAdmin } from "@/lib/audit";
import type { AuditAction } from "@/lib/audit";

/**
 * Read and write permissions are separate.
 *
 * The old table had one permission per module, so `member-health` and
 * `custom-form-responses` authorised every verb with a *view* key: a
 * growth-group leader could rewrite health snapshots and a secretariat user
 * could modify form responses. A module that has a view permission must use it
 * only for GET.
 */
const routeCollections: Record<string, { collection: string; view: PermissionKey; manage: PermissionKey }> = {
  "members": { collection: "members", view: "view_members", manage: "manage_members" },
  "first-timers": { collection: "firstTimers", view: "view_first_timers", manage: "manage_first_timers" },
  "follow-up-actions": { collection: "followUpActions", view: "view_follow_up", manage: "manage_follow_up" },
  "attendance-sessions": { collection: "attendanceSessions", view: "view_attendance", manage: "manage_attendance" },
  "attendance-records": { collection: "attendanceRecords", view: "view_attendance", manage: "manage_attendance" },
  "member-health": { collection: "memberHealthSnapshots", view: "view_member_health", manage: "manage_members" },
  "growth-groups": { collection: "growthGroups", view: "view_growth_groups", manage: "manage_growth_groups" },
  "growth-group-attendance": { collection: "growthGroupAttendance", view: "view_growth_groups", manage: "manage_growth_groups" },
  "department-reports": { collection: "departmentReports", view: "view_department_reports", manage: "submit_department_reports" },
  "report-cycles": { collection: "secretariatReportCycles", view: "view_department_reports", manage: "manage_secretariat_reports" },
  "meeting-minutes": { collection: "meetingMinutes", view: "view_meeting_minutes", manage: "manage_meeting_minutes" },
  "church-tasks": { collection: "churchTasks", view: "view_church_tasks", manage: "manage_church_tasks" },
  "custom-forms": { collection: "customForms", view: "view_forms", manage: "manage_forms" },
  "custom-form-responses": { collection: "customFormResponses", view: "view_form_responses", manage: "manage_forms" },
  "payment-qr-settings": { collection: "paymentQrSettings", view: "manage_payment_qr", manage: "manage_payment_qr" }
};

const writeActions: Record<string, AuditAction> = {
  create: "record.created",
  update: "record.updated",
  delete: "record.deleted"
};

async function resolve(
  request: Request,
  params: Promise<{ collection: string }>,
  action: "read" | "write"
) {
  const admin = await currentAdmin();
  if (!admin) return { error: NextResponse.json({ ok: false, error: "Admin login required." }, { status: 401 }) };
  if (admin.mustChangePassword) return { error: NextResponse.json({ ok: false, error: "Change your password first." }, { status: 403 }) };
  const { collection } = await params;
  const config = routeCollections[collection];
  if (!config) return { error: NextResponse.json({ ok: false, error: "Unsupported admin module." }, { status: 404 }) };
  const required = action === "read" ? config.view : config.manage;
  if (!hasPermission(admin.role, required)) {
    return { error: NextResponse.json({ ok: false, error: "You do not have permission for this admin module." }, { status: 403 }) };
  }
  return { admin, config };
}

export async function GET(request: Request, context: { params: Promise<{ collection: string }> }) {
  const resolved = await resolve(request, context.params, "read");
  if (resolved.error) return resolved.error;
  // Reads only this collection. It used to call readDb(), which fans out 29
  // selects, and then return one of them -- discarding the other 28.
  try {
    const rows = await readCollection(resolved.config.collection);
    if (rows) return NextResponse.json({ ok: true, data: rows });
  } catch (error) {
    return NextResponse.json({ ok: false, error: `Failed to load: ${sanitizeSupabaseError(error)}` }, { status: 503 });
  }
  // No Supabase configured: the JSON store can only be read whole.
  const db = await readDb();
  return NextResponse.json({ ok: true, data: db[resolved.config.collection as keyof typeof db] });
}

/**
 * Members are read/updated here but never created or destroyed: creation is public
 * self-registration only, and deletion is soft delete through
 * /api/admin/members/[id]/trash. Keyed on the resolved collection so every other
 * module keeps full CRUD.
 */
function memberGuard(collection: string, action: "create" | "delete") {
  if (collection !== "members") return null;
  return action === "create"
    ? NextResponse.json({ ok: false, error: "Failed to save: members self-register. Admins cannot create member records." }, { status: 400 })
    : NextResponse.json({ ok: false, error: "Failed to delete: members are moved to Trash. Use POST /api/admin/members/[id]/trash." }, { status: 400 });
}

/**
 * Media rows are written by the upload endpoint, which is the only path that
 * puts the bytes in storage and records the path it wrote. Allowing the generic
 * CRUD façade to create or edit them let a media manager plant a `file_url` of
 * their choosing; the private-delivery route then treated that row as proof the
 * path was a real asset and minted a signed URL for it. Delete stays here so
 * the library can still remove an asset.
 */
function mediaGuard(collection: string, action: "create" | "update" | "delete") {
  if (collection !== "mediaAssets" || action === "delete") return null;
  return NextResponse.json(
    { ok: false, error: "Media rows are created by the upload endpoint and cannot be edited here." },
    { status: 400 }
  );
}

/**
 * Writes return the saved item only.
 *
 * They previously returned `db` as well -- the entire database, unredacted --
 * so a domain leader with one collection permission received members, prayer
 * requests and health snapshots in exchange for saving a task.
 */
async function write(
  request: Request,
  context: { params: Promise<{ collection: string }> },
  action: "create" | "update" | "delete"
) {
  const resolved = await resolve(request, context.params, "write");
  if (resolved.error) return resolved.error;
  if (action !== "update") {
    const blocked = memberGuard(resolved.config.collection, action);
    if (blocked) return blocked;
  }
  const mediaBlocked = mediaGuard(resolved.config.collection, action);
  if (mediaBlocked) return mediaBlocked;
  if (action === "delete" && resolved.config.collection === "departmentReports" && !hasPermission(resolved.admin.role, "manage_secretariat_reports")) {
    return NextResponse.json({ ok: false, error: "Only the secretariat can delete a department report." }, { status: 403 });
  }

  try {
    let id: string | undefined;
    let record: Record<string, unknown> = {};

    if (action === "delete") {
      id = new URL(request.url).searchParams.get("id") || "";
      if (!id) return NextResponse.json({ ok: false, error: "Record id is required." }, { status: 400 });
    } else {
      const parsed = await readJsonBody(request, 128 * 1024);
      if (!parsed.ok) return parsed.response;
      if (!parsed.data || typeof parsed.data !== "object" || Array.isArray(parsed.data)) {
        return NextResponse.json({ ok: false, error: "Invalid record payload." }, { status: 400 });
      }
      record = parsed.data as Record<string, unknown>;
      if (action === "update") {
        id = String(record.id || "");
        if (!id) return NextResponse.json({ ok: false, error: "Record id is required." }, { status: 400 });
      }
    }

    // `submit_department_reports` is authority over your own report, not every
    // department's. Ownership is recorded in `submitted_by`; on create it is
    // stamped from the session.
    if (resolved.config.collection === "departmentReports") {
      const ownershipError = await applyDepartmentReportOwnership(resolved.admin, action, id, record);
      if (ownershipError) return NextResponse.json({ ok: false, error: ownershipError }, { status: 403 });
    }

    const saved = await saveRecordItem(resolved.config.collection, action, id, record);
    await auditAdmin(resolved.admin, writeActions[action], resolved.config.collection, saved.id || id);
    return NextResponse.json({ ok: true, data: saved.item ?? null });
  } catch (error) {
    const prefix = action === "delete" ? "Failed to delete" : "Failed to save";
    return NextResponse.json({ ok: false, error: `${prefix}: ${sanitizeSupabaseError(error)}` }, { status: 500 });
  }
}

export async function POST(request: Request, context: { params: Promise<{ collection: string }> }) {
  return write(request, context, "create");
}

export async function PATCH(request: Request, context: { params: Promise<{ collection: string }> }) {
  return write(request, context, "update");
}

export async function DELETE(request: Request, context: { params: Promise<{ collection: string }> }) {
  return write(request, context, "delete");
}
