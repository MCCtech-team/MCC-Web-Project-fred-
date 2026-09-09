# Architecture

## Stack

| Piece | Version | Notes |
|---|---|---|
| Next.js | ^16.2.6 | App Router, Turbopack, React Server Components |
| React | ^19.2.1 | |
| TypeScript | ^5.7.2 | strict |
| Tailwind | ^3.4.17 | mobile-first; no plugins |
| Supabase JS | ^2.106.2 | service-role client, server-side only |
| framer-motion | ^12.39.0 | hero parallax, drawers, drag, entrance |
| lucide-react | ^0.468.0 | all icons |
| recharts | ^3.10.1 | member charts, dynamically imported |
| zod | ^3.24.1 | every API boundary |
| bcryptjs | ^3.0.3 | password hashing, 12 rounds |
| jose | ^6.2.3 | session JWT, HS256, 8h |
| exceljs | ^4.4.0 | member xlsx export |
| qrcode | ^1.5.4 | attendance//form QR generation |
| clsx + tailwind-merge | ^2.1.1 / ^3.6.0 | the `cn()` helper |

Scripts: `dev`, `build`, `start`, `lint`. **`npm run dev` OOMs on some hosts** —
verify with `npm run build && npm start`.

## Layout

```
app/
  layout.tsx              Inter via next/font (CSS var --font-inter), metadata
  globals.css             design tokens as CSS: glass, card-fixed, hero pinning
  icon.png, apple-icon.png  favicon generated from the logo's dove mark
  page.tsx                homepage (493 lines)
  admin/                  page, login, change-password
  api/                    30 route handlers
  <public pages>/         events, departments, bible-plan, resources, giving,
                          visit, first-timer, membership/create,
                          attendance/[qrToken], attendance/check-in,
                          forms/[qrToken], forms/first-timer/[qrToken]
components/
  ui/                     Button, Card, Input, Badge, DataTable
  admin/                  AdminTabContext, ContentTabs, OverviewDashboard, fields
  members/                MembersPanel + 9 supporting components
  attendance/             AttendancePanel
  PublicLayout.tsx        PublicShell, PageHero, LogoPlate, PublicFooter,
                          SectionIntro, ContentCard
  HeroExperience.tsx      HeroBackdrop, HeroMenu (portalled to body), HeroNav
                          (HeroNav is dead code)
  FloatingChat.tsx        draggable Q&A launcher
  ChurchSocials.tsx       brand-coloured social icon row
  MapLink.tsx             opens the address in the device's own map app
  BackButton.tsx          floating "<", auto-hides after 2s idle
  ScrollHeader.tsx        sticky nav + back-to-top
  MotionPrimitives.tsx    Reveal, LiftCard, GlassCard, Stagger
lib/
  store.ts (3268)         all data access
  types.ts (647)          every entity + Database
  auth.ts                 sessions, login, bootstrap admin
  permissions.ts          roles → permissions → collections
  tenant.ts               workspace constants
  ai.ts                   knowledge base matching + LLM prompts
  members.ts, attendance.ts, memberHealth.ts, communication.ts
  churchLinks.ts          church name + social/Zoom links
  adminClient.ts          shared client-side save plumbing
  savedItem.ts            SavedItem type + applySavedItem (client-safe)
  cn.ts, rateLimit.ts, supabase.ts, memberAuth.ts, savedItem.ts
supabase/migrations/      10 .sql files — applied history, never edit
```

## Data flow

**Public page** → `readPublicDb()` → 12 narrow selects → `publicSnapshot()`
filters to published/public rows → render. `export const dynamic = "force-dynamic"`.

> `readPublicDb` exists because `readDb()` fans out to 29 selects and
> `publicSnapshot` discards ~17 of them — including the entire members table.
> Every visitor page load was pulling member PII to render service times.

**Admin load** → `app/admin/page.tsx` runs `Promise.all([readDb(),
readAdminDashboardCounts()])` = 29 + 18 queries → `AdminPanel` holds the whole
`Database` in state.

**Admin save** → `POST /api/records` → zod → permission gate → `saveRecordItem()`
→ **one row back**, not the database. Client merges with `applySavedItem`.

> This used to end every save with `readDb()` and return the entire database, so
> one field edit cost ~31 round trips. `saveRecord()` still returns a `Database`
> for four other callers, but they now pay for that re-read explicitly.

**Per-collection read** → `GET /api/admin/[collection]` → `readCollection()` →
one select. Previously `readDb()` returning one of 29 results.

## Read primitives in lib/store.ts

| Function | Cost | Use |
|---|---|---|
| `readDb()` | 29 selects | admin only |
| `readPublicDb()` | 12 selects | public pages |
| `readCollection(name)` | 1 select | one admin module |
| `readAdminDashboardCounts()` | 18 `count head:true` | dashboard tiles |
| `publicSnapshot(db)` | pure filter | narrows to public-safe rows |

`safeData()` turns a failed non-core query into `[]`. That is why `readDb`
returns `failedCollections: string[]` — without it a broken table is
indistinguishable from an empty one. The admin banners the list.

A failure in one of 9 **core** tables (`admin_users`, `site_sections`, `events`,
`departments`, `resources`, `visitors`, `message_templates`, `bible_plan`,
`giving_items`) returns `emptyDatabase(reason)` with `connected: false`.

## Auth

- `mosaic_admin` httpOnly cookie, jose HS256, 8h, `sameSite: strict`, `secure` in prod.
- Session payload: `id, email, displayName, role, mustChangePassword, exp`. **No
  workspace** — the tenant is a constant.
- `currentAdmin()` **re-reads the row from the database on every call**, so a role
  change or deactivation takes effect immediately. The JWT is identity only.
- `ensureBootstrapAdmin()` creates the first super_admin from
  `BOOTSTRAP_ADMIN_PASSWORD`; **returns null and creates nothing if unset**.
- While `mustChangePassword` is true every admin API returns 403 and `/admin`
  redirects to `/admin/change-password`. Only the account itself can clear it.
- No `middleware.ts` — gating is per-route.

## Rendering and performance

- All public pages `force-dynamic`; no ISR, no `unstable_cache`.
- `recharts` is `next/dynamic({ ssr: false })` — loading it eagerly exhausted the
  V8 heap during Turbopack dev compilation.
- Hero pinning is CSS `position: sticky` under `@media (max-width: 767px)`, never
  a scroll-linked transform: the compositor handles sticky, so it does not judder.

## Environment

```
SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY   required; no Supabase = JSON fallback
SESSION_SECRET                            required in prod or secretKey() throws
                                          (AUTH_SECRET / NEXTAUTH_SECRET also read)
BOOTSTRAP_ADMIN_PASSWORD                  optional; enables first-admin creation
AI_PROVIDER, ANTHROPIC_API_KEY, ANTHROPIC_MODEL, GEMINI_API_KEY, GEMINI_MODEL
```

## Storage

One public Supabase bucket, **`mosaic-uploads`**, created `public: true` by
`app/api/media/route.ts` if missing. Path convention:

```
mosaic-live/{MOSAIC_WORKSPACE_ID}/{table}/{recordId}/{uuid}-{filename}
```

Images render through a plain `<img>`, not `next/image`, so the Supabase host
needs no `next.config` entry.

## Environment note

`data/mosaic-live-db.json` is the no-Supabase fallback. Gitignored, contains a
seeded admin with **no password hash**, so it cannot be logged into.
