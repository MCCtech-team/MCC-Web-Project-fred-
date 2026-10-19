import { supabaseAdmin } from "./supabase";
import { MOSAIC_WORKSPACE_ID } from "./tenant";
import type { AdminUser } from "./types";

/**
 * Append-only audit trail.
 *
 * The application had no record of who read or changed what: an admin could
 * export the member register and leave no trace. Writes are deliberately
 * fail-open -- if the `audit_events` table has not been created yet, the action
 * still succeeds and the failure is logged. Losing an audit row is bad; losing
 * the ability to check a member in on Sunday morning is worse.
 *
 * Never put a name, phone, email or free text in `detail`. Ids and counts only.
 */
export type AuditAction =
  | "auth.sign_in"
  | "auth.sign_in_failed"
  | "auth.sign_out"
  | "auth.password_changed"
  | "admin.created"
  | "admin.updated"
  | "member.viewed"
  | "member.updated"
  | "member.trashed"
  | "member.restored"
  | "member.purged"
  | "member.decided"
  | "record.created"
  | "record.updated"
  | "record.deleted"
  | "export.members"
  | "export.attendance"
  | "media.uploaded"
  | "media.viewed"
  | "attendance.voided"
  | "attendance.session_changed"
  | "ai.generated"
  | "settings.updated";

export type AuditEvent = {
  action: AuditAction;
  subjectType: string;
  subjectId?: string;
  actorId?: string | null;
  actorRole?: string | null;
  detail?: Record<string, string | number | boolean | null>;
};

export async function recordAuditEvent(event: AuditEvent): Promise<void> {
  const client = supabaseAdmin();
  if (!client) {
    console.info(`[audit] ${event.action} ${event.subjectType} ${event.subjectId || ""}`.trim());
    return;
  }

  try {
    const { error } = await client.from("audit_events").insert({
      workspace_id: MOSAIC_WORKSPACE_ID,
      actor_id: event.actorId || null,
      actor_role: event.actorRole || null,
      action: event.action,
      subject_type: event.subjectType,
      subject_id: event.subjectId || null,
      detail: event.detail || {}
    });

    // A missing table is expected before the migration is applied. Anything
    // else is logged once per call so it shows up in the platform log.
    if (error) console.error(`[audit] write failed: ${error.message}`);
  } catch (error) {
    // A transport rejection is still a lost audit row, not a reason to fail the
    // login or upload that already succeeded. The caller must never 500 because
    // the audit insert threw.
    console.error(`[audit] write threw: ${error instanceof Error ? error.message : "unknown"}`);
  }
}

export function auditAdmin(
  admin: Pick<AdminUser, "id" | "role">,
  action: AuditAction,
  subjectType: string,
  subjectId?: string,
  detail?: AuditEvent["detail"]
) {
  return recordAuditEvent({
    action,
    subjectType,
    subjectId,
    actorId: admin.id,
    actorRole: admin.role,
    detail
  });
}
