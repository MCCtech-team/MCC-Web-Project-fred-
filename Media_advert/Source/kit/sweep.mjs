#!/usr/bin/env node
/**
 * Copy gate for the MOSAIC advert series. Exits non-zero on any finding.
 *
 *   node Media_advert/Source/kit/sweep.mjs            # every spec
 *   node Media_advert/Source/kit/sweep.mjs 02-member  # one folder or slug
 *
 * Three kinds of check, and they are not interchangeable:
 *
 *   TELLS      style. Authored prose only. Interface strings are quotations and
 *              keep the punctuation the product shows.
 *   FALSE      a claim the product cannot support. Checked everywhere,
 *              quotations included: a wrong label is still a wrong claim.
 *   LEAKS      implementation, credentials, real people. Checked everywhere.
 *
 * Allowances are keyed slug|field|tell so one never spreads to a neighbour. The
 * field address is positional, so re-running after a restructure is mandatory.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";

const SPECS = resolve(dirname(fileURLToPath(import.meta.url)), "../specs");

/* ------------------------------------------------------------------- tells */
const TELLS = {
  "§8 em dash":       /—|–/,
  "§1 not-X-but-Y":   /\bnot (just|only|merely)\b|^Not \w|, not\b|\brather than\b/m,
  "§2 negative row":  /\bno [^,.]{1,24}, no [^,.]{1,24}, no /i,
  "§6 forced triad":  /\b\w+, \w+,? and \w+\.$/m,
  "§12 AI word":      /\b(crucial|pivotal|robust|seamless|showcase|underscore|delve|leverage|testament|enhance|vibrant|streamline|empower|intricate|meticulous|elevate|harness|foster)\b/i,
  "§16 sales":        /\b(stunning|breathtaking|renowned|groundbreaking|effortless|powerful|must-have|simply the|world-class|best-in-class)\b/i,
  "§13 inflation":    /\b(game.?chang|revolution|transform(s|ing)? the way|unlock(s|ing)?\b|the future looks|cutting-edge|state-of-the-art)/i,
  "grammar a/an":     /\b[Aa] (?=[aeiouAEIOU])(?!one\b|unique\b|user\b|univ|URL\b)/,
  "double space":     /\w {2,}\w/,
  "shout caps":       /\b[A-Z]{5,}\b/,
};

/* ------------------------------------------------- what must not be claimed
 * A pair: if `claim` appears, the same string must also carry a negation,
 * unless `negated` is null, in which case the mention itself is forbidden.
 * The product's real limits are recorded in Source/INVENTORY.md. */
const FALSE_CLAIMS = [
  // The public site takes no payment anywhere. "No payment is processed on
  // this website" is the product's own sentence, and that is the only shape a
  // payment mention may take.
  [/\bpay(ment|ments|ing)?\b|\bcard\b|\bdonat(e|ion)\b/i, /\bno\b|\bnot\b|never|without|nothing|cannot|n't/i],
  // There is no visitor account. Admin accounts exist, so the safe form is a
  // negation about visitors, never a flat "the site has no accounts".
  [/\baccount\b|\bsign(s|ed)? in\b|\blog(s|ged)? in\b|\bregister\b/i, /\bno\b|\bnot\b|never|without|n't/i],
  // No app, no install, no push notification.
  [/\bapps?\b|\binstall\b|\bpush notification/i, /\bno\b|\bnot\b|never|without|nothing|cannot|n't/i],
  // Nothing is sent by text message or SMS. WhatsApp and email are field
  // names the form collects, not channels the church answers on.
  [/\bSMS\b|\btext message|\bnotif(y|ies|ication)/i, /\bno\b|\bnot\b|never|without|nothing|cannot|n't/i],
  // The product saves the note for the team. It does not promise a reply time
  // and it does not send an automatic email.
  [/\bwithin \d+ (hours?|days?)\b|\bwe will (call|text|email) you\b|\bwill receive an email\b|\bconfirmation email\b/i, null],
  // Nothing on screen is a live count or a real-time feed.
  [/\breal.?time\b|\blive (count|feed|update)\b/i, null],
  // No code that resolves. The kiosk is a page, not a scan in this series.
  [/\bQR ?code\b|\bscan (the|this) code\b/i, null],
];

/* ------------------------------------------------ implementation and people
 * Nothing a viewer sees may name the stack, and no real person may appear.
 * The invented cast (Grace Lin, the two partly hidden kiosk names) is checked
 * for the opposite reason: it must stay invented. */
const LEAKS = {
  "stack leak":   /\b(supabase|vercel|next\.?js|react|hyperframes|tailwind|postgres|service_role|api key|env var)\b/i,
  "other project":/\b(creaq|gfca|sku|traqer|mosaic\.app|hyperframes)\b/i,
  "real person":  /\b(fred|frederick|naomi|carter|nathan|daniel|osei|cole)\b/i,
  "real contact": /\b1[3-9]\d{9}\b|\+86|@(?:qq|163|126|gmail)\.com/i,
  "credential":   /\b(password|secret|token|bearer|connection string)\b/i,
};

/** Product interface strings are quotations: style tells skip them, every
 *  claim and leak check still applies. */
const UI_ONLY = new Set(["ui"]);

/** slug|field|tell. Empty until a finding is justified in writing. */
const ALLOW = {
  // A membership request is reviewed by a person and creates no login. Both
  // halves carry information, and the contrast is the reassurance itself.
  "02-member/01-join-the-family|s7.facts0.v|§1 not-X-but-Y":
    "request-and-review vs an account the member can sign into: the distinction the form needs",
};

/** Every string a viewer reads, with an address stable enough to key an
 *  allowance by. */
function collect(spec) {
  const out = [];
  const add = (where, text, ui = false) => {
    if (typeof text === "string" && text.trim()) out.push([where, text, ui]);
  };

  add("title", spec.title);
  add("claim", spec.claim);
  add("caption", spec.caption);

  const blocks = (list, prefix) => {
    (list || []).forEach((b, bi) => {
      const p = `${prefix}.b${bi}`;
      switch (b.type) {
        case "hero":
          add(`${p}.eyebrow`, b.eyebrow); add(`${p}.title`, b.title, true); add(`${p}.text`, b.text, true);
          break;
        case "homeWords":
        case "homehero":
          break;
        case "section":
          add(`${p}.eyebrow`, b.eyebrow); add(`${p}.title`, b.title); add(`${p}.text`, b.text);
          break;
        case "intro":
          add(`${p}.title`, b.title);
          (b.paragraphs || []).forEach((t, i) => add(`${p}.p${i}`, t, true));
          break;
        case "cards":
          (b.items || []).forEach((it, i) => {
            add(`${p}.i${i}.title`, it.title, true);
            add(`${p}.i${i}.text`, it.text, true);
            add(`${p}.i${i}.cta`, it.cta, true);
          });
          break;
        case "panel":
          add(`${p}.title`, b.title, true); add(`${p}.text`, b.text, true);
          add(`${p}.addr`, b.addr, true); add(`${p}.addrZh`, b.addrZh, true);
          add(`${p}.copyLabel`, b.copyLabel, true);
          (b.buttons || []).forEach((x, i) => add(`${p}.btn${i}`, x.label, true));
          break;
        case "form":
          add(`${p}.label`, b.label, true);
          add(`${p}.button`, b.button, true);
          add(`${p}.note`, b.note, true);
          (b.fields || []).forEach((f, i) => {
            add(`${p}.f${i}.ph`, f.ph, true);
            add(`${p}.f${i}.value`, f.value);
          });
          break;
        case "notice":
          add(`${p}.text`, b.text);
          break;
        case "cols":
          blocks(b.left, `${p}.l`); blocks(b.right, `${p}.r`);
          break;
        case "stack":
          blocks(b.items, `${p}.s`);
          break;
        default:
          throw new Error(`${spec.slug}: sweep does not know block type "${b.type}" at ${p}`);
      }
    });
  };

  (spec.scenes || []).forEach((sc, si) => {
    const s = `s${si + 1}`;
    for (const k of ["eyebrow", "title", "lede", "tag", "section", "foot", "meta", "message"]) add(`${s}.${k}`, sc[k]);
    if (sc.step) add(`${s}.step`, sc.step.text);
    (sc.items || []).forEach((t, i) => add(`${s}.recap${i}`, t));
    for (const key of ["facts", "callouts"]) {
      (sc[key] || []).forEach((f, i) => { add(`${s}.${key}${i}.k`, f.k); add(`${s}.${key}${i}.v`, f.v); });
    }
    blocks(sc.blocks, s);
  });

  return out;
}

/* --------------------------------------------------------------- structure */
function structure(spec) {
  const bad = [];
  if (!spec.mode) bad.push("mode is missing");
  if (!spec.caption) bad.push("caption is missing");
  const total = (spec.scenes || []).reduce((a, s) => a + Number(s.duration || 0), 0);
  if (!spec.scenes?.length) bad.push("no scenes");
  if (total > 300) bad.push(`total ${total}s exceeds the 5:00 ceiling`);
  (spec.scenes || []).forEach((s, i) => {
    if (!(Number(s.duration) >= 3)) bad.push(`s${i + 1} duration ${s.duration} is under 3s`);
  });
  return { bad, total };
}

/* -------------------------------------------------------------------- main */
function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (name.endsWith(".json") && !name.startsWith("_")) out.push(full);
  }
  return out;
}

const only = process.argv[2];
let findings = 0;
let scanned = 0;

for (const file of walk(SPECS).sort()) {
  const spec = JSON.parse(readFileSync(file, "utf8"));
  if (only && !spec.slug.includes(only)) continue;
  scanned++;

  const { bad, total } = structure(spec);
  for (const b of bad) {
    console.log(`  ${spec.slug}  [structure] ${b}`);
    findings++;
  }

  let count = 0;
  for (const [where, text, ui] of collect(spec)) {
    const flag = (label) => {
      console.log(`  ${spec.slug}  ${where}  [${label}]`);
      console.log(`      ${text.slice(0, 120)}`);
      findings++; count++;
    };

    for (const [name, re] of Object.entries(TELLS)) {
      if (ui && UI_ONLY.has("ui")) continue;
      if (!re.test(text)) continue;
      if (ALLOW[`${spec.slug}|${where}|${name}`]) continue;
      flag(name);
    }
    for (const [re, negated] of FALSE_CLAIMS) {
      if (!re.test(text)) continue;
      if (negated && negated.test(text)) continue;
      flag("claims what the product cannot do");
    }
    for (const [name, re] of Object.entries(LEAKS)) {
      if (!re.test(text)) continue;
      flag(name);
    }
  }
  console.log(`  ${spec.slug}: ${total.toFixed(1)}s, ${count} finding(s)`);
}

console.log(`\n  ${scanned} spec(s) scanned, ${findings} finding(s)`);
process.exit(findings ? 1 : 0);
