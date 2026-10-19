import { NextResponse } from "next/server";
import { z } from "zod";
import { listAttendanceRecordsForSession, listAttendanceRegister } from "@/lib/attendance";
import { auditAdmin } from "@/lib/audit";
import { csvFile } from "@/lib/csv";
import { requireMemberAccess } from "@/lib/memberAuth";
import { sanitizeSupabaseError } from "@/lib/supabase";

/**
 * One gathering's register, as a CSV.
 *
 * Server-side, replacing an export the admin panel built in the browser from
 * whatever rows it happened to be holding. That was wrong twice over: it
 * shipped voided rows with no indication they did not count, and it could only
 * ever export the page of records already loaded. This reads the gathering's
 * rows directly, which is also what escapes readDb()'s 300-row cap.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const QuerySchema = z.object({
  sessionId: z.string().uuid(),
  includeVoided: z.enum(["0", "1"]).default("0")
});

export async function GET(request: Request) {
  // Auth failures return JSON, so the client must check response.ok before
  // treating the body as a spreadsheet.
  const gate = await requireMemberAccess("view_attendance", "view attendance");
  if (gate.error) return gate.error;

  const { searchParams } = new URL(request.url);
  const parsed = QuerySchema.safeParse({
    sessionId: searchParams.get("sessionId") || "",
    includeVoided: searchParams.get("includeVoided") || "0"
  });
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "A valid gathering id is required." }, { status: 400 });
  }

  try {
    const [register, records] = await Promise.all([
      listAttendanceRegister(),
      listAttendanceRecordsForSession(parsed.data.sessionId)
    ]);
    const entry = register.find((item) => item.session.id === parsed.data.sessionId);
    if (!entry) return NextResponse.json({ ok: false, error: "Gathering not found." }, { status: 404 });

    const includeVoided = parsed.data.includeVoided === "1";
    const rows = includeVoided ? records : records.filter((record) => record.attendanceStatus !== "voided");

    // The status column is present either way. Without it a filtered export and
    // an unfiltered one look identical, and nobody reading the file later can
    // tell which one they were given.
    const header = ["Gathering", "Date", "Name", "Phone", "Email", "Type", "Status", "Checked in at"];
    const body = rows
      // Oldest first: a register is read in the order people arrived.
      .slice()
      .sort((a, b) => a.scanTime.localeCompare(b.scanTime))
      .map((record) => [
        entry.session.title,
        entry.session.eventDate,
        record.fullNameSnapshot,
        record.phoneSnapshot,
        record.emailSnapshot,
        record.personType.replaceAll("_", " "),
        record.attendanceStatus,
        record.scanTime
      ]);

    const slug = entry.session.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "gathering";
    const filename = `attendance-${entry.session.eventDate}-${slug}.csv`;

    // A register contains names, phones and emails leaving the system in a
    // file. Without this line the export was the one PII read that left no
    // trace at all.
    await auditAdmin(gate.admin, "export.attendance", "attendanceSession", parsed.data.sessionId, {
      rows: rows.length,
      includeVoided
    });

    return new NextResponse(csvFile(header, body), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store"
      }
    });
  } catch (error) {
    return NextResponse.json({ ok: false, error: `Failed to export attendance: ${sanitizeSupabaseError(error)}` }, { status: 500 });
  }
}
