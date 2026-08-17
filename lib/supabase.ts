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
