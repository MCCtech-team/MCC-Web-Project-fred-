import { expect, test, type APIRequestContext } from "@playwright/test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { E2E_PREFIX, cleanUp, recordsForMember, seedMembers, testClient, type SeededMember } from "./fixtures";

/**
 * The admin side: rename, split, merge, export.
 *
 * Needs a real admin account, which cannot live in the repository. Set
 * E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD to run these; without them the suite
 * skips rather than failing, because a missing credential is a setup gap, not a
 * broken feature -- and a spec that fails for the wrong reason gets ignored.
 */

const EMAIL = process.env.E2E_ADMIN_EMAIL || "";
const PASSWORD = process.env.E2E_ADMIN_PASSWORD || "";

test.skip(!EMAIL || !PASSWORD, "Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD to run the admin attendance tests.");

let client: SupabaseClient;
let members: SeededMember[];
let member: SeededMember;
let sessionId = "";
/**
 * Signed in once for the whole file.
 *
 * Not per test: /api/auth/login is rate limited to ten attempts per quarter of
 * an hour, and a spec that logs in seven times locks itself out on the second
 * run -- which then looks like a broken feature rather than a broken test.
 */
let admin: APIRequestContext;

test.beforeAll(async ({ playwright, baseURL }) => {
  client = testClient();
  await cleanUp(client);
  members = await seedMembers(client);
  [member] = members;

  admin = await playwright.request.newContext({ baseURL });
  const response = await admin.post("/api/auth/login", { data: { email: EMAIL, password: PASSWORD } });
  expect(
    response.ok(),
    `admin sign-in failed (${response.status()}) — check E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD, or wait out the login rate limit`
  ).toBe(true);
});

test.afterAll(async () => {
  await admin?.dispose();
  await cleanUp(client);
});

test.describe("admin attendance corrections", () => {
  test("a check-in through the kiosk appears in the register", async ({ page }) => {
    await page.goto("/checkin");
    await page.getByRole("combobox").fill(`${E2E_PREFIX}Frede`);
    await page.getByRole("option").filter({ hasText: member.phoneTail }).first().click();
    await page.getByRole("dialog").getByRole("button", { name: "Yes, check me in" }).click();
    await expect(page.getByRole("heading", { name: "You're checked in" })).toBeVisible();

    const rows = await recordsForMember(client, member.id);
    expect(rows).toHaveLength(1);
    sessionId = String(rows[0].session_id);

    const register = await admin.get("/api/admin/attendance");
    expect(register.ok()).toBe(true);
    const body = await register.json();
    const entry = body.register.find((item: { session: { id: string } }) => item.session.id === sessionId);
    expect(entry, "the kiosk's gathering is missing from the register").toBeTruthy();
    expect(entry.counts.present).toBeGreaterThanOrEqual(1);
  });

  test("renaming a gathering leaves every record byte-identical", async () => {
    const before = await recordsForMember(client, member.id);

    const renamed = await admin.post("/api/admin/attendance", {
      data: { action: "rename", sessionId, title: `${E2E_PREFIX}Renamed Gathering` }
    });
    expect(renamed.ok()).toBe(true);

    const after = await recordsForMember(client, member.id);
    // Not "the count is the same" -- the actual rows, field for field. The
    // church asked directly whether renaming rewrites history.
    expect(after).toEqual(before);

    const body = await renamed.json();
    const entry = body.register.find((item: { session: { id: string } }) => item.session.id === sessionId);
    expect(entry.session.title).toBe(`${E2E_PREFIX}Renamed Gathering`);
  });

  test("rejects a rename with an empty title", async () => {
    const response = await admin.post("/api/admin/attendance", {
      data: { action: "rename", sessionId, title: "   " }
    });
    expect(response.status()).toBe(400);
  });

  test("rejects a split that would move nobody", async () => {
    const response = await admin.post("/api/admin/attendance", {
      // Tomorrow: after everybody, so one side would be empty.
      data: {
        action: "split",
        sessionId,
        cutOffIso: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        newTitle: `${E2E_PREFIX}Second Service`
      }
    });
    expect(response.status()).toBe(400);
    expect((await response.json()).error).toContain("nothing to split");
  });

  test("exports the register as a CSV with a header and no voided rows", async () => {
    const response = await admin.get(`/api/admin/attendance/export.csv?sessionId=${sessionId}`);
    expect(response.ok()).toBe(true);
    expect(response.headers()["content-type"]).toContain("text/csv");
    expect(response.headers()["content-disposition"]).toContain("attachment");

    // Checked as bytes. response.text() decodes UTF-8 and strips a leading BOM
    // per spec, so asserting on the string would silently pass even if the
    // server had stopped sending one -- and Excel on Windows needs it, or every
    // Chinese name in the register arrives as mojibake.
    const bytes = await response.body();
    expect(Array.from(bytes.subarray(0, 3))).toEqual([0xef, 0xbb, 0xbf]);

    const text = await response.text();
    expect(text).toContain('"Gathering","Date","Name","Phone","Email","Type","Status","Checked in at"');
    expect(text).toContain(member.fullName);
    expect(text).not.toContain("voided");
  });

  test("refuses the export without a session", async ({ playwright, baseURL }) => {
    const anonymous = await playwright.request.newContext({ baseURL });
    const response = await anonymous.get(`/api/admin/attendance/export.csv?sessionId=${sessionId}`);
    expect(response.status()).toBeGreaterThanOrEqual(401);
    expect(response.headers()["content-type"]).toContain("application/json");
    await anonymous.dispose();
  });

  test("refuses the export for a malformed gathering id", async () => {
    const response = await admin.get("/api/admin/attendance/export.csv?sessionId=not-a-uuid");
    expect(response.status()).toBe(400);
  });

  test("splits a gathering in two, then merges it back without inflating the count", async ({ page }) => {
    // The second person seeded at the start, checked in now so there is
    // something to split. The window is still the same one -- four hours have
    // not passed. Seeding again here would create a second member with the same
    // name AND the same phone, and the picker could then not tell them apart.
    const second = members[1];

    await page.goto("/checkin");
    await page.getByRole("combobox").fill(`${E2E_PREFIX}Frede`);
    await page.getByRole("option").filter({ hasText: second.phoneTail }).first().click();
    await page.getByRole("dialog").getByRole("button", { name: "Yes, check me in" }).click();
    await expect(page.getByRole("heading", { name: "You're checked in" })).toBeVisible();

    const secondRows = await recordsForMember(client, second.id);
    expect(secondRows).toHaveLength(1);

    const split = await admin.post("/api/admin/attendance", {
      data: {
        action: "split",
        sessionId,
        // At the second person's arrival: they move, the first stays.
        cutOffIso: new Date(String(secondRows[0].scan_time)).toISOString(),
        newTitle: `${E2E_PREFIX}Second Service`
      }
    });
    expect(split.ok(), await split.text()).toBe(true);

    const moved = await recordsForMember(client, second.id);
    const stayed = await recordsForMember(client, member.id);
    expect(String(moved[0].session_id)).not.toBe(sessionId);
    expect(String(stayed[0].session_id)).toBe(sessionId);
    const splitOffId = String(moved[0].session_id);

    const merge = await admin.post("/api/admin/attendance", {
      data: { action: "merge", sourceId: splitOffId, targetId: sessionId }
    });
    expect(merge.ok(), await merge.text()).toBe(true);

    // Both are back together, both still count, and nobody was duplicated --
    // the number the church reports on is the number of people.
    const after = await Promise.all([recordsForMember(client, member.id), recordsForMember(client, second.id)]);
    const live = after.flat().filter((row) => String(row.attendance_status) !== "voided");
    expect(live).toHaveLength(2);
    expect(new Set(live.map((row) => String(row.session_id)))).toEqual(new Set([sessionId]));
  });

  test("refuses to merge a gathering into itself", async () => {
    const response = await admin.post("/api/admin/attendance", {
      data: { action: "merge", sourceId: sessionId, targetId: sessionId }
    });
    expect(response.status()).toBe(400);
  });
});
