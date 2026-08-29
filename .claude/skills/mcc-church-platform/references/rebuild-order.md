# Rebuild order

Build in this sequence. Each phase compiles and is verifiable before the next.
`npm run dev` OOMs on some hosts — verify with `npm run build && npm start`.

## 0 — Scaffold

`create-next-app` (App Router, TypeScript, Tailwind). Add: `@supabase/supabase-js
bcryptjs jose zod framer-motion lucide-react recharts qrcode exceljs clsx
tailwind-merge`. Init git and commit before anything else.

`.gitignore` must cover: `.next/`, `node_modules/`, `.env.local`,
`data/*.json`, `tokens.txt`, `docs/migration/`, `tsconfig.tsbuildinfo`.

## 1 — Design system

`tailwind.config.ts` tokens, `app/globals.css` classes, `lib/cn.ts`, `components/ui/*`,
`MotionPrimitives`. Load Inter via `next/font`. Generate the favicon.

Verify: a page using `.glass-panel` shows the inset top edge and lifts on hover;
`prefers-reduced-motion` removes the transform.

## 2 — Types and tenancy

`lib/types.ts` (34 collections + status fields), `lib/tenant.ts`,
`lib/supabase.ts`. No data access yet.

## 3 — Database

Write migrations in order. Every table: `id uuid default gen_random_uuid()`,
`workspace_id`, `organization_id`, `created_at`, `updated_at`, RLS enabled,
`(workspace_id, …)` index on the hot path. Make them **idempotent**
(`create table if not exists`, `add column if not exists`, drop-then-add
constraints). CHECK constraints must mirror the TypeScript unions.

Then seed by hand (see data-model.md, "Content that lives only in Supabase").

## 4 — Store

`lib/store.ts`: `scopedSelect`/`scopedCount`, row mappers both directions,
`readDb`, `readPublicDb`, `readCollection`, `readAdminDashboardCounts`,
`publicSnapshot`, `saveRecordItem`/`saveRecord`, `safeData`, `emptyDatabase`.

Build `failedCollections` from the start — retrofitting honesty is harder than
building it in.

## 5 — Auth and permissions

`lib/auth.ts` (jose, bcrypt 12, `currentAdmin()` re-reading the row,
`ensureBootstrapAdmin`), `lib/permissions.ts` (11 roles, 30 keys,
`collectionAccess` **deny by default**), `lib/rateLimit.ts`.

Verify: wrong password → 401; unmapped collection → 403; deactivating an account
takes effect on its next request.

## 6 — Public shell and homepage

`PublicLayout` (PublicShell, PageHero, LogoPlate, PublicFooter, SectionIntro,
ContentCard), `ScrollHeader`, `HeroExperience`, then the homepage.

Verify at **375px and 1280px**: zero horizontal overflow, zero touch targets under
44px, hero sticky on mobile and static on desktop.

## 7 — Public pages and forms

events, departments, bible-plan, resources, giving, visit, first-timer,
membership/create, attendance QR routes, custom form routes. Public API routes
with zod + rate limiting.

Verify: name + phone submits; name alone → 400.

## 8 — Admin shell

`app/admin/page.tsx`, `AdminPanel`, `AdminSidebar`, `AdminTabContext`,
`admin/fields.tsx`, `OverviewDashboard`, `lib/adminClient.ts`, `lib/savedItem.ts`.

`/api/records` returns **one row**, never the database.

Verify: every tab renders; a save updates one row without a full reload.

## 9 — Admin modules

`ChurchOperationsPanel` (13 config-driven modules), `MembersPanel` (Overview /
Approvals / Spreadsheet / Trash), `AttendancePanel`, `DataTable`.

Verify: approve moves a member `pending_review → active`; reject → `archived`;
trash → restore → purge; purge cannot touch a live member.

## 10 — AI

`lib/ai.ts` (knowledge-base matching, then LLM), `/api/chat`, `FloatingChat`,
admin AI routes. Every output is a draft; never claim anything was sent.

## 11 — Polish

`BackButton`, `ChurchSocials`, mobile pass, `card-fixed`, `grid-center-orphan`,
scroll smoothness.

## 12 — Deploy

Vercel. `.vercelignore` excludes `.next/`, `node_modules/`, every `.env*`,
`tokens.txt`, `docs/migration/`, the local JSON db. Set `SUPABASE_URL`,
`SUPABASE_SERVICE_ROLE_KEY`, `SESSION_SECRET`, and the AI keys.

First admin: set `BOOTSTRAP_ADMIN_PASSWORD`, hit login once, change the password,
then unset it.

---

## Verification that actually catches things

- **Measure, don't assume.** Render and read computed values.
- **Repeat page checks.** A single pass has produced false "clean" results; three
  passes caught a stale row that appeared intermittently.
- **A skipped check is not a passed check.** If a query 400s, fix the query.
- **Baseline before, compare after.** Capture section heights at 1280px before a
  mobile change, and diff after — that is how a 3px desktop drift was caught.
- **Verify the compiled output**, not just the source: `grep` the built CSS for the
  rule and the served HTML for the class.
- **Prove auth is real.** A wrong password must 401. If it does not, the "success"
  proves nothing.
