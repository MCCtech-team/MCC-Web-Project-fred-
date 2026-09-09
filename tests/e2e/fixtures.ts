import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { config } from "dotenv";

/**
 * Seed and teardown for the end-to-end suite.
 *
 * These tests run against the church's real Supabase project, because there is
 * only one. That is a real constraint and this file is how it is made safe:
 *
 *  - Every row a test creates carries the E2E_PREFIX in its name.
 *  - Teardown deletes by that prefix, and only by that prefix.
 *  - Nothing here ever touches a row it did not create.
 *
 * If teardown fails it throws rather than warning, so a leaked fixture fails
 * the run instead of quietly accumulating in the register the church reads.
 */

config({ path: ".env.local", quiet: true });

/** Nothing outside this prefix is ever written or deleted by a test. */
export const E2E_PREFIX = "ZZ-E2E-";

const WORKSPACE_ID = "44444444-4444-4444-8444-444444444444";
const ORGANIZATION_ID = "33333333-3333-4333-8333-333333333333";

export type SeededMember = { id: string; fullName: string; phone: string; phoneTail: string };

/**
 * Retry a Supabase call through a transient network failure.
 *
 * Not papering over a bug: `fetch failed` turns up occasionally between this
 * machine and Supabase, and when it lands in teardown it fails a run that had
 * nothing wrong with it -- and, worse, leaves the fixture rows behind. Three
 * attempts, then it throws for real.
 */
type QueryResult = { error: { message: string } | null; data?: unknown; count?: number | null };

async function resilient<T>(label: string, run: () => PromiseLike<QueryResult>): Promise<T> {
  let last = "";
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const result = await run();
      if (!result.error) return result as T;
      last = result.error.message;
    } catch (error) {
      last = error instanceof Error ? error.message : String(error);
    }
    await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
  }
  throw new Error(`${label}: ${last}`);
}

export function testClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error("E2E needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (.env.local).");
  }
  return createClient(url, key, { auth: { persistSession: false } });
}

/**
 * Two members with deliberately similar masked names.
 *
 * "ZZ-E2E-Frederick" and "ZZ-E2E-Frederica" both mask to the same string, which
 * is exactly the collision the confirmation dialog and the phone tail exist to
 * resolve. A fixture pair that masked differently would test nothing.
 */
export async function seedMembers(client: SupabaseClient): Promise<SeededMember[]> {
  const people = [
    { fullName: `${E2E_PREFIX}Frederick Johnson`, phone: "+86 138 0000 1234" },
    { fullName: `${E2E_PREFIX}Frederica Johnston`, phone: "+86 138 0000 5678" }
  ];

  const rows = people.map((person) => ({
    full_name: person.fullName,
    phone: person.phone,
    email: "",
    membership_status: "active",
    organization_id: ORGANIZATION_ID,
    workspace_id: WORKSPACE_ID
  }));

  const result = await client.from("members").insert(rows).select("id,full_name,phone");
  if (result.error) throw new Error(`Could not seed members: ${result.error.message}`);

  return (result.data || []).map((row) => ({
    id: String(row.id),
    fullName: String(row.full_name),
    phone: String(row.phone),
    phoneTail: String(row.phone).replace(/\D/g, "").slice(-4)
  }));
}

/**
 * Remove everything the run created.
 *
 * Attendance rows go first: they reference the members, and leaving an orphaned
 * check-in behind would show up in the church's own register as a person who
 * does not exist.
 */
export async function cleanUp(client: SupabaseClient): Promise<void> {
  const members = await resilient<{ data: { id: string }[] }>("Teardown could not list seeded members", () =>
    client.from("members").select("id").eq("workspace_id", WORKSPACE_ID).like("full_name", `${E2E_PREFIX}%`)
  );
  const ids = (members.data || []).map((row) => String(row.id));

  if (ids.length) {
    await resilient("Teardown could not remove attendance rows", () =>
      client.from("attendance_records").delete().eq("workspace_id", WORKSPACE_ID).in("person_id", ids)
    );
  }

  // Named rows, whatever they were attached to. The column is
  // full_name_snapshot: attendance_records also declares a `full_name` in
  // lib/types.ts, but that migration was never applied to this database.
  await resilient("Teardown could not remove named attendance rows", () =>
    client.from("attendance_records").delete().eq("workspace_id", WORKSPACE_ID).like("full_name_snapshot", `${E2E_PREFIX}%`)
  );

  await resilient("Teardown could not remove first-timers", () =>
    client.from("first_timers").delete().eq("workspace_id", WORKSPACE_ID).like("full_name", `${E2E_PREFIX}%`)
  );

  await resilient("Teardown could not remove seeded members", () =>
    client.from("members").delete().eq("workspace_id", WORKSPACE_ID).like("full_name", `${E2E_PREFIX}%`)
  );

  // Gatherings a test renamed into the prefix. Windows the kiosk opened by
  // itself are left alone -- they are indistinguishable from a real one, and
  // deleting a gathering the church actually used would be unforgivable.
  const sessions = await resilient<{ data: { id: string }[] }>("Teardown could not list seeded gatherings", () =>
    client.from("attendance_sessions").select("id").eq("workspace_id", WORKSPACE_ID).like("title", `${E2E_PREFIX}%`)
  );
  const sessionIds = (sessions.data || []).map((row) => String(row.id));
  if (sessionIds.length) {
    await resilient("Teardown could not remove seeded gatherings", () =>
      client.from("attendance_sessions").delete().eq("workspace_id", WORKSPACE_ID).in("id", sessionIds)
    );
  }
}

/** How many live rows a gathering holds, read straight from the database. */
export async function liveRecordCount(client: SupabaseClient, sessionId: string): Promise<number> {
  const result = await client
    .from("attendance_records")
    .select("id", { count: "exact", head: true })
    .eq("workspace_id", WORKSPACE_ID)
    .eq("session_id", sessionId)
    .neq("attendance_status", "voided");
  if (result.error) throw new Error(result.error.message);
  return result.count || 0;
}

/** The rows a seeded member has, for asserting a rename left them untouched. */
export async function recordsForMember(client: SupabaseClient, memberId: string) {
  const result = await client
    .from("attendance_records")
    .select("*")
    .eq("workspace_id", WORKSPACE_ID)
    .eq("person_id", memberId)
    .order("created_at");
  if (result.error) throw new Error(result.error.message);
  return (result.data || []) as Record<string, unknown>[];
}

export { WORKSPACE_ID };
