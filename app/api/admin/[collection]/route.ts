import { NextResponse } from "next/server";
import { currentAdmin } from "@/lib/auth";
import { hasPermission, type PermissionKey } from "@/lib/permissions";
import { readCollection, readDb, saveRecord } from "@/lib/store";
import { sanitizeSupabaseError } from "@/lib/supabase";

const routeCollections: Record<string, { collection: string; permission: PermissionKey }> = {
  "members": { collection: "members", permission: "manage_members" },
  "first-timers": { collection: "firstTimers", permission: "manage_first_timers" },
  "follow-up-actions": { collection: "followUpActions", permission: "manage_follow_up" },
  "attendance-sessions": { collection: "attendanceSessions", permission: "manage_attendance" },
  "attendance-records": { collection: "attendanceRecords", permission: "manage_attendance" },
  "member-health": { collection: "memberHealthSnapshots", permission: "view_member_health" },
  "growth-groups": { collection: "growthGroups", permission: "manage_growth_groups" },
  "growth-group-attendance": { collection: "growthGroupAttendance", permission: "manage_growth_groups" },
  "department-reports": { collection: "departmentReports", permission: "submit_department_reports" },
  "report-cycles": { collection: "secretariatReportCycles", permission: "manage_secretariat_reports" },
  "meeting-minutes": { collection: "meetingMinutes", permission: "manage_meeting_minutes" },
  "church-tasks": { collection: "churchTasks", permission: "manage_church_tasks" },
  "custom-forms": { collection: "customForms", permission: "manage_forms" },
  "custom-form-responses": { collection: "customFormResponses", permission: "view_form_responses" },
  "payment-qr-settings": { collection: "paymentQrSettings", permission: "manage_payment_qr" }
};

async function resolve(request: Request, params: Promise<{ collection: string }>) {
  const admin = await currentAdmin();
  if (!admin) return { error: NextResponse.json({ ok: false, error: "Admin login required." }, { status: 401 }) };
  if (admin.mustChangePassword) return { error: NextResponse.json({ ok: false, error: "Change your password first." }, { status: 403 }) };
  const { collection } = await params;
  const config = routeCollections[collection];
  if (!config) return { error: NextResponse.json({ ok: false, error: "Unsupported admin module." }, { status: 404 }) };
  if (!hasPermission(admin.role, config.permission)) {
    return { error: NextResponse.json({ ok: false, error: "You do not have permission for this admin module." }, { status: 403 }) };
  }
  return { admin, config };
}

export async function GET(request: Request, context: { params: Promise<{ collection: string }> }) {
  const resolved = await resolve(request, context.params);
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

export async function POST(request: Request, context: { params: Promise<{ collection: string }> }) {
  const resolved = await resolve(request, context.params);
  if (resolved.error) return resolved.error;
  const blocked = memberGuard(resolved.config.collection, "create");
  if (blocked) return blocked;
  try {
    const body = await request.json();
    const db = await saveRecord(resolved.config.collection, "create", undefined, body);
    return NextResponse.json({ ok: true, data: db[resolved.config.collection as keyof typeof db], db });
  } catch (error) {
    return NextResponse.json({ ok: false, error: `Failed to save: ${sanitizeSupabaseError(error)}` }, { status: 500 });
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ collection: string }> }) {
  const resolved = await resolve(request, context.params);
  if (resolved.error) return resolved.error;
  try {
    const body = await request.json();
    const id = String(body.id || "");
    if (!id) return NextResponse.json({ ok: false, error: "Record id is required." }, { status: 400 });
    const db = await saveRecord(resolved.config.collection, "update", id, body);
    return NextResponse.json({ ok: true, data: db[resolved.config.collection as keyof typeof db], db });
  } catch (error) {
    return NextResponse.json({ ok: false, error: `Failed to save: ${sanitizeSupabaseError(error)}` }, { status: 500 });
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ collection: string }> }) {
  const resolved = await resolve(request, context.params);
  if (resolved.error) return resolved.error;
  const blocked = memberGuard(resolved.config.collection, "delete");
  if (blocked) return blocked;
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id") || "";
    if (!id) return NextResponse.json({ ok: false, error: "Record id is required." }, { status: 400 });
    const db = await saveRecord(resolved.config.collection, "delete", id, {});
    return NextResponse.json({ ok: true, data: db[resolved.config.collection as keyof typeof db], db });
  } catch (error) {
    return NextResponse.json({ ok: false, error: `Failed to delete: ${sanitizeSupabaseError(error)}` }, { status: 500 });
  }
}
