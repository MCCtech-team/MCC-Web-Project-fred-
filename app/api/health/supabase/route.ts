import { NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/adminGuard";
import {
  getSupabaseSetupError,
  requiredSupabaseTables,
  sanitizeSupabaseError
} from "@/lib/supabase";
import { configuredAiProviders } from "@/lib/ai/aiRouter";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabaseServer";

const columnChecks: Record<string, string[]> = {
  visitors: ["id", "name", "email", "phone", "inquiry_type", "message", "source", "status", "follow_up_notes", "admin_response", "created_at", "updated_at"],
  ai_chat_logs: ["id", "visitor_name", "visitor_contact", "user_message", "bot_response", "status", "needs_admin_review", "admin_notes", "created_at"],
  ai_knowledge_base: ["id", "question", "answer", "category", "is_active", "created_at", "updated_at"],
  site_sections: ["id", "section_key", "title", "subtitle", "body", "metadata", "sort_order", "is_public", "updated_at"]
};

const optionalWorkflowColumns: Record<string, string[]> = {
  ai_chat_logs: ["admin_response", "updated_at"],
  ai_knowledge_base: ["approved_answer", "keywords", "status"],
  message_templates: ["status"],
  attendance_sessions: ["service_type", "session_date", "starts_at", "ends_at", "qr_status", "display_on_homepage"],
  attendance_records: ["member_id", "first_timer_id", "profile_submission_id", "full_name", "phone", "email", "checked_in_at", "check_in_method", "status", "updated_at"],
  payment_qr_settings: ["title", "image_url", "storage_path", "display_on_homepage", "status"],
  media_assets: ["file_name", "file_size", "storage_path", "visibility", "uploaded_at"],
  events: ["event_type", "starts_at", "ends_at", "is_recurring", "recurrence_rule", "visibility", "status", "display_on_homepage"]
};

export async function GET() {
  // Admin diagnostics expose the schema and provider configuration. They now
  // sit behind the same three-step gate as every other admin route, including
  // the forced password change and an explicit permission.
  const gate = await requireAdminAccess("manage_settings", "view system diagnostics");
  if (gate.error) return gate.error;

  const configured = isSupabaseConfigured();
  const checkedTables = [...requiredSupabaseTables];
  const missingTables: string[] = [];
  const missingColumns: Record<string, string[]> = {};
  const optionalMissingColumns: Record<string, string[]> = {};
  let canConnect = false;
  let lastError = getSupabaseSetupError();
  let storageBucketStatus = "not_checked";

  if (!configured) {
    return NextResponse.json({
      supabaseConfigured: false,
      canConnect,
      checkedTables,
      missingTables: checkedTables,
      missingColumns,
      optionalMissingColumns,
      lastError,
      aiKeyConfigured: configuredAiProviders().anthropic || configuredAiProviders().gemini,
      aiProvider: configuredAiProviders().active,
      storageBucketStatus,
      alertEmailConfigured: Boolean(process.env.ALERT_EMAIL_TO || process.env.ADMIN_ALERT_EMAIL)
    });
  }

  try {
    const client = createSupabaseServerClient();
    for (const table of checkedTables) {
      const tableCheck = await client.from(table).select("id", { head: true }).limit(1);
      if (tableCheck.error) {
        missingTables.push(table);
        lastError = sanitizeSupabaseError(tableCheck.error);
        continue;
      }

      const requiredColumns = columnChecks[table] || [];
      for (const column of requiredColumns) {
        const columnCheck = await client.from(table).select(column, { head: true }).limit(1);
        if (columnCheck.error) {
          missingColumns[table] = [...(missingColumns[table] || []), column];
          lastError = sanitizeSupabaseError(columnCheck.error);
        }
      }

      const optionalColumns = optionalWorkflowColumns[table] || [];
      for (const column of optionalColumns) {
        const columnCheck = await client.from(table).select(column, { head: true }).limit(1);
        if (columnCheck.error) {
          optionalMissingColumns[table] = [...(optionalMissingColumns[table] || []), column];
        }
      }
    }

    canConnect = missingTables.length === 0;
    const bucketCheck = await client.storage.getBucket("mosaic-uploads");
    storageBucketStatus = bucketCheck.error ? "missing_or_inaccessible" : "available";
  } catch (error) {
    lastError = sanitizeSupabaseError(error);
  }

  return NextResponse.json({
    supabaseConfigured: configured,
    canConnect,
    checkedTables,
    missingTables,
    missingColumns,
    optionalMissingColumns,
    lastError: lastError || "",
    aiKeyConfigured: configuredAiProviders().anthropic || configuredAiProviders().gemini,
    aiProvider: configuredAiProviders().active,
    storageBucketStatus,
    alertEmailConfigured: Boolean(process.env.ALERT_EMAIL_TO || process.env.ADMIN_ALERT_EMAIL)
  });
}
