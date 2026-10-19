# Security

The rules this codebase follows. **Read this before writing code here** — human or agent.

Owner: Frederick (repo owner) · Last reviewed: **2026-10-19** · Base commit: `eeed4ae`
(pass-2 to pass-5a–5d changes in the working tree are uncommitted)
Assurance target: **ASVS L2**, with **L3 handling for member, prayer-request and health data**

> This file describes the rules and the current state honestly. Where the repo does not yet meet a
> rule, the gap is named rather than hidden. The dated, control-by-control result is in
> [`COMPLIANCE-REGISTER.md`](COMPLIANCE-REGISTER.md).

---

## Reporting a vulnerability

**No monitored security address is configured yet.** This is an open item, not a claim that one
exists. Until the owner creates one (see `COMPLIANCE-REGISTER.md` → “Needs you” N-06):

- Report privately to the repo owner through the private GitHub repository `Fred2E/mosaic-live`.
- Do not open a public issue for a suspected vulnerability.
- Target acknowledgement: 3 business days. Target resolution for critical issues: 14 days.

**In scope:** this Next.js application, its API routes, its Supabase schema and storage policies.
**Out of scope:** Supabase, Vercel, Anthropic, Google and other third-party platforms themselves;
denial-of-service testing; social engineering.

We will not pursue legal action against good-faith research that respects user privacy, avoids
service degradation and gives us reasonable time to fix.

---

## The rules

### 1. Secrets
- No secret in the repo, in CI config, in a client bundle, or in any `NEXT_PUBLIC_*` variable.
  **Anything prefixed for the client is public.**
- Runtime secrets come from the platform environment (Vercel Project → Settings → Environment
  Variables) or `.env.local` for local development. `.env*` is gitignored; `.env.example` is the
  only committed file and contains names, never values.
- `tokens.txt` is a **local scratch file and must never be committed**. It currently holds live
  credentials; rotating them is an owner task, and the file must be removed after rotation. See
  `ROTATION-RUNBOOK.md`.
- A leaked secret is **rotated at the issuer first**, then purged from history. Deleting the commit
  is not a fix.
- The Supabase **service-role key bypasses RLS**. It is a production credential, not a convenience
  key. It must never be used in a client component, a public route or a build-time constant.

### 2. Input and output
- Every public and admin write is validated server-side against a Zod schema at the route boundary.
  Unknown fields are rejected by `.strict()` where the schema declares them; schemas that use
  object stripping must be reviewed so extra fields cannot reach a writer.
- Client-side validation is UX, never a control.
- Database access goes through the Supabase query builder. No string-interpolated SQL. Dynamic
  identifiers (table names, columns) come only from the hard-coded `collectionAccess` map and
  `directRecordRow` allow-list — never from a request body.
- Output is rendered through React, which escapes text. **No `dangerouslySetInnerHTML` with user or
  model output.** Model output is displayed as text and treated as untrusted.
- Exports and CSV neutralise spreadsheet formulas (`=`, `+`, `-`, `@`, tab, CR) before a cell is
  written — `lib/csv.ts`, covered by `tests/unit/csv.test.ts` (`SEC-06` / `F-12`).
- Uploads are bounded **while reading**, not after buffering. A declared `Content-Length` over the
  cap is rejected before parsing, a chunked multipart body is read through an 8.25 MB ceiling, and a
  non-multipart or malformed body is a 400 — never an unhandled 500 (`SEC-17` / `F-55`).

### 3. Access control
- **Two questions on every request: are you authenticated, and may you touch this row.**
  `currentAdmin()` answers the first; the permission check answers the second.
- Permissions are named keys checked by name (`hasPermission`, `canViewCollection`,
  `canManageCollection`). `collectionAccess` is **deny-by-default**: an unmapped collection is
  refused, not allowed.
- A collection permission is not a licence to return unrelated collections. API responses return
  the minimum object needed; returning the whole `db` is a defect even when the caller is an admin.
  Dashboard **counts** are redacted by the same rule (`redactCountsForRole`) — a total is data.
- **View and manage are separate permissions.** A GET uses a `view_*` key; a POST/PATCH/DELETE
  uses the matching `manage_*` key. A route table that maps one key to every verb is a defect
  (`F-45`).
- **An attachment inherits the permission of what it is attached to.** `view_public_content` is
  not permission to read a member, minute or report attachment; media listing and file delivery
  both check the linked module (`canViewMediaLinkedTo`, `F-44`), and an upload may not be attached
  to a module the caller cannot write (`canUploadMediaLinkedTo`, `F-54`). An asset with **no**
  linked module requires `manage_public_content`; the empty value is never treated as the public
  library. Publishing (`visibility=public`) also requires `manage_public_content` — deciding a file
  belongs to your module is not permission to put it on the internet.
- **Only the upload route creates a media asset.** The generic collection routes refuse
  `mediaAssets` create and update. Otherwise a module writer could plant a row with an arbitrary
  `file_url`, and `/api/media/file` would mint a signed URL for any private path — a signed-URL
  oracle (`F-53`). The file route additionally refuses a path that is not a stored, non-public
  asset.
- **A department report belongs to its submitter.** `submittedBy` is stamped from the session on
  create and may not be changed by the client. Update and delete are allowed only to that admin or
  to a role holding `manage_secretariat_reports`; a missing or unreadable row is denied, and ids are
  compared case-insensitively (`F-46`).
- Object ownership is checked in every route that takes an id. Public attendance lookups use a
  short-lived AES-256-GCM handle bound to the lookup scope; the handle is the object capability.
  The response that consumes the handle returns the minimum object — a masked name only, never the
  resolved row (`F-34`, fixed in code; author-run checks only).
- A new route, column, bucket or table grants nothing until it is granted here and in
  `lib/permissions.ts`.
- **Never widen a role to make a screen work.** `technical_admin` and `super_admin` are separate
  roles; a user-management permission must not imply data permissions (`AUTH-13`).

### 4. Errors and logging
- Fail closed. The user gets “that did not work”; the log gets the detail.
- `sanitizeSupabaseError()` logs a redacted detail server-side and returns only
  `"Database operation failed."` to the caller. Do not add new routes that surface raw Supabase
  errors.
- Never log a password, token, session id, OTP, full phone number or prayer request — including in
  URL query strings.
- Security-relevant events (sign-in success/failure/rate-limit/lockout, sign-out, password change,
  admin creation and role change, member view/update/trash/restore/decide/purge, attendance
  changes and voids, exports, media view/upload/delete, settings, AI generation with provider token
  totals) are written to append-only `audit_events` by `lib/audit.ts`, with actor, role, action,
  subject and UTC timestamp (`OPS-01`). Audit writes **fail open**: a failed insert is logged and
  never turns a successful action into a 500. **The table's migration is not yet applied, so writes
  currently fail open to a logged no-op; nothing reads or alerts on the table.** The response plan
  is `docs/INCIDENT-RESPONSE.md`.

### 5. Dependencies
- `package-lock.json` is committed. Install with `npm ci` in CI and on release machines.
- Direct dependencies are pinned exactly (`save-exact=true`), and `.github/workflows/security.yml`
  runs `npm ci`, a blocking production audit, signature verification and SBOM generation.
- New dependencies are reviewed by a human for downloads, maintenance, install scripts and name
  (typo-squatting). An unexpected version bump is a **review event**, not a routine merge.
- Critical advisories fixed within **7 days**; high within **30 days**. Current state: **0
  production advisories** (`npm audit --omit=dev`), Next 16.4.2. Seven high **dev-only** advisories
  remain in the `braces`/`micromatch`/`chokidar` chain with no patched upstream release; they are
  recorded rather than cleared (`SUPPLY-02` / `F-11`). The CI workflow has not run yet — the repo
  has no remote.

### 6. Rate limits and cost
- Rate limits are required on auth, public writes, lookups, uploads and every paid-API route.
  Uploads are capped at **30 per 10 minutes per admin account** (`limits.upload`); the limit is
  checked before the body is read.
- The current limiter is an in-process `Map`. That is acceptable only for a single instance. Any
  multi-instance or serverless deployment needs a shared store (Redis/Upstash) — see `ABUSE-02`.
- Client IP comes from `x-real-ip`, falling back to the **last** proxy hop, not the first
  `X-Forwarded-For` value (`ABUSE-03`). The counter itself is still in memory.
- Anything billed per token is metered in **tokens**, not requests. Current state: both providers
  report input/output token counts, which are recorded against a per-admin (50,000/day) and global
  (500,000/day) ceiling before the next call, alongside the request budget (`lib/aiQuota.ts`,
  covered by `tests/unit/aiQuota.test.ts`). `maxTokens` caps output, and provider fetches time out
  after 20 s. The counters are **in memory** and are not reconciled against the invoice — `AI-09` /
  `ABUSE-04` remain partial.

### 7. Accessibility gate
- Public UI must meet **WCAG 2.2 AA**. `npm run a11y:scan` runs axe-core against the production
  build and is a blocking CI job; serious or critical violations fail it.
- The scanner does not replace the keyboard and screen-reader walk, which remains a human task
  (`A11Y-10`). Placeholder text is not a label; every control needs a programmatic name.

### 8. This project's non-negotiables
These come from `.claude/skills/mcc-church-platform/SKILL.md` and override convenience:

- **Never invent data.** A failed database read is reported as “failed”, never replaced with demo
  content.
- Every query and write is scoped to the MOSAIC organization/workspace (`withMosaicTenant`).
- Members self-register; staff never create member accounts or credentials on their behalf.
- The AI assistant **never claims to send, publish, book or pay**. Its output is a draft for a
  human; `reviewRequired` must remain true on admin-generated text.
- No secret may reach the client. The Zoom host key, if configured, must never appear in a page,
  bundle or public API response.
- Mobile-first. Kiosk screens show masked names and phone tails only; full details require an
  authenticated admin. The public attendance POST now returns a masked name only (`F-34`, fixed in
  code; author-run checks only).
- The two copies of `.claude/skills/mcc-church-platform/SKILL.md` must remain byte-identical.

---

## Known accepted risks

**None have been accepted.** An accepted risk requires a named human accepter and a review date.

Proposed acceptances (if any) are recorded in `COMPLIANCE-REGISTER.md` under “Accepted risks
(proposed — awaiting owner)” and are **not** in force until the owner signs them.

## Before you merge

See [`docs/SECURITY-CHECKLIST.md`](docs/SECURITY-CHECKLIST.md). Every item has a named proof or a
CI check. An item ticked without running its check is worse than an unticked one.
