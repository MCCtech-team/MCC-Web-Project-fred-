import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let cachedClient: SupabaseClient | null = null;

export const requiredSupabaseTables = [
  "visitors",
  "site_sections",
  "events",
  "departments",
  "bible_plan",
  "resources",
  "giving_items",
  "message_templates",
  "media_assets",
  "ai_chat_logs",
  "ai_knowledge_base",
  "admin_users",
  "members",
  "first_timers",
  "follow_up_actions",
  "attendance_sessions",
  "attendance_records",
  "member_health_snapshots",
  "growth_groups",
  "growth_group_attendance",
  "department_reports",
  "secretariat_report_cycles",
  "consolidated_reports",
  "meeting_minutes",
  "church_tasks",
  "custom_forms",
  "custom_form_responses",
  "payment_qr_settings",
  "communication_logs",
  "role_permissions"
] as const;

export function getSupabaseUrl() {
  return process.env.SUPABASE_URL || "";
}

export function getSupabaseServiceKey() {
  return process.env.SUPABASE_SERVICE_ROLE_KEY || "";
}

export function isSupabaseConfigured() {
  return Boolean(getSupabaseUrl() && getSupabaseServiceKey());
}

export function sanitizeSupabaseError(error: unknown) {
  if (!error) return "Unknown Supabase error.";
  const candidate = error as { message?: unknown; code?: unknown; details?: unknown };
  const raw = [candidate.code, candidate.message, candidate.details].filter(Boolean).join(": ") || String(error);
  return raw
    .replace(/sb_secret_[A-Za-z0-9_-]+/g, "[redacted]")
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, "[redacted]")
    .slice(0, 260);
}

export function getSupabaseSetupError() {
  if (!getSupabaseUrl()) return "SUPABASE_URL is not configured.";
  if (!getSupabaseServiceKey()) return "SUPABASE_SERVICE_ROLE_KEY is not configured.";
  return "";
}

export function createSupabaseServerClient() {
  const setupError = getSupabaseSetupError();
  if (setupError) throw new Error(setupError);

  if (!cachedClient) {
    cachedClient = createClient(getSupabaseUrl(), getSupabaseServiceKey(), {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    });
  }

  return cachedClient;
}

export function getSupabaseServerClient() {
  try {
    return createSupabaseServerClient();
  } catch {
    return null;
  }
}
