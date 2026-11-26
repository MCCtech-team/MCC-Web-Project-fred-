export {
  getSupabaseServiceKey,
  getSupabaseSetupError,
  getSupabaseUrl,
  isSupabaseConfigured,
  requiredSupabaseTables,
  sanitizeSupabaseError
} from "./supabaseServer";

import { getSupabaseServerClient } from "./supabaseServer";

export function supabaseAdmin() {
  return getSupabaseServerClient();
}

/**
 * Record a secondary write that failed after the primary record was saved.
 *
 * Follow-up actions, communication logs and attachment mirrors are secondary:
 * the member, visitor or form response is already stored, so failing the whole
 * request would make the user retry and create a duplicate. But an unchecked
 * secondary write is a silent error, and this codebase has already lost data
 * that way. Every one of them reports here with the same prefix, so a failed
 * follow-up can be found without reading every call site.
 *
 * Never pass row contents. The area and the provider message are enough.
 */
export function reportWriteFailure(area: string, error: unknown): void {
  const message =
    error && typeof error === "object" && "message" in error
      ? String((error as { message?: unknown }).message ?? "unknown")
      : String(error);
  console.error(`[write-failed] ${area}: ${message}`);
}
