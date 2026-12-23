import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import { mkdirSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const html = resolve(here, "mosaic-technical-handover.html");
const outDir = resolve(here, "build");
mkdirSync(outDir, { recursive: true });
const coverPdf = join(outDir, "cover.pdf");
const bodyPdf = join(outDir, "body.pdf");

async function launch() {
  try {
    return await chromium.launch();
  } catch {
    for (const exe of [
      "C:/Program Files/Google/Chrome/Application/chrome.exe",
      "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
    ]) {
      try { return await chromium.launch({ executablePath: exe }); } catch {}
    }
    throw new Error("No Chromium available");
  }
}

const browser = await launch();
const page = await browser.newPage();
const url = pathToFileURL(html).href;

// Cover: full-bleed, no header/footer.
await page.goto(url, { waitUntil: "load" });
await page.addStyleTag({ content: ".body-part{display:none !important}" });
await page.pdf({ path: coverPdf, format: "A4", printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });

// Body: running header/footer, numbered from the first content page.
await page.goto(url, { waitUntil: "load" });
await page.addStyleTag({ content: ".cover{display:none !important} html,body{background:#ffffff !important}" });
const header = `<div style="font-family:'Segoe UI',Arial,sans-serif;font-size:7pt;color:#6f6b63;width:100%;padding:0 14mm;display:flex;justify-content:space-between;border-bottom:0.5px solid #e2dccf;padding-bottom:2mm;">
  <span>MOSAIC Christian Community &middot; Technical Infrastructure &amp; Continuity Handbook</span>
  <span>Draft v1.0 &middot; 18 December 2026</span>
</div>`;
const footer = `<div style="font-family:'Segoe UI',Arial,sans-serif;font-size:7pt;color:#6f6b63;width:100%;padding:0 14mm;display:flex;justify-content:space-between;">
  <span>No credentials appear in this document</span>
  <span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span>
</div>`;
await page.pdf({
  path: bodyPdf,
  format: "A4",
  printBackground: true,
  displayHeaderFooter: true,
  headerTemplate: header,
  footerTemplate: footer,
  margin: { top: "18mm", bottom: "16mm", left: "14mm", right: "14mm" }
});

await browser.close();
console.log("cover:", coverPdf);
console.log("body:", bodyPdf);
