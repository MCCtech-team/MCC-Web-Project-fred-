import { describe, expect, it, vi } from "vitest";

/**
 * The missing-column retry, tested against the error shape the database
 * actually returns.
 *
 * The bug this guards: `sanitizeSupabaseError` was tightened to return one
 * fixed sentence, and the retry kept searching that sentence for a column
 * name. It could never match, so every write to a table missing an optional
 * column threw instead of retrying -- which took down the membership form and
 * the check-in kiosk at once, because neither table has all the columns the
 * code writes.
 */

type Reply = { error: { code: string; message: string } | null };

const scripted: Reply[] = [];
const inserted: Record<string, unknown>[] = [];

function fakeClient() {
  const reply = () => {
    const next = scripted.shift() || { error: null };
    return Promise.resolve(next);
  };
  return {
    from: () => ({
      insert: (row: Record<string, unknown>) => {
        inserted.push({ ...row });
        return reply();
      },
      update: (row: Record<string, unknown>) => {
        inserted.push({ ...row });
        const chain = { eq: () => chain, then: (resolve: (value: Reply) => unknown) => reply().then(resolve) };
        return chain;
      }
    })
  };
}

vi.mock("@/lib/supabase", () => ({
  supabaseAdmin: () => fakeClient(),
  // The real function now returns this exact sentence and logs the detail.
  sanitizeSupabaseError: () => "Database operation failed."
}));

const { mutateTableWithOptionalRetry } = await import("@/lib/store");

describe("mutateTableWithOptionalRetry", () => {
  it("drops a column PostgREST names in PGRST204 and succeeds on retry", async () => {
    scripted.push(
      { error: { code: "PGRST204", message: "Could not find the 'service_type' column of 'probe_sessions' in the schema cache" } },
      { error: { code: "PGRST204", message: "Could not find the 'metadata' column of 'probe_sessions' in the schema cache" } },
      { error: null }
    );
    inserted.length = 0;

    await mutateTableWithOptionalRetry(
      "probe_sessions",
      "create",
      undefined,
      { id: "x", service_type: "service", metadata: {}, title: "gathering" },
      ["service_type", "metadata"]
    );

    expect(inserted).toHaveLength(3);
    expect(inserted[2]).not.toHaveProperty("service_type");
    expect(inserted[2]).not.toHaveProperty("metadata");
    expect(inserted[2]).toHaveProperty("title", "gathering");
  });

  it("drops a column named in SQLSTATE 42703", async () => {
    scripted.push(
      { error: { code: "42703", message: "column probe_members.profile_type does not exist" } },
      { error: null }
    );
    inserted.length = 0;

    await mutateTableWithOptionalRetry(
      "probe_members",
      "create",
      undefined,
      { id: "x", profile_type: "new_member", full_name: "Sample" },
      ["profile_type"]
    );

    expect(inserted[1]).not.toHaveProperty("profile_type");
    expect(inserted[1]).toHaveProperty("full_name", "Sample");
  });

  it("does not retry forever on a column it was not told is optional", async () => {
    scripted.push({ error: { code: "PGRST204", message: "Could not find the 'required_thing' column of 'probe_strict' in the schema cache" } });
    inserted.length = 0;

    await expect(
      mutateTableWithOptionalRetry("probe_strict", "create", undefined, { required_thing: 1, title: "t" }, ["service_type"])
    ).rejects.toBeTruthy();
    expect(inserted).toHaveLength(1);
  });
});
