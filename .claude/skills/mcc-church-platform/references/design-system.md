# Design system

## Admin form primitives — `components/admin/fields.tsx`

`Field`, `TextArea`, `Select`/`SelectField`, `StatusSelect`, `Checkbox`,
`SaveButton`, `CopyButton`, `EditableList`, `FormHeader`.

All uncontrolled: `name` + `defaultValue` (or `defaultChecked`), read back with
`formValues()` on submit. Labels stack above their control, **except `Checkbox`**,
whose label sits beside the box — a full-width tick under a caption reads as a
stray mark.

> **A checkbox needs help to save an "off".** `formValues()` builds from
> `FormData`, and an unchecked box is absent from it entirely. The settings
> writer merges over the stored blob, so an absent key leaves the old `true`
> in place: ticking would save, unticking would report success and change
> nothing. The form's submit transform must set the key unconditionally
> (`values.thing === "on"`), never rely on `...values`.

## Tokens — `tailwind.config.ts`

```
ink #171717   charcoal #222220  dusk #2f3334   stone #6f6b63   pewter #a6a198
ivory #f7f3ea  smoke #e8e3d8    champagne #f3dfb9
brass #c6a15b  amber #d79a2b    cedar #304b43   wine #6d3133   clay #8f5b49
moss #304b43   gold #c6a15b     cream #f7f3ea   cloud #ebe6dc
```

Three pairs are duplicates: `cedar == moss`, `gold == brass`, `cream == ivory`.
Kept because ~200 class names reference them; collapsing is a separate pass.

```
boxShadow: soft  0 18px 52px rgba(33,29,22,.1)
           glass 0 24px 80px rgba(0,0,0,.28)
           halo  0 0 44px rgba(198,161,91,.28)
           lip       inset 0 1px 0 rgba(255,255,255,.78)
           lip-dark  inset 0 1px 0 rgba(255,255,255,.12)
backdropBlur: glass 20px
transitionTimingFunction: house cubic-bezier(0.22, 1, 0.36, 1)
```

**The house curve is `cubic-bezier(0.22, 1, 0.36, 1)` at ~220ms.** Everything eases
on it. Body copy is **serif by default**; `.font-sans-ui` switches to Inter, loaded
via `next/font` as `--font-inter`.

## Custom classes — `app/globals.css`

| Class | What it is |
|---|---|
| `.focus-ring` | 3px brass outline on `:focus-visible`, offset 3px. Universal. |
| `.glass-panel` | The card. Gradient + `backdrop-filter: blur(20px) saturate(1.4)` + 1px white border + **inset 1px white top edge**. |
| `.glass-interactive` | The hover: lift 2px, brighten, deepen the top edge, brass ambient glow, press on `:active`. |
| `.glass-inset` | The inset tile, replacing flat `bg-cloud`. |
| `.admin-canvas` | Admin ground: three fixed radial gradients. Glass needs something to refract. |
| `.card-fixed` | Flex column, centred both ways, `min-height: 13.5rem` (17rem from md). |
| `.hero-pinned` | `position: sticky; top: 0` — **only under `max-width: 767px`**. |
| `.scrolls-over-hero` | `position: relative; z-index: 10`. Inert without the sticky. |
| `.grid-center-orphan` | A lone trailing odd card spans the full row. **Below md only.** |
| `.text-legible` | Layered shadow for text on a photograph. Shadow only. |
| `.hero-title` | Text-shadow that lets white type sit on a bright image. |
| `.surface-panel` | Opaque frosted panel (pre-glass; still used by ContentCard). |
| `.surface-panel-dark` | Dark-surface glass. |
| `.cinematic-grain` | Soft-light grid overlay. |
| `.scrollbar-thin`, `.mosaic-grid`, `.hero-bg-drift` | |

The signature of the language is **the inset 1px white top edge** — light catching
the top lip of a raised surface. It is what makes flat cards look lit.

Global: `overscroll-behavior-y: none`, `-webkit-overflow-scrolling: touch`, and a
220ms house-curve transition on every `a`, `button`, `[role="button"]`, `summary`
— covering `:active`, since a phone has no hover.

`prefers-reduced-motion` kills animation globally, unpins the hero, and drops the
`.glass-interactive` transform (the duration override alone would only make the
jump instant, not absent).

## Components — `components/ui/`

- **Button** — `primary | secondary | ghost | danger` × `sm | md`. Reconciles
  three unrelated button recipes that previously had no hover state at all.
  `LinkButton` is the anchor form. `min-h-11` touch floor.
- **Card / CardInset / CardHeader** — replaces `rounded-3xl bg-white p-5
  shadow-soft`, which appeared verbatim 32 times. `interactive` is opt-in: a card
  that lifts but does nothing is a lie about affordance.
- **Input / TextArea / Select** — uncontrolled (`name` + `defaultValue`, read via
  `formValues`). Real focus state, not just the outline ring.
- **Badge** + `toneForStatus()` — `neutral | success | warning | danger | info`.
- **DataTable** — the shared table. Columns config, sort (numeric collation),
  filter, pagination, sticky `aria-sort` headers, row click + keyboard, loading
  skeletons, **distinct error and empty states**, and a "showing X–Y of N" line.

> Before DataTable there was no table component: two unrelated `<table>`s and
> several div-card pseudo-tables, two of which hard-sliced to 20 and 30 rows with
> nothing on screen saying so. Never render a truncated view without saying so.

`components/admin/fields.tsx` holds the CRUD form primitives (EditableList, Field,
TextArea, Select, StatusSelect, FormHeader, SaveButton, CopyButton). `Select` takes
a `humanize` prop — it absorbed a near-duplicate `SelectField`.

`MotionPrimitives`: `Reveal` (scroll entrance), `LiftCard` (transform only),
`GlassCard` (lift **and** light), `Stagger` (capped delay, so a long list does not
spend seconds fading in).

## Layout rules

- Mobile-first. Base = mobile, `md:` = desktop.
- **Pair every `md:text-*` with `md:leading-*`.** The media query resolves after a
  base `leading-tight` and silently overrides it. This drifted a desktop section
  by 3px and was hard to find.
- `md:contents` dissolves a mobile-only wrapper above the breakpoint, restoring the
  original DOM so desktop layout is untouched.
- Touch targets `min-h-11` (44px). Verified zero under 44px at 375px.
- Cards: two-up on mobile (`grid-cols-2 md:grid-cols-3`), except the service-times
  and address cards, which are full-width stacked — their copy is too long for a
  166px column.

## Floating controls — all three, no overlap

| Control | Position | Behaviour |
|---|---|---|
| Q&A launcher | bottom-right, above back-to-top | Draggable anywhere, position remembered in `localStorage`, clamped into the viewport on restore/resize/rotate |
| Back `<` | bottom-left | Fades after 2s idle; wakes on scroll/pointer/touch/key; never fades while focused |
| Back to top | bottom-right | Appears after scrolling |

**Portal any overlay to `document.body`.** `position: sticky`, `transform`,
`filter` and `backdrop-filter` all create stacking contexts, so a `fixed z-50`
overlay rendered inside one is trapped in it and can be painted over by an
ordinary sibling with a lower z-index. `HeroMenu` hit exactly this.

**Any overlay must lock the page beneath it.** Save `document.body.style.overflow`,
set `hidden`, restore the saved value on cleanup, and give the overlay
`overflow-y-auto overscroll-contain` with `items-start` (not centred) so a panel
taller than the phone can scroll rather than being clipped. `AdminSidebar`,
`members/Modal` and `HeroMenu` all do this. Without it a drag inside the overlay
scrolls the page behind instead.

Drag details: the shell carries the drag with `dragListener={false}` and a
`useDragControls` started from the launcher (the shell is `pointer-events-none`).
Displacement lives in motion values, so dragging does not re-render. A gesture past
**6px** is a drag, so the click it ends with does not open the panel.

## The hero photograph

`public/website-bg4.png` — 1712×1069, a 1.60-ratio landscape shot of the church,
with red crosses on the gable and steeple.

> It was once rendered at `opacity-45 blur-[3px]` under a scrim ramping to 82%
> black. Composited: brightest pixel ~27% grey, mid-tones 10–14%. The building and
> doves were crushed out and only the saturated red survived — testers said "too
> dim" and "the only visible thing is the redcross". Full opacity, no blur, the
> homepage's lighter three-stop scrim and gold bloom fixed both at once:
> mean luminance +42%, highlights +60%.

On a portrait phone `cover` still crops it. The hero is short on mobile
(`min-h-[30rem]`, `md:min-h-screen`) so more of the building stays in frame.

Favicon: `app/icon.png` / `apple-icon.png`, generated by cropping the dove roundel
(x 0–150 of the 400×150 logo) onto ivory. The site previously had none.
