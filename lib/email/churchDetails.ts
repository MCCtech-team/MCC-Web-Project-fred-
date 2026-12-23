/**
 * Service times and address for the email, read from the settings row.
 *
 * This is the same row `getCheckInToken` reads, but that module's cache is
 * private to it; a mail round trip is background work that can afford one
 * select, and coupling the two caches would make one feature's failure the
 * other's.
 */

import { supabaseAdmin } from "@/lib/supabase";
import { MOSAIC_WORKSPACE_ID } from "@/lib/tenant";
import { FALLBACK_CHURCH, type ChurchDetails } from "./brand";

let cached: { value: ChurchDetails; readAt: number } | null = null;
const CACHE_MS = 5 * 60 * 1000;

export async function getChurchDetails(): Promise<ChurchDetails> {
  if (cached && Date.now() - cached.readAt < CACHE_MS) return cached.value;

  const client = supabaseAdmin();
  if (!client) return FALLBACK_CHURCH;

  const result = await client
    .from("site_sections")
    .select("metadata")
    .eq("section_key", "settings")
    .eq("workspace_id", MOSAIC_WORKSPACE_ID)
    .maybeSingle<{ metadata: Record<string, unknown> | null }>();

  // PGRST116 is "no rows", which is a fresh database, not a failure.
  if (result.error && result.error.code !== "PGRST116") {
    // Not worth failing a send over: the fallback is the live site's copy.
    console.warn("[email] could not read church details:", result.error.code || "unknown");
    return FALLBACK_CHURCH;
  }

  const metadata = result.data?.metadata || {};
  const pick = (key: keyof ChurchDetails) => String(metadata[key] || "").trim() || FALLBACK_CHURCH[key];

  const value: ChurchDetails = {
    serviceTimes: pick("serviceTimes"),
    location: pick("location"),
    address: pick("address"),
    addressZh: pick("addressZh")
  };
  cached = { value, readAt: Date.now() };
  return value;
}

/** Exposed so tests can drop the cache between cases. */
export function resetChurchDetailsCache() {
  cached = null;
}
