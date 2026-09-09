import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests for the check-in kiosk.
 *
 * These run against a real build and the real Supabase project -- there is only
 * one, and standing up a second is not something this church can maintain. Two
 * consequences follow, and both are enforced in tests/e2e/fixtures.ts:
 *
 *  - every row a test creates is named with the ZZ-E2E- prefix, and
 *  - teardown deletes them, loudly, whether the test passed or failed.
 *
 * `npm run dev` exhausts the V8 heap on the maintainer's machine, so the server
 * under test is a production build. That is also closer to what the church
 * actually runs.
 */
export default defineConfig({
  testDir: "./tests/e2e",
  // Sequential on purpose. The kiosk opens ONE rolling window and every check-in
  // joins it; parallel specs would race each other into the same session and
  // then disagree about the headcount.
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: [["list"]],
  timeout: 90_000,
  // Generous, because these run against a remote Supabase project rather than a
  // local one: a check-in is five round trips, and from a laptop on a VPN each
  // costs around half a second. Ten seconds was marginal and produced failures
  // that looked like bugs in the page.
  expect: { timeout: 25_000 },
  use: {
    baseURL: process.env.E2E_BASE_URL || "http://localhost:3000",
    trace: "retain-on-failure",
    screenshot: "only-on-failure"
  },
  projects: [
    { name: "mobile", use: { ...devices["Pixel 7"] } }
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: "npm run build && npm start",
        url: "http://localhost:3000",
        timeout: 300_000,
        reuseExistingServer: true
      }
});
