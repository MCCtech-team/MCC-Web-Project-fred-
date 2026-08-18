import { NextResponse } from "next/server";
import { z } from "zod";
import { currentAdmin } from "@/lib/auth";
import { canManageCollection, canViewCollection } from "@/lib/permissions";
import { readDb, saveRecordItem } from "@/lib/store";
import type { AdminRole, Database } from "@/lib/types";
import { sanitizeSupabaseError } from "@/lib/supabase";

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
  id: z.string().optional(),
  record: z.record(z.any())
});

export async function GET() {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: "Admin login required." }, { status: 401 });
  const db = await readDb();
  // This used to hand every logged-in admin the entire database, so a
  // finance_admin -- one permission, for payment QR codes -- could read every
  // member's phone number, the visitor inbox and the admin user list straight
  // from the API. Collections the role cannot view are emptied before the
  // response leaves the server.
  return NextResponse.json({ db: redactForRole(db, admin.role), admin });
}

function redactForRole(db: Database, role: AdminRole): Database {
  const redacted = { ...db };
  (Object.keys(redacted) as (keyof Database)[]).forEach((key) => {
    if (!Array.isArray(redacted[key])) return;
    if (!canViewCollection(role, key)) (redacted[key] as unknown[]) = [];
  });
  // settings stays: it is a single object of church name, service times and
  // location -- all of it already public on the website -- and the admin shell
  // reads it to render at all.
  return redacted;
}

export async function POST(request: Request) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: "Admin login required." }, { status: 401 });
  if (admin.mustChangePassword) return NextResponse.json({ error: "Change your password before using the dashboard." }, { status: 403 });

  const body = RecordSchema.safeParse(await request.json());
  if (!body.success) return NextResponse.json({ error: "Invalid record payload." }, { status: 400 });

  const { collection, action, id, record } = body.data;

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
  if (!canManageCollection(admin.role, collection)) {
    const verb = action === "delete" ? "delete" : "save";
    return NextResponse.json({ error: `You do not have permission to ${verb} this record.` }, { status: 403 });
  }
  try {
    // Returns the saved row only. This used to run a full readDb() -- 29
    // selects -- and ship the entire database back so the client could replace
    // its whole state, which made a one-field edit cost ~31 round trips. It
    // also meant every successful write doubled as a read of everything else,
    // so the response had to be redacted; a single record needs no such
    // treatment because the caller already passed the permission gate above
    // for exactly this collection.
    const saved = await saveRecordItem(collection, action, id, record);
    return NextResponse.json({ saved });
  } catch (error) {
    const prefix = action === "delete" ? "Failed to delete" : "Failed to save";
    return NextResponse.json({ error: `${prefix}: ${sanitizeSupabaseError(error)}` }, { status: 500 });
  }
}
