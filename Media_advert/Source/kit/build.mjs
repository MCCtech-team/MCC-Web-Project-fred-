#!/usr/bin/env node
/**
 * spec -> HyperFrames composition for the MOSAIC advert series.
 *
 *   node Media_advert/Source/kit/build.mjs Media_advert/Source/specs/<slug>.json
 *
 * One host timeline mounts one sub-composition per scene. The host clip's
 * data-composition-id must equal the scene's inner id and its timeline key.
 * Everything a scene needs lives inside <template>; the <head> is discarded.
 */
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, cpSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { cutHash } from "./cuthash.mjs";

const KIT = dirname(fileURLToPath(import.meta.url));
const SOURCE = resolve(KIT, "..");
const ROOT = resolve(SOURCE, "../..");

const esc = (s) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/* --------------------------------------------------------------------- icons */
const ICONS = {
  calendar: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
  pin: '<path d="M20 10c0 4.99-5.54 10.19-7.4 11.8a1 1 0 0 1-1.2 0C9.54 20.19 4 14.99 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
  message: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  qr: '<rect width="5" height="5" x="3" y="3" rx="1"/><rect width="5" height="5" x="16" y="3" rx="1"/><rect width="5" height="5" x="3" y="16" rx="1"/><path d="M21 16h-3a2 2 0 0 0-2 2v3"/><path d="M21 21v.01"/><path d="M12 7v3a2 2 0 0 1-2 2H7"/><path d="M3 12h.01"/><path d="M12 3h.01"/><path d="M12 16v.01"/><path d="M16 12h1"/><path d="M21 12v.01"/><path d="M12 21v-1"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  chev: '<path d="m6 9 6 6 6-6"/>',
  arrow: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
};
function icon(name, size = 24) {
  if (!ICONS[name]) throw new Error(`unknown icon: ${name}`);
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
}

/* -------------------------------------------------------------------- blocks */
let uid = 0;
const nextId = () => `b${++uid}`;

function block(b) {
  const id = nextId();
  switch (b.type) {
    case "hero": {
      const size = b.size ? ` ${b.size}` : "";
      return {
        html: `<div class="site-hero${size}" id="${id}">
          <div class="inner">
            ${b.church === false ? "" : `<div class="church">MOSAIC Christian Community</div>`}
            ${b.eyebrow ? `<div class="eb">${esc(b.eyebrow)}</div>` : ""}
            ${b.title ? `<h1>${esc(b.title)}</h1>` : ""}
            ${b.text ? `<p>${esc(b.text)}</p>` : ""}
          </div>
        </div>`,
        order: [{ id }],
      };
    }
    case "homeWords":
      return {
        html: `<div class="home-word" id="${id}">
          <div class="small">Welcome To</div>
          <div class="big">MOSAIC</div>
          <div class="fine">Christian Community</div>
        </div>`,
        order: [{ id }],
      };
    case "homehero":
      return {
        html: `<div class="site-hero tall" id="${id}">
          <div class="inner">
            <div class="home-word">
              <div class="small">Welcome To</div>
              <div class="big">MOSAIC</div>
              <div class="fine">Christian Community</div>
            </div>
          </div>
        </div>`,
        order: [{ id }],
      };
    case "section":
      return {
        html: `<div class="section-intro${b.center ? " center" : ""}" id="${id}">
          ${b.eyebrow ? `<div class="eyebrow">${esc(b.eyebrow)}</div>` : ""}
          ${b.title ? `<h2>${esc(b.title)}</h2>` : ""}
          ${b.text ? `<p>${esc(b.text)}</p>` : ""}
        </div>`,
        order: [{ id }],
      };
    case "cards": {
      const items = (b.items || []).map((it) =>
        `<div class="card c${id}">
          <div class="ico">${icon(it.icon || "message", 22)}</div>
          <h3>${esc(it.title)}</h3>
          ${it.text ? `<p>${esc(it.text)}</p>` : ""}
          ${it.cta ? `<div class="cta">${esc(it.cta)} ${icon("arrow", 14)}</div>` : ""}
        </div>`).join("");
      return {
        html: `<div class="cards${b.two ? " two" : ""}" id="${id}">${items}</div>`,
        order: [{ id, rows: `.c${id}` }],
      };
    }
    case "cols": {
      const L = (b.left || []).map(block);
      const R = (b.right || []).map(block);
      return {
        html: `<div class="cols" id="${id}">
          <div class="stack">${L.map((x) => x.html).join("")}</div>
          <div class="stack">${R.map((x) => x.html).join("")}</div>
        </div>`,
        order: [{ id }, ...L.flatMap((x) => x.order), ...R.flatMap((x) => x.order)],
      };
    }
    case "stack": {
      const kids = (b.items || []).map(block);
      return {
        html: `<div class="stack" id="${id}">${kids.map((x) => x.html).join("")}</div>`,
        order: [{ id }, ...kids.flatMap((x) => x.order)],
      };
    }
    case "panel":
      return {
        html: `<div class="panel" id="${id}">
          ${b.icon ? `<div class="ico">${icon(b.icon, 26)}</div>` : ""}
          <h2>${esc(b.title)}</h2>
          ${b.text ? `<p>${esc(b.text)}</p>` : ""}
          ${b.addr ? `<div class="addr">${esc(b.addr)}</div>` : ""}
          ${b.addrZh ? `<div class="addr">${esc(b.addrZh)}</div>` : ""}
          ${b.copyLabel ? `<div class="copyrow">${esc(b.copyLabel)}</div>` : ""}
          ${b.buttons ? `<div class="btnline">${b.buttons.map((x) => `<div class="pillbtn">${x.icon ? icon(x.icon, 14) : ""} ${esc(x.label)}</div>`).join("")}</div>` : ""}
        </div>`,
        order: [{ id }],
      };
    case "form": {
      const fields = (b.fields || []).map((f) => {
        const cls = `field f${id}${f.full ? " full" : ""}${f.area ? " area" : ""}${f.value ? "" : " ph"}`;
        const text = f.value || f.ph || "";
        return `<div class="${cls}">${esc(text)}${f.select ? `<span class="chev">${icon("chev", 15)}</span>` : ""}</div>`;
      }).join("");
      return {
        html: `<div class="form" id="${id}">
          ${b.label ? `<div class="form-label">${icon(b.icon || "mail", 17)} ${esc(b.label)}</div>` : ""}
          <div class="fields">${fields}</div>
          ${b.button ? `<div class="btn">${esc(b.button)}</div>` : ""}
          ${b.note ? `<div class="note">${esc(b.note)}</div>` : ""}
        </div>`,
        order: [{ id, rows: `.f${id}` }],
      };
    }
    case "intro":
      return {
        html: `<div class="intro" id="${id}">
          <h2>${esc(b.title)}</h2>
          ${(b.paragraphs || []).map((p) => `<p>${esc(p)}</p>`).join("")}
        </div>`,
        order: [{ id }],
      };
    case "notice":
      return {
        html: `<div class="note" id="${id}">${esc(b.text)}</div>`,
        order: [{ id }],
      };
    default:
      throw new Error(`unknown block type: ${b.type}`);
  }
}

/* --------------------------------------------------------------------- pages */
const NAV = ["Home", "Events", "Departments", "Bible Plan", "Resources", "Giving", "Visit"];

function siteHead(active) {
  const links = NAV.map((n) => `<span${n === active ? ' class="on"' : ""}>${n}</span>`).join("");
  return `<div class="site-head">
    <div class="left">
      <span class="plate"><img src="assets/mcc-logo.png" alt="" /></span>
      <span class="nm">MOSAIC Christian Community</span>
    </div>
    <div class="site-nav">${links}</div>
  </div>`;
}

function pageBody(spec, sc) {
  const blocks = (sc.blocks || []).map((b) => ({ ...block(b), kind: b.type }));
  const heroKinds = new Set(["hero", "homehero"]);
  const pieces = [];
  let body = [];
  const flush = () => {
    if (!body.length) return;
    pieces.push(`<div class="site-body"><div class="wrap${sc.narrow ? " narrow" : ""}">${body.join("")}</div></div>`);
    body = [];
  };
  for (const b of blocks) {
    const raw = b.html;
    if (heroKinds.has(b.kind)) { flush(); pieces.push(raw); }
    else body.push(raw);
  }
  flush();
  return {
    html: `${siteHead(sc.active ?? spec.nav)}${pieces.join("")}`,
    order: blocks.flatMap((b) => b.order),
  };
}

function phoneScreen(sc) {
  const s = sc.screen;
  if (s === "search") {
    return `<div class="kiosk-head">
        <div class="kiosk-eyebrow">MCC</div>
        <h1>Check in</h1>
        <div class="kiosk-sub">Welcome. Find your name below and we’ll mark you present.</div>
      </div>
      <div class="kiosk-card">
        <div class="kiosk-label">Find your name</div>
        <div class="searchbox">${icon("search", 20)}<div class="q ph">Type two letters of any of your names</div></div>
        <div class="helper">Type at least two letters. Any part of your name works.</div>
      </div>
      <div class="kiosk-link">I cannot find my name</div>`;
  }
  if (s === "results") {
    return `<div class="kiosk-head">
        <div class="kiosk-eyebrow">MCC</div>
        <h1>Check in</h1>
        <div class="kiosk-sub">Welcome. Find your name below and we’ll mark you present.</div>
      </div>
      <div class="kiosk-card">
        <div class="kiosk-label">Find your name</div>
        <div class="searchbox">${icon("search", 20)}<div class="q">na</div></div>
        <div class="results">
          <div class="result active">Naom* Cart* <span class="tail">•••• 4821</span></div>
          <div class="result">Nath* Col* <span class="tail">•••• 7306</span></div>
        </div>
        <div class="helper">Tap your name. Names are partly hidden to keep the list private.</div>
      </div>`;
  }
  if (s === "confirm") {
    // The modal state stands on its own. The list it was opened from is behind
    // the dimmer in the product, but stacking live text under a dialog makes
    // both unreadable and unverifiable, so this frame shows the dialog alone.
    return `<div class="overlay">
        <div class="dialog">
          <h2>Is this you?</h2>
          <div class="person">
            <div class="nm">Naom* Cart*</div>
            <div class="tel">Phone ending 4821</div>
          </div>
          <div class="hint">Part of the name is hidden on purpose. Check the last four digits before you confirm.</div>
          <div class="actions">
            <div class="ghost">Not me</div>
            <div class="solid">Yes, check me in</div>
          </div>
        </div>
      </div>`;
  }
  if (s === "done") {
    return `<div class="kiosk-head">
        <div class="kiosk-eyebrow">MCC</div>
        <h1>Check in</h1>
        <div class="kiosk-sub">Welcome. Find your name below and we’ll mark you present.</div>
      </div>
      <div class="success">
        <div class="ring">${icon("check", 34)}</div>
        <h2>You're checked in</h2>
        <p>Attendance recorded. Thank you!</p>
      </div>`;
  }
  if (s === "fallback") {
    return `<div class="kiosk-head">
        <div class="kiosk-eyebrow">MCC</div>
        <h1>Check in</h1>
        <div class="kiosk-sub">Welcome. Find your name below and we’ll mark you present.</div>
      </div>
      <div class="fallback">
        <h2>First time with us?</h2>
        <div class="sub">Leave your name and we will say hello properly.</div>
        <div class="field ph">Full name</div>
        <div class="field ph">Phone or WeChat (optional)</div>
        <div class="field ph">Email (optional)</div>
        <div class="btn">Check me in</div>
      </div>`;
  }
  throw new Error(`unknown phone screen: ${s}`);
}

/* -------------------------------------------------------------------- scenes */
function sceneBody(spec, sc) {
  if (sc.kind === "title") {
    return {
      body: `<div class="scene">
        <div class="title-bg" id="bg" data-layout-allow-overflow></div>
        <div class="title-scrim"></div>
        <div class="title-top" id="top">
          <div class="lock"><span class="plate"><img src="assets/mcc-logo.png" alt="" /></span><span class="name">MOSAIC Christian Community</span></div>
          <div class="addr">www.mosaiclive.org</div>
        </div>
        <div class="title-copy">
          <div class="eyebrow" id="e">${esc(sc.eyebrow ?? spec.role)}</div>
          <div class="wordmark" id="w">MOSAIC</div>
          <div class="subword" id="s">Christian Community</div>
          <hr class="brass-rule" id="r" />
          <div class="claim" id="c">${esc(sc.claim ?? spec.claim)}</div>
        </div>
        <div class="title-foot">
          <div><div class="k">Changchun</div><div class="v">Jilin Province, China</div></div>
          <div class="r">${esc(sc.foot ?? "")}</div>
        </div>
      </div>`,
      anim: `tl.fromTo("#bg", { scale: 1.02 }, { scale: 1.1, duration: ${sc.duration}, ease: "none" }, 0);
      KIT.staggerIn(tl, ["#e", "#w", "#s"], 0.22, 0.2, { y: 34, duration: 0.7 });
      tl.fromTo("#r", { scaleX: 0, opacity: 0 }, { scaleX: 1, opacity: 1, duration: 0.6, ease: KIT.EASE }, 0.9);
      tl.fromTo("#c", { y: 22, opacity: 0 }, { y: 0, opacity: 1, duration: 0.7, ease: KIT.EASE }, 1.15);
      tl.fromTo("#top", { y: -14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, ease: KIT.EASE }, 0.1);`,
    };
  }

  if (sc.kind === "statement") {
    const facts = (sc.facts || []).map((f, i) =>
      `<div class="fact f${i}"><div class="k">${esc(f.k)}</div><div class="v">${esc(f.v)}</div></div>`).join("");
    return {
      body: `<div class="scene ${sc.tone === "dark" ? "scene-dark" : "scene-cream"}">
        <div class="mast">
          <div class="brand"><span class="plate"><img src="assets/mcc-logo.png" alt="" /></span><span class="brand-name">MOSAIC Christian Community</span></div>
          <div class="section">${esc(sc.section ?? spec.role)}</div>
        </div>
        <div class="statement">
          ${sc.eyebrow ? `<div class="eyebrow" id="e">${esc(sc.eyebrow)}</div>` : ""}
          <div class="display" id="h">${esc(sc.title)}</div>
          ${sc.lede ? `<div class="lede" id="l">${esc(sc.lede)}</div>` : ""}
        </div>
        ${facts ? `<div class="side-facts">${facts}</div>` : ""}
        <div class="foot"><span>MOSAIC Christian Community</span><span class="rule"></span><span>${esc(sc.foot ?? "mosaiclive.org")}</span></div>
      </div>`,
      anim: `KIT.staggerIn(tl, [${[sc.eyebrow && '"#e"', '"#h"', sc.lede && '"#l"'].filter(Boolean).join(", ")}], 0.24, 0.24, { y: 30, duration: 0.65 });
      ${facts ? `KIT.staggerIn(tl, gsap.utils.toArray(".side-facts .fact"), 0.75, 0.2, { y: 18, duration: 0.5 });` : ""}`,
    };
  }

  if (sc.kind === "page") {
    const p = pageBody(spec, sc);
    const t0 = 1.15;
    const anim = [
      `tl.fromTo("#br", { y: 34, opacity: 0 }, { y: 0, opacity: 1, duration: 0.7, ease: KIT.EASE }, 0.05);`,
      `tl.fromTo("#sb", { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, ease: KIT.EASE }, 0.15);`,
    ];
    p.order.forEach((o, i) => {
      const at = (t0 + i * 0.34).toFixed(2);
      anim.push(`tl.fromTo("#${o.id}", { y: 22, opacity: 0 }, { y: 0, opacity: 1, duration: 0.55, ease: KIT.EASE }, ${at});`);
      if (o.rows) anim.push(`KIT.staggerIn(tl, gsap.utils.toArray("${o.rows}"), ${(Number(at) + 0.18).toFixed(2)}, 0.14, { y: 12, duration: 0.4 });`);
    });
    return {
      body: `<div class="scene scene-dark">
        <div class="browser" id="br">
          <div class="chrome"><span class="dot"></span><span class="dot"></span><span class="dot"></span><div class="urlbar">${esc(sc.url ?? "www.mosaiclive.org")}</div></div>
          <div class="viewport">${p.html}${sc.sample ? '<div class="sample">Sample data</div>' : ""}</div>
        </div>
        ${sc.step ? `<div class="stepbar" id="sb"><div class="n">${esc(sc.step.n)}</div><div class="tx">${esc(sc.step.text)}</div></div>` : ""}
      </div>`,
      anim: anim.join("\n      "),
    };
  }

  if (sc.kind === "phone") {
    const tx = (sc.callouts || []).map((c, i) =>
      `<div class="fact f${i}"><div class="k">${esc(c.k)}</div><div class="v">${esc(c.v)}</div></div>`).join("");
    // Animate the screen's own blocks, never #kh/#kc: a transform on those
    // makes them the containing block for an absolutely positioned overlay,
    // and a zero-height block then centres the dialog off the top of the frame.
    const anim = [
      `tl.fromTo("#ph", { y: 54, opacity: 0 }, { y: 0, opacity: 1, duration: 0.75, ease: KIT.EASE }, 0.05);`,
    ];
    if (sc.screen !== "confirm") {
      anim.push(`KIT.staggerIn(tl, [".phone-screen .kiosk-head", ".phone-screen .kiosk-card, .phone-screen .success, .phone-screen .fallback"], 0.55, 0.2, { y: 18, duration: 0.5 });`);
    }
    if (sc.screen === "results" || sc.screen === "confirm") anim.push(`KIT.staggerIn(tl, gsap.utils.toArray(".result"), 1.15, 0.18, { y: 10, duration: 0.35 });`);
    if (sc.screen === "confirm") anim.push(`tl.fromTo(".overlay", { opacity: 0 }, { opacity: 1, duration: 0.4, ease: "none" }, 0.3); KIT.pop(tl, ".overlay .dialog", 0.45, 0.55);`);
    if (sc.screen === "done") anim.push(`KIT.pop(tl, ".success .ring", 1.2, 0.5); tl.fromTo(".success h2", { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, ease: KIT.EASE }, 1.55); tl.fromTo(".success p", { opacity: 0 }, { opacity: 1, duration: 0.4, ease: "none" }, 1.9);`);
    if (sc.screen === "fallback") anim.push(`KIT.staggerIn(tl, gsap.utils.toArray(".fallback .field, .fallback .btn"), 1.0, 0.12, { y: 10, duration: 0.35 });`);
    if (tx) anim.push(`KIT.staggerIn(tl, gsap.utils.toArray(".side-facts .fact"), 1.0, 0.22, { y: 16, duration: 0.5 });`);
    return {
      body: `<div class="scene scene-dark">
        <div class="mast">
          <div class="brand"><span class="plate"><img src="assets/mcc-logo.png" alt="" /></span><span class="brand-name">MOSAIC Christian Community</span></div>
          <div class="section">${esc(sc.section ?? "Check in")}</div>
        </div>
        <div class="statement" style="top:300px;width:860px">
          ${sc.eyebrow ? `<div class="eyebrow" id="e">${esc(sc.eyebrow)}</div>` : ""}
          <div class="display" style="font-size:74px" id="h">${esc(sc.title)}</div>
          ${sc.lede ? `<div class="lede" id="l" style="font-size:24px;max-width:800px">${esc(sc.lede)}</div>` : ""}
        </div>
        ${tx ? `<div class="side-facts" style="top:640px;right:auto;left:120px;width:860px">${tx}</div>` : ""}
        <div class="phone-frame" id="ph">
          <div class="phone-screen">
            <div class="phone-notch"></div>
            ${sc.sample ? '<div class="sample" style="top:52px">Sample data</div>' : ""}
            <div id="kh">${phoneScreen(sc).split('<div class="kiosk-card"')[0]}</div>
            <div id="kc">${phoneScreen(sc).includes('<div class="kiosk-card"') ? '<div class="kiosk-card"' + phoneScreen(sc).split('<div class="kiosk-card"')[1] : ""}</div>
          </div>
        </div>
      </div>`,
      anim: anim.join("\n      "),
    };
  }

  if (sc.kind === "focus") {
    return {
      body: `<div class="scene scene-dark">
        <div class="mast">
          <div class="brand"><span class="plate"><img src="assets/mcc-logo.png" alt="" /></span><span class="brand-name">MOSAIC Christian Community</span></div>
          <div class="section">${esc(sc.section ?? spec.role)}</div>
        </div>
        <div class="focus">
          <div class="card" id="card">
            <div class="ring" id="ring">${icon("check", 34)}</div>
            <h2 id="h">${esc(sc.title)}</h2>
            <p id="p">${esc(sc.message)}</p>
            ${sc.meta ? `<div class="meta" id="m">${esc(sc.meta)}</div>` : ""}
          </div>
        </div>
        <div class="foot"><span>MOSAIC Christian Community</span><span class="rule"></span><span>${esc(sc.foot ?? "mosaiclive.org")}</span></div>
      </div>`,
      anim: `tl.fromTo("#card", { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.7, ease: KIT.EASE }, 0.1);
      KIT.pop(tl, "#ring", 0.65, 0.5);
      KIT.staggerIn(tl, ["#h", "#p"${sc.meta ? ', "#m"' : ""}], 0.85, 0.22, { y: 14, duration: 0.45 });`,
    };
  }

  if (sc.kind === "recap") {
    const items = (sc.items || []).map((t, i) =>
      `<div class="recap-item ri"><div class="n">${String(i + 1).padStart(2, "0")}</div><div class="tx">${esc(t)}</div></div>`).join("");
    return {
      body: `<div class="scene scene-cream">
        <div class="mast">
          <div class="brand"><span class="plate"><img src="assets/mcc-logo.png" alt="" /></span><span class="brand-name">MOSAIC Christian Community</span></div>
          <div class="section">${esc(sc.section ?? "Recap")}</div>
        </div>
        <div class="recap">
          <div class="eyebrow" id="e">${esc(sc.eyebrow ?? "Recap")}</div>
          ${items}
        </div>
        <div class="foot"><span>MOSAIC Christian Community</span><span class="rule"></span><span>${esc(sc.foot ?? "mosaiclive.org")}</span></div>
      </div>`,
      anim: `KIT.staggerIn(tl, ["#e"], 0.2, 0.3, { y: 14, duration: 0.45 });
      KIT.staggerIn(tl, gsap.utils.toArray(".ri"), 0.55, 0.28, { y: 18, duration: 0.5 });`,
    };
  }

  if (sc.kind === "lockup") {
    return {
      body: `<div class="scene scene-dark">
        <div class="lockup">
          <span class="plate" id="lg"><img src="assets/mcc-logo.png" alt="" /></span>
          <div class="tag" id="tg">${esc(sc.tag ?? "MOSAIC Christian Community")}</div>
          <div class="url" id="u">${esc(sc.url ?? "www.mosaiclive.org")}</div>
        </div>
      </div>`,
      anim: `KIT.pop(tl, "#lg", 0.15, 0.55);
      KIT.staggerIn(tl, ["#tg", "#u"], 0.55, 0.22, { y: 16, duration: 0.5 });`,
    };
  }

  throw new Error(`unknown scene kind: ${sc.kind}`);
}

/* ------------------------------------------------------------------ emitters */
function sceneFile(spec, sc, id) {
  const { body, anim } = sceneBody(spec, sc);
  return `<!doctype html>
<html lang="en">
  <head><meta charset="UTF-8" /><title>${esc(spec.title)} — ${id}</title></head>
  <body>
    <template>
      <style>
        @import url("tokens.css");
        @import url("ui.css");
        #root { position: absolute; inset: 0; overflow: hidden; }
      </style>
      <div id="root" data-composition-id="${id}" data-width="1920" data-height="1080">
        ${body}
      </div>
      <script>
        (function () {
          var tl = gsap.timeline({ paused: true });
          ${anim}
          window.__timelines["${id}"] = tl;
        })();
      </script>
    </template>
  </body>
</html>
`;
}

function hostFile(spec, scenes, total) {
  const clips = scenes.map((s, i) =>
    `      <div class="clip" id="${s.id}" data-composition-id="${s.id}"
           data-composition-src="compositions/${s.id}.html"
           data-start="${s.start}" data-duration="${s.dur}" data-track-index="${i}"
           data-width="1920" data-height="1080"></div>`).join("\n");
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1080" />
    <title>${esc(spec.title)}</title>
    <script src="assets/gsap.min.js"></script>
    <link rel="stylesheet" href="tokens.css" />
    <link rel="stylesheet" href="ui.css" />
    <script src="kit.js"></script>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0"
         data-width="1920" data-height="1080" data-duration="${total}">
${clips}
    </div>
    <script>
      KIT.whenReady(function () {
        var tl = gsap.timeline({ paused: true });
        tl.to({}, { duration: ${total} }, 0);
        window.__timelines["main"] = tl;
      });
    </script>
  </body>
</html>
`;
}

/* ---------------------------------------------------------------------- main */
const specPath = process.argv[2];
if (!specPath) { console.error("usage: build.mjs <spec.json>"); process.exit(1); }
const spec = JSON.parse(readFileSync(specPath, "utf8"));
if (!spec.mode) throw new Error(`${spec.slug}: mode is required`);

const dir = join(SOURCE, "build", spec.slug);
const comp = join(dir, "composition");
mkdirSync(join(comp, "compositions"), { recursive: true });

let at = 0;
const scenes = spec.scenes.map((sc, i) => {
  const id = `s${String(i + 1).padStart(2, "0")}`;
  const s = { id, sc, start: +at.toFixed(2), dur: +Number(sc.duration).toFixed(2) };
  at += Number(sc.duration);
  return s;
});
const total = +at.toFixed(2);
if (total > 300) throw new Error(`${spec.slug}: ${total}s exceeds the 5:00 ceiling`);

for (const s of scenes) writeFileSync(join(comp, "compositions", `${s.id}.html`), sceneFile(spec, s.sc, s.id));
writeFileSync(join(comp, "index.html"), hostFile(spec, scenes, total));

for (const f of ["tokens.css", "ui.css", "kit.js"]) copyFileSync(join(KIT, f), join(comp, f));
cpSync(join(KIT, "assets"), join(comp, "assets"), { recursive: true, force: true });
writeFileSync(join(comp, "hyperframes.json"), JSON.stringify({
  $schema: "https://hyperframes.heygen.com/schema/hyperframes.json",
  registry: "https://raw.githubusercontent.com/heygen-com/hyperframes/main/registry",
  paths: { blocks: "compositions", components: "compositions/components", assets: "assets" },
  media: { autoProxy: true },
}, null, 2) + "\n");

if (spec.caption) {
  const capDir = join(SOURCE, "captions", spec.slug.split("/")[0]);
  mkdirSync(capDir, { recursive: true });
  writeFileSync(join(SOURCE, "captions", `${spec.slug}.txt`), spec.caption.trim() + "\n");
}

// The cut this composition was built from. finish.sh refuses to publish when
// it no longer matches the spec, so a render made before an edit cannot be
// stamped as if it were current.
writeFileSync(join(dir, "build.json"), JSON.stringify({
  cutHash: cutHash(spec),
  builtAt: new Date().toISOString(),
  spec: spec.slug,
}, null, 2) + "\n");

const mm = Math.floor(total / 60), ss = String(Math.round(total % 60)).padStart(2, "0");
console.log(`${spec.slug}: ${scenes.length} scenes, ${mm}:${ss} (${total}s) -> ${comp}`);
