#!/usr/bin/env node
/**
 * Regenerate Media_advert/Videos/INDEX.md from the specs and the published
 * files. Run after finish.sh:
 *
 *   node Media_advert/Source/kit/index.mjs
 *
 * A spec that is written is not a video that is current. The cut hash in
 * build/<slug>/render.json is what finish.sh recorded when it published; if
 * the spec's cut fields have changed since, the video is marked STALE even
 * though its mp4 still exists. An index that only asks "does the file exist?"
 * cannot tell the two apart.
 */
import { readFileSync, readdirSync, statSync, writeFileSync, existsSync } from "node:fs";
import { dirname, resolve, join, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { cutHash } from "./cuthash.mjs";

const KIT = dirname(fileURLToPath(import.meta.url));
const M = resolve(KIT, "../..");
const SPECS = join(M, "Source/specs");
const VIDEOS = join(M, "Videos");

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (name.endsWith(".json") && !name.startsWith("_")) out.push(full);
  }
  return out;
}

const probe = (file) => {
  try {
    const out = execFileSync("ffprobe", [
      "-v", "error",
      "-select_streams", "v:0",
      "-show_entries", "stream=width,height,r_frame_rate,pix_fmt",
      "-show_entries", "format=duration",
      "-of", "default=nw=1",
      file,
    ], { encoding: "utf8" });
    const v = Object.fromEntries(out.trim().split(/\r?\n/).map((l) => l.split("=")));
    return {
      w: Number(v.width), h: Number(v.height),
      fps: v.r_frame_rate === "30/1" ? 30 : v.r_frame_rate,
      dur: Number(v.duration),
    };
  } catch {
    return null;
  }
};

const mmss = (n) => `${Math.floor(n / 60)}:${String(Math.round(n % 60)).padStart(2, "0")}`;
const day = (ms) => {
  const d = new Date(ms);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

const specs = walk(SPECS).map((file) => {
  const spec = JSON.parse(readFileSync(file, "utf8"));
  const specTotal = spec.scenes.reduce((a, s) => a + Number(s.duration || 0), 0);
  const stampFile = join(M, "Source/build", spec.slug, "render.json");
  const stamp = existsSync(stampFile) ? JSON.parse(readFileSync(stampFile, "utf8")) : null;
  // The current file is the one the last publish stamped. A collision suffix
  // (-v2) sits beside the first cut rather than replacing it, so the index has
  // to follow the stamp, not assume the canonical name is current.
  const current = stamp && existsSync(join(VIDEOS, `${stamp.published}.mp4`)) ? stamp.published : spec.published;
  const mp4 = join(VIDEOS, `${current}.mp4`);
  const poster = join(VIDEOS, `${current}.poster.jpg`);
  const caption = join(VIDEOS, `${current}.txt`);
  const folder = join(VIDEOS, dirname(spec.published));
  const base = basename(spec.published);
  const family = new RegExp(`^${base}(-v\\d+)?\\.mp4$`);
  const earlier = existsSync(folder)
    ? readdirSync(folder).filter((n) => family.test(n)).map((n) => n.slice(0, -4)).filter((n) => n !== basename(current)).sort()
    : [];
  const hash = cutHash(spec);
  const state = !stamp ? "unstamped" : stamp.cutHash === hash ? "fresh" : "STALE";
  return {
    ...spec, file, specTotal, current, earlier, mp4, poster, caption, stamp, hash, state,
    built: existsSync(mp4),
    info: existsSync(mp4) ? probe(mp4) : null,
    mp4Mtime: existsSync(mp4) ? statSync(mp4).mtimeMs : null,
    specMtime: statSync(file).mtimeMs,
  };
}).sort((a, b) => a.published.localeCompare(b.published));

const groups = {};
for (const s of specs) (groups[dirname(s.published)] ??= []).push(s);

const L = [];
L.push("# Videos — MOSAIC Christian Community");
L.push("");
L.push("Four films about the public site: one feature, three walkthroughs, grouped by the");
L.push("person using it. Every frame is a **recreation**, built synthetically from the site's own");
L.push("palette, type, routes and copy. No screen was captured, no database was opened, and no");
L.push("real record appears. A \"Sample data\" chip sits on every frame that shows a roster or a");
L.push("form entry.");
L.push("");
L.push("There is no music bed. The films are designed to be read muted; a narration script for");
L.push("each sits beside its video in this folder and in `Source/captions/`.");
L.push("");
L.push(`Generated ${day(Date.now())} by \`node Media_advert/Source/kit/index.mjs\`. Every length and`);
L.push("resolution below was read from the published file, not typed from the spec.");
L.push("");

let fresh = 0, stale = 0, missing = 0;
for (const [folder, rows] of Object.entries(groups)) {
  L.push(`## ${folder[0].toUpperCase()}${folder.slice(1)}`);
  L.push("");
  for (const s of rows) {
    const len = s.info ? mmss(s.info.dur) : mmss(s.specTotal);
    const res = s.info ? `${s.info.w}×${s.info.h}, ${s.info.fps} fps` : "not probed";
    L.push(`- \`${s.current}.mp4\` — ${s.title}, ${len}, ${res}, rebuild (recreation) — filmed ${day(s.mp4Mtime ?? s.specMtime)} from \`${s.route}\` — checked against commit \`${s.stamp?.commit ?? "not published"}\``);
    for (const old of s.earlier) {
      L.push(`  - Earlier cut kept beside it: \`${old}.mp4\`. Not current; do not publish this one.`);
    }
    if (!s.built) { missing++; L.push(`  - **Not published.** The render exists at \`Source/build/${s.slug}/video.mp4\`; run \`finish.sh ${s.slug}\`.`); }
    else if (s.state === "STALE") { stale++; L.push(`  - **STALE.** The spec's cut has changed since this file was published (spec \`${s.hash}\`, published from \`${s.stamp.cutHash}\`). Re-render before using it.`); }
    else if (s.state === "unstamped") { stale++; L.push(`  - **Unstamped.** No publish stamp records which cut this file came from. Treat it as unverified.`); }
    else fresh++;
    if (s.built && s.poster && !existsSync(s.poster)) L.push(`  - **No poster.**`);
    if (s.built && !existsSync(s.caption)) L.push(`  - **No narration script.**`);
  }
  L.push("");
}

L.push("## Status");
L.push("");
L.push(`${fresh} fresh, ${stale} stale or unverified, ${missing} not published, of ${specs.length} specs.`);
L.push("");
L.push("A stale render is not a smaller problem than a missing one: a viewer cannot tell an");
L.push("old cut from a current one. The cut hash covers the scenes, title, claim and caption;");
L.push("moving a file or choosing a different poster frame does not change it.");
L.push("");
L.push("## Rebuilding one");
L.push("");
L.push("```bash");
L.push("node Media_advert/Source/kit/build.mjs Media_advert/Source/specs/<slug>.json");
L.push("node Media_advert/Source/kit/sweep.mjs                    # copy gate: 0 findings");
L.push("cd Media_advert/Source/build/<slug>/composition");
L.push("npx --yes hyperframes check                               # 0 errors, 0 warnings");
L.push("npx --yes hyperframes render --quality looks --output ../video.mp4");
L.push("bash Media_advert/Source/kit/finish.sh <slug>             # poster, publish, stamp");
L.push("node Media_advert/Source/kit/index.mjs                    # refresh this file");
L.push("```");
L.push("");

writeFileSync(join(VIDEOS, "INDEX.md"), L.join("\n"));
console.log(`INDEX.md regenerated: ${fresh} fresh, ${stale} stale/unverified, ${missing} unpublished`);
