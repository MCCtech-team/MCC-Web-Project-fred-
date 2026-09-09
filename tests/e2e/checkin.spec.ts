import { expect, test } from "@playwright/test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { E2E_PREFIX, cleanUp, liveRecordCount, recordsForMember, seedMembers, testClient, type SeededMember } from "./fixtures";

/**
 * The journey the church actually performs: scan the code on the wall, type two
 * letters, tap your masked name, confirm, done.
 *
 * Runs on a mobile viewport because that is where it happens -- a phone held in
 * one hand, standing up, in a room full of people.
 */

let client: SupabaseClient;
let members: SeededMember[];
let frederick: SeededMember;

test.beforeAll(async () => {
  client = testClient();
  // Clean first as well as last: a run that was killed mid-way must not poison
  // the next one with rows the counts below would then include.
  await cleanUp(client);
  members = await seedMembers(client);
  frederick = members[0];
});

test.afterAll(async () => {
  await cleanUp(client);
});

test.describe("kiosk check-in", () => {
  test("finds a member from two characters and records them once", async ({ page }) => {
    await page.goto("/checkin");
    await expect(page.getByRole("heading", { name: "Check in" })).toBeVisible();

    const search = page.getByRole("combobox");

    // One character must return nothing. The rule the church asked for is two,
    // not four -- and not one, which would list most of the roster.
    await search.fill("Z");
    await expect(page.getByText("Type at least two letters. Any part of your name works.")).toBeVisible();

    await search.fill(`${E2E_PREFIX}Frede`);
    await expect(page.getByRole("option").first()).toBeVisible();

    // Both fixtures mask to the same string, so the row has to be found by its
    // phone tail -- which is the whole reason the tail is shown. Picking
    // .first() would depend on an ordering the fallback search does not promise.
    const option = page.getByRole("option").filter({ hasText: frederick.phoneTail }).first();
    await expect(option).toBeVisible();

    // Masked, not the stored name. This is the assertion that the roster is not
    // readable from a public page.
    const optionText = (await option.textContent()) || "";
    expect(optionText).not.toContain("Frederick");
    expect(optionText).toContain("*");

    await option.click();

    // The confirmation dialog. Masked details only, and the full number never
    // appears on it.
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(`Phone ending ${frederick.phoneTail}`)).toBeVisible();
    await expect(dialog).not.toContainText("Frederick");

    await dialog.getByRole("button", { name: "Yes, check me in" }).click();
    await expect(page.getByRole("heading", { name: "You're checked in" })).toBeVisible();

    const rows = await recordsForMember(client, frederick.id);
    expect(rows).toHaveLength(1);
    expect(String(rows[0].attendance_status)).toBe("present");

    // The page must scroll again afterwards. The confirmation dialog locks body
    // scrolling behind it, and that lock once ran for every phase except the
    // search screen -- which included this one. The dialog was gone, the page
    // was frozen, and the offering codes below were unreachable with nothing on
    // screen to explain why. It shipped to production before anyone caught it.
    await expect(page.locator("body")).toHaveCSS("overflow", /^(visible|auto)$/);
    const scrolled = await page.evaluate(async () => {
      window.scrollTo(0, document.documentElement.scrollHeight);
      await new Promise((resolve) => setTimeout(resolve, 300));
      return { y: window.scrollY, height: document.documentElement.scrollHeight, viewport: window.innerHeight };
    });
    if (scrolled.height > scrolled.viewport) expect(scrolled.y).toBeGreaterThan(0);
  });

  test("a second scan by the same person does not add a second row", async ({ page }) => {
    await page.goto("/checkin");
    await page.getByRole("combobox").fill(`${E2E_PREFIX}Frede`);

    // Both fixtures mask identically, so the phone tail is the only way to pick
    // the right one -- which is the whole reason it is shown.
    const option = page.getByRole("option").filter({ hasText: frederick.phoneTail }).first();
    await option.click();
    await page.getByRole("dialog").getByRole("button", { name: "Yes, check me in" }).click();

    await expect(page.getByRole("heading", { name: "Already checked in" })).toBeVisible();

    const rows = await recordsForMember(client, frederick.id);
    expect(rows).toHaveLength(1);
  });

  test("two people join the same rolling window rather than opening two", async ({ page }) => {
    const frederica = members[1];

    await page.goto("/checkin");
    await page.getByRole("combobox").fill(`${E2E_PREFIX}Frede`);
    await page.getByRole("option").filter({ hasText: frederica.phoneTail }).first().click();
    await page.getByRole("dialog").getByRole("button", { name: "Yes, check me in" }).click();
    await expect(page.getByRole("heading", { name: "You're checked in" })).toBeVisible();

    // Asserted before they are dereferenced. Without this a missing row throws
    // "Cannot read properties of undefined (reading 'session_id')", which says
    // nothing about which of the two people failed to check in.
    const firstRows = await recordsForMember(client, frederick.id);
    const secondRows = await recordsForMember(client, frederica.id);
    expect(firstRows, "the first member has no attendance row").toHaveLength(1);
    expect(secondRows, "the second member has no attendance row").toHaveLength(1);

    const [first] = firstRows;
    const [second] = secondRows;
    expect(String(second.session_id)).toBe(String(first.session_id));

    // Both fixtures are in the same gathering, and neither displaced the other.
    expect(await liveRecordCount(client, String(first.session_id))).toBeGreaterThanOrEqual(2);
  });

  test("sends no member id, full name, phone or email to the browser", async ({ page }) => {
    // The masked rendering is not the guarantee; the payload is. A page that
    // looks masked while shipping the roster in JSON has protected nobody.
    const bodies: string[] = [];
    page.on("response", async (response) => {
      if (!response.url().includes("/api/public/attendance/search")) return;
      bodies.push(await response.text().catch(() => ""));
    });

    await page.goto("/checkin");
    await page.getByRole("combobox").fill(`${E2E_PREFIX}Frede`);
    await expect(page.getByRole("option").first()).toBeVisible();

    expect(bodies.length).toBeGreaterThan(0);
    const payload = bodies.join("\n");
    expect(payload).not.toContain(frederick.id);
    expect(payload).not.toContain("Frederick");
    expect(payload).not.toContain(frederick.phone.replace(/\D/g, ""));
    expect(payload).toContain(frederick.phoneTail);
  });

  test("returns nothing for a wrong check-in code", async ({ request }) => {
    const response = await request.get(
      `/api/public/attendance/search?k=not-the-church-code&q=${encodeURIComponent(E2E_PREFIX)}`
    );
    expect(response.ok()).toBe(true);
    // Shaped identically to a real miss, so the response cannot be used to
    // learn whether a code is valid or whether a person attends.
    expect(await response.json()).toEqual({ ok: true, suggestions: [] });
  });

  test("refuses a check-in posted with a wrong code", async ({ request }) => {
    const response = await request.post("/api/public/attendance", {
      data: { qrToken: "not-the-church-code", mode: "kiosk", checkInType: "member", memberHandle: "forged.handle" }
    });
    expect(response.status()).toBe(400);
  });
});
