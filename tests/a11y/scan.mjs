/**
 * Automated accessibility gate.
 *
 * Runs axe-core against the public pages of a production build. It catches the
 * machine-detectable half of WCAG 2.2 AA -- names, roles, contrast, landmarks,
 * heading order -- and is deliberately not treated as a substitute for the
 * keyboard and screen-reader walk (A11Y-10, owner task).
 *
 * Usage: build, start the server, then
 *   E2E_BASE_URL=http://localhost:3000 npm run a11y:scan
 *
 * Any violation with impact "serious" or "critical" fails the run. Smaller
 * violations are printed so they can be triaged rather than ignored.
 */
import { createRequire } from "node:module";
import { chromium } from "@playwright/test";

const require = createRequire(import.meta.url);
const axePath = require.resolve("axe-core/axe.min.js");
const baseUrl = (process.env.E2E_BASE_URL || "http://localhost:3000").replace(/\/$/, "");

const paths = [
  "/",
  "/accessibility",
  "/first-timer",
  "/membership/create",
  "/visit",
  "/events",
  "/departments",
  "/resources",
  "/checkin",
  "/attendance/check-in"
];

const browser = await chromium.launch();
let blocking = 0;

/**
 * `networkidle` is the wrong signal here: a page that keeps a request open
 * (a chat widget, a slow third-party image) never reaches it, and the run then
 * fails on a timeout rather than on an accessibility defect. Navigate on
 * `domcontentloaded`, give React a moment to render, and retry once on a
 * transient navigation error.
 */
async function visit(page, url) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30_000 });
      await page.waitForTimeout(300);
      return response;
    } catch (error) {
      if (attempt >= 2) throw error;
    }
  }
}

for (const path of paths) {
  const context = await browser.newContext();
  const page = await context.newPage();
  try {
    const response = await visit(page, `${baseUrl}${path}`);
    if (!response || response.status() >= 400) {
      console.log(`${path}: skipped (status ${response?.status() ?? "no response"})`);
      await context.close();
      continue;
    }
    await page.addScriptTag({ path: axePath });
    const results = await page.evaluate(async () => {
      // @ts-expect-error axe is injected at runtime.
      return await window.axe.run(document, {
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] }
      });
    });
    const counts = { serious: 0, critical: 0, other: 0 };
    for (const violation of results.violations) {
      if (violation.impact === "serious" || violation.impact === "critical") counts[violation.impact] += 1;
      else counts.other += 1;
    }
    const total = results.violations.length;
    console.log(
      `${path}: ${total} violation(s) — critical ${counts.critical}, serious ${counts.serious}, moderate/minor ${counts.other}`
    );
    for (const violation of results.violations) {
      console.log(`   - [${violation.impact}] ${violation.id}: ${violation.help}`);
      for (const node of violation.nodes.slice(0, 3)) {
        console.log(`       ${node.target.join(" ")}`);
      }
    }
    blocking += counts.critical + counts.serious;
  } catch (error) {
    console.error(`${path}: scan failed — ${error instanceof Error ? error.message : String(error)}`);
    blocking += 1;
  }
  await context.close();
}

await browser.close();
if (blocking > 0) {
  console.error(`\nFAIL: ${blocking} serious or critical accessibility violation(s).`);
  process.exit(1);
}
console.log("\nPASS: no serious or critical axe violations on the scanned pages.");
