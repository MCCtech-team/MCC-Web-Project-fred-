import { supabaseAdmin } from "./supabase";
import { readDb } from "./store";
import { hasPermission } from "./permissions";
import { MOSAIC_WORKSPACE_ID } from "./tenant";
import type { AdminUser } from "./types";

const DENIED = "You can only change a department report you submitted.";

/**
 * The linked-table value reaches the server in several spellings
 * (`departmentReports`, `department-reports`, `department_reports`). The
 * ownership check must recognise all of them: matching one literal alias let
 * the client's own value (`departmentReports`) skip the check entirely.
 */
export function isDepartmentReportLink(linkedTable: string | undefined) {
  return String(linkedTable || "").toLowerCase().replace(/[-_\s]/g, "") === "departmentreports";
}

/**
 * Department reports are submitted by one department leader and reviewed by the
 * secretariat. `submit_department_reports` is a write permission, but it was
 * being read as authority over *every* department's report: there is no
 * admin-to-department mapping, so any department leader could PATCH or delete
 * any other leader's report by id.
 *
 * The row records `submitted_by`. Until an admin-to-department mapping exists,
 * that id is the ownership check we can actually enforce:
 *
 * - on create, the submitter is stamped server-side from the session, for every
 *   role, so a caller cannot claim to be someone else or leave ownership blank;
 * - the secretariat (any role holding `manage_secretariat_reports`) may change
 *   any report;
 * - everyone else may change only a report they submitted.
 *
 * The lookup goes straight to the row rather than scanning a collection: the
 * identifier is a Postgres `uuid` and the database compares it
 * case-insensitively, so an in-memory string comparison would both miss the row
 * for an uppercased id (allowing the update through) and skip any rows outside
 * the PostgREST result window. A missing or unreadable row is denied -- when
 * ownership cannot be established, the safe reading is "no".
 */
export async function applyDepartmentReportOwnership(
  admin: AdminUser,
  action: "create" | "update" | "delete",
  id: string | undefined,
  record: Record<string, unknown>
): Promise<string | null> {
  if (action === "create") {
    // Stamp the session identity in the shape the Supabase writer prefers, and
    // drop the snake_case copy so the JSON-store fallback cannot keep a value
    // the caller supplied.
    delete record.submitted_by;
    record.submittedBy = admin.id;
    return null;
  }

  if (action === "update") {
    // Ownership is server-controlled. The writer merges the stored row back in,
    // so deleting these keys preserves the existing submitter instead of letting
    // the current owner hand the report to another admin id.
    delete record.submittedBy;
    delete record.submitted_by;
  }

  if (hasPermission(admin.role, "manage_secretariat_reports")) return null;
  if (!id) return "Record id is required.";

  const client = supabaseAdmin();
  if (client) {
    const result = await client
      .from("department_reports")
      .select("submitted_by")
      .eq("id", id)
      .eq("workspace_id", MOSAIC_WORKSPACE_ID)
      .maybeSingle<{ submitted_by?: string | null }>();
    if (result.error || !result.data) return DENIED;
    return String(result.data.submitted_by || "").toLowerCase() === admin.id.toLowerCase() ? null : DENIED;
  }

  const existing = (await readDb()).departmentReports.find(
    (row) => String(row.id || "").toLowerCase() === id.toLowerCase()
  );
  if (!existing) return DENIED;
  return String(existing.submittedBy || "").toLowerCase() === admin.id.toLowerCase() ? null : DENIED;
}
