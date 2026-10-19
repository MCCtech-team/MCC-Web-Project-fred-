# Threat model — mosaic-live

Date: **2026-10-19** · Owner: Frederick (repo owner) · Commit: `eeed4ae`
Next review: **2027-04-19**, or on any new integration, role, upload surface, payment path or AI
capability.

Assurance target: **ASVS L2**, with L3 handling for member, prayer-request and health data.

---

## Scope

**In:** the Next.js application, every route handler under `app/api`, the admin UI, the public site,
the kiosk check-in flow, the Supabase schema and storage bucket it reads and writes, the AI draft
features, and the deployment path through Vercel.

**Out, explicitly:** Supabase, Vercel, Anthropic and Google platform internals (their controls are
relied upon but not assessed here); physical security of the church premises; the honesty of a
person who legitimately holds an admin credential; and denial-of-service testing against
production. These are out because this review can only change code in this repository.

## 1. Entry points

Derived from the route table and confirmed against the running production build on port 3210.

| # | Entry point | Method | Reachable by | Auth required | Validated by |
| --- | --- | --- | --- | --- | --- |
| E1 | `/api/auth/login` | POST | anonymous | no | Zod email/password; rate-limited |
| E2 | `/api/auth/logout` | POST | admin | cookie | none needed |
| E3 | `/api/contact` | POST | anonymous | no | Zod; rate-limited |
| E4 | `/api/chat` | POST | anonymous | no | Zod; deterministic answer, no provider |
| E5 | `/api/public/membership` | POST | anonymous | no | Zod; rate-limited; duplicate check |
| E6 | `/api/public/first-timer` | POST | anonymous | no | Zod; rate-limited |
| E7 | `/api/public/attendance` | POST | anonymous | kiosk token | Zod; token; signed handle |
| E8 | `/api/public/attendance/search` | GET | anonymous | kiosk token | ≥2 chars; masked results |
| E9 | `/api/public/attendance/lookup` | GET | anonymous | signed handle | AES-GCM handle with AAD |
| E10 | `/api/public/forms/[qrToken]` | POST | anonymous | active form token | Zod against admin-defined schema |
| E11 | `/api/records` | GET/POST | admin | cookie + permission | Zod; `collectionAccess` allow-list |
| E12 | `/api/admin/[collection]` | GET/POST/PATCH/DELETE | admin | cookie + collection permission | collection allow-list; body schema varies |
| E13 | `/api/admin/members` | GET/POST/DELETE | admin | cookie + permission | query/body validation |
| E14 | `/api/admin/members/[id]` | GET/PATCH | admin | cookie + permission | id from path; permission |
| E15 | `/api/admin/members/[id]/{trash,restore,purge,decide}` | POST/DELETE | admin | cookie + permission | id from path; permission |
| E16 | `/api/admin/members/export.xlsx` | GET | admin | cookie + permission | none — export |
| E17 | `/api/admin/attendance` | GET/POST | admin | cookie + permission | body validation |
| E18 | `/api/admin/attendance/export.csv` | GET | admin | cookie + permission | none — export |
| E19 | `/api/admin/member-health/recalculate` | POST | admin | cookie + permission | none |
| E20 | `/api/admin/consolidated-reports/generate` | POST | admin | cookie + permission | body validation |
| E21 | `/api/admin/ai/{structure-report,generate-insights,generate-minutes}` | POST | admin | cookie + permission | body validation |
| E22 | `/api/admin-ai` | POST | admin | cookie + permission | body validation |
| E23 | `/api/admin-users` | GET/POST/PATCH | admin | cookie (+ permission on POST/PATCH) | Zod on writes |
| E24 | `/api/admin/password` | POST | admin | cookie + current password | Zod |
| E25 | `/api/media` | GET/POST | admin | cookie + per-module permission | Multipart-only, capped stream (413), 8 MB cap, byte-signature detection, metadata stripped, public/private bucket split, `manage_public_content` to publish, ownership check for department-report attachments |
| E26 | `/api/health/supabase` | GET | anonymous | no | none — availability signal |
| E27 | Public pages (`/`, `/events`, `/giving`, `/membership/create`, `/first-timer`, `/forms/*`, `/checkin`, …) | GET | anonymous | no | Next.js rendering; React escaping |
| E28 | Admin pages (`/admin`, `/admin/login`, `/admin/change-password`) | GET | admin | cookie (server redirect) | server-side `currentAdmin()` |
| E29 | Kiosk browser at `/attendance/check-in` and `/checkin` | GET/POST | anonymous device | kiosk token | token; masked results |
| E30 | Supabase PostgREST / Storage, reached with the service-role key | internal | service | service-role key | RLS bypassed |
| E31 | AI provider HTTP calls (Anthropic, Gemini) | outbound | service | API key | fixed hosts, server-side only |
| E32 | Vercel deploy path (`vercel --prod`) and environment variables | deployment | owner/CI | Vercel token | none in repo |

## 2. Assets

| # | Asset | Tier | Why an attacker wants it | Worst case if lost |
| --- | --- | --- | --- | --- |
| A1 | Member PII: names, phones, emails, addresses, emergency contacts | S | Highly usable for phishing, stalking, identity theft | Harm to a congregation, regulatory action, loss of trust |
| A2 | Religious-affiliation data: membership, baptism, service unit, prayer requests | S | Special-category data; persecution risk for some members | Serious harm; highest legal penalty tier |
| A3 | Health inferences (`member_health_snapshots`) | S | Reveals absence patterns and pastoral concern | Discrimination, embarrassment, legal exposure |
| A4 | Admin credentials and sessions | S | Full access to A1–A3 and every write path | Complete compromise |
| A5 | Supabase service-role key | S | Read/write every row, bypass RLS, use storage | Complete database compromise |
| A6 | Kiosk check-in token | I | Enumerate members by name fragment; forged check-ins | Member enumeration, attendance pollution |
| A7 | AI provider API credit | I | Theft of paid quota | Unexpected bill; service outage |
| A8 | Payment QR URLs | P | Redirect giving to an attacker's QR | Financial loss to congregants |
| A9 | Media bucket contents | S/I | Photos of congregants; possibly private documents | Privacy harm; public disclosure |
| A10 | Audit/attendance integrity | S | Cover tracks; falsify records | Inability to investigate an incident |
| A11 | Reputation of the church and CreaQ Technologies | I | Defacement, false teaching published as the church's | Community harm |

## 3. Actors and trust boundaries

| Actor | Starts with | Boundary they cross | What stops them going further |
| --- | --- | --- | --- |
| Anonymous visitor | Nothing | Public pages and public POST endpoints (E3–E10, E27) | Zod validation, rate limits, kiosk token, masked results |
| Anonymous attacker | Nothing | Same, plus login (E1) | Password check, per-IP rate limit keyed on `x-real-ip` or the last proxy hop so rotating `X-Forwarded-For` does not reset the window; the counter is still per-instance and in memory |
| Kiosk holder | A photo of the check-in poster | E7–E9, E29 | Kiosk token and 15-minute signed handles; masked names/phone tails |
| Authenticated admin | One valid credential | Every admin route (E11–E25) | Role permission per collection; **not** object-level scoping inside a collection |
| Another admin with a narrower role | Own credential | Routes outside its permission set | `hasPermission` / `canViewCollection` / `canManageCollection`, separate view and manage keys, role-ceiling and self-escalation checks on admin-user writes, media filtered by the linked module's permission, no generic `mediaAssets` writes, and department-report ownership (`F-02`, `F-44`, `F-45`, `F-53`, `F-54`, `F-46`) — fixed in code; pass 6 re-checked the alias and upload-body paths |
| Service account (the app) | Supabase service-role key | E30 | Nothing at the database layer — RLS is bypassed by design |
| AI provider | Prompt content | E31 | No tools, no write-back; model output rendered as text |
| Insider with database access | Supabase/Vercel account | Everything | Provider IAM, not assessed here |
| Supply-chain attacker | A publish token or malicious package version | Build and runtime | Lockfile, human review, audit (currently no CI gate) |

> The authenticated attacker is modelled first: the highest-yield failures here are an admin with
> one collection permission receiving the whole database (`F-01`) and a `technical_admin` promoting
> itself (`F-02`).

## 4. Threats

STRIDE per entry point, plus cost (**$**) and model injection (**🤖**). L/I: 1–3.
Decision: Mitigate · Accept · Transfer · Eliminate.

| # | Entry | Type | Scenario — concrete, one sentence | L | I | Decision | Control | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T1 | E12 | I | An authenticated admin with one collection permission calls a write route and receives the entire `db` object, including members, prayer requests and health snapshots, in the response. | 3 | 3 | Mitigate | `AUTH-10`, `DATA-09` | Frederick | **fixed in code (`F-01`)**, re-verification pending |
| T2 | E23 | E | A `technical_admin` PATCHes its own `admin_users.role` to `super_admin`, gaining member, finance and attendance data. | 2 | 3 | Mitigate | `AUTH-13`, `AUTH-10` | Frederick | **fixed in code (`F-02`)** — `canAssignRole` / `canModifyAdmin` refuse a role at or above the caller's; re-verification pending |
| T3 | E1 | S | An attacker rotates `X-Forwarded-For` per request and brute-forces an admin password past the per-IP limiter. | 3 | 3 | Mitigate | `ABUSE-03`, `AUTH-04` | Frederick | **partially mitigated (`F-03`)** — the key now ignores the first proxy hop and per-account lockout is independent of it; the counter is still per-instance and in memory |
| T4 | E25, E30 | I | An admin uploads a file labelled `image/png` whose bytes are HTML/SVG; the public bucket serves it with an active content type. | 2 | 2 | Mitigate | `SEC-12`, `SEC-13`, `SEC-14` | Frederick | **fixed in code (`F-05`)** — byte signatures reject SVG/HTML; re-verification pending |
| T5 | E25 | I | A file marked `visibility: private` is uploaded to a public bucket, so anyone with the URL can read it. | 3 | 2 | Mitigate | `SEC-13`, `DATA-02` | Frederick | **fixed in code (`F-05`)** — private bucket plus authenticated signed URL; re-verification pending |
| T6 | E5 | I | The membership form's duplicate check tells an anonymous visitor whether a name/phone already exists in the member database. | 3 | 2 | Mitigate | `ABUSE-10`, `PRIV-13` | Frederick | open (`F-10`) |
| T7 | E8, E9, E29 | I | Someone extracts the kiosk token from the public `/checkin` HTML, searches a two-character prefix for a signed handle, then POSTs that handle to `/api/public/attendance`; the response contains the member's full name, phone, email and member UUID. | 3 | 3 | Mitigate | `AUTH-10`, `DATA-01`, `ABUSE-10` | Frederick | **fixed in code (`F-34`)** — response is a masked name only; re-verification pending |
| T8 | E16, E18 | T | A member name beginning `=HYPERLINK(...)` or `+cmd` is exported to Excel and executes when staff open the file. | 2 | 2 | Mitigate | `SEC-06` | Frederick | **fixed in code and unit-tested (`F-12`)** — CSV/XLSX cells are neutralised, covered by `tests/unit/csv.test.ts` |
| T9 | E31 | 🤖 | A malicious string in a department report or knowledge-base entry steers the admin AI draft; there are no tools, so the impact is misleading text the admin may publish. | 2 | 2 | Mitigate | `AI-02`, `AI-08` | Frederick | open (`F-14`) — drafts stay human-reviewed; provider calls now time out after 20 s |
| T10 | E31 | I | `churchContext(db)` and `generate-insights` send member, prayer, attendance and health data to a third-party model provider without redaction or a verified DPA; the context also includes `db.settings`, so the kiosk check-in token is sent too. | 3 | 3 | Mitigate | `AI-06`, `PRIV-01` | Frederick | **partially mitigated (`F-14`)** — `churchContext()` redacts settings, so the kiosk token is no longer sent; member/report text still leaves the system and the DPA remains unverified (N-08) |
| T11 | E4 | S | The public chat is flooded to exhaust CPU or fill `ai_chat_logs`; the endpoint is rate-limited but in memory. | 3 | 1 | Mitigate | `ABUSE-01`, `ABUSE-02` | Frederick | open (`F-03`) |
| T12 | E27, E28 | T | Stored content renders as HTML through `dangerouslySetInnerHTML`; React escapes by default, so this is a regression risk, not a current finding. | 1 | 3 | Mitigate | `SEC-06` | Frederick | watch |
| T13 | E11–E25 | R | There is no audit log, so an admin who reads or exports member data cannot be identified afterwards. | 3 | 2 | Mitigate | `OPS-01`, `DATA-09` | Frederick | **partially mitigated (`F-09`, `F-49`)** — append-only audit code covers auth, writes, exports, media, AI (with token totals), purge, member-detail reads and attendance changes; collection list reads are not logged, inserts fail open, the migration is unapplied and nothing alerts on the table |
| T14 | E30 | I | The Supabase service-role key is copied into a client bundle or a public route and used to read every table. | 2 | 3 | Mitigate | `SEC-01`, `SEC-18` | Frederick | watch |
| T15 | E32 | S | A leaked Vercel or Supabase token in `tokens.txt`, `.env.local` or the migration record allows an attacker to deploy code or read the database; the migration folder also holds member PII and bcrypt hashes. | 3 | 3 | Mitigate | `SEC-01`, `SEC-02`, `SUPPLY-06` | **Owner-only** | open (`F-04`, `F-42`) |
| T16 | build | S | A dependency version bump introduces a malicious install script or a vulnerable package; there is no CI audit and no protected branch. | 2 | 3 | Mitigate | `SUPPLY-01..06`, `SUPPLY-09` | Frederick | **partially mitigated (`F-11`)** — versions pinned, production audit clean, CI workflow added; no protected branch or deploy stamp |
| T17 | E15 | I | `purgeMember()` deletes the member row and health snapshots but leaves attendance name/phone snapshots, follow-ups and logs, so “deleted” data remains searchable. A later rewrite selected columns that do not exist on the live schema, throwing after the destructive steps; it never anonymised attendance converted from a first-timer; and it cleared `metadata.phone` only after nulling `person_id`. | 3 | 2 | Mitigate | `DATA-12`, `PRIV-12` | Frederick | **fixed in code (`F-08`, `F-51`)** — attendance snapshots, metadata phone, every converted first-timer id, follow-ups, communication logs, health snapshots, growth-group attendance, media rows and file attachments are cleared, and both storage objects removed; a missing media-linkage column no longer aborts the purge. Never run against live data; the deployed `media_assets` schema cannot link a row to a member, and `visitors`, custom-form responses and AI chat logs still have no deletion path |
| T18 | E30 | T | Backups are never restore-tested; a bad migration or deletion cannot be recovered. | 2 | 3 | Mitigate | `DATA-13`, `OPS-08` | Owner-only | unknown (`F-16`) |
| T19 | E27 | I | A public form is scraped or spammed from rotating IPs because there is no bot defence. | 3 | 1 | Mitigate | `ABUSE-08` | Frederick | open (`F-15`) — rate limits and the form honeypot exist, but there is no proof-of-work or attestation |
| T20 | E29 | T | Attendance is forged for someone else using a harvested or replayed handle; the handle is AAD-scoped and 15-minute, which limits but does not eliminate it. | 1 | 2 | Mitigate | `AUTH-11`, `DATA-05` | Frederick | watch |
| T21 | E1, E3, E6 | D | An anonymous caller posts a 1 MB name (accepted and persisted) or malformed JSON (unhandled 500); there is no field-length, body-size or JSON-depth cap, and provider fetches have no timeout. | 3 | 1 | Mitigate | `SEC-04`, `SEC-17` | Frederick | **partially mitigated (`F-41`)** — JSON bodies stream and cancel at the byte cap, malformed JSON returns 400, public strings carry maximum lengths, media rejects an oversized `Content-Length` before parsing, and provider fetches time out after 20 s. Admin write schemas still vary (`F-21`) |
| T22 | E25 | I | An admin with `view_public_content` lists or downloads a media asset attached to a member, minute or department report, reading data their role cannot otherwise see. | 2 | 2 | Mitigate | `AUTH-10`, `DATA-09` | Frederick | **fixed in code (`F-44`)** — listing is filtered to the linked module the role may view, file delivery checks the same permission and 404s otherwise, and an **unlinked** asset now requires `manage_public_content` instead of being treated as public. An upload may be attached only to a module the caller may write (`F-54`); the department-report alias path was re-checked by a fresh assessor |
| T23 | E12 | E | A role with a `view_*` permission calls POST/PATCH/DELETE on `/api/admin/[collection]` because one permission key authorised every verb. | 2 | 3 | Mitigate | `AUTH-10` | Frederick | **fixed in code (`F-45`)** — GET requires `view_*`, writes require `manage_*`, and department-report deletion requires `manage_secretariat_reports`. The dedicated member-health recalculate route had the same defect and now requires `manage_members`; re-verification pending except for the paths a fresh assessor saw |
| T24 | E28 | I | The admin dashboard's totals leak counts of collections the role cannot open (members, giving, health). | 2 | 1 | Mitigate | `AUTH-10`, `DATA-09` | Frederick | **fixed in code (`F-47`)** — a total is treated as data and counts are redacted by role; re-verification pending |
| T25 | E12, E25 | I/E | A module writer inserts a `mediaAssets` row through the generic collection route with `file_url` pointing at any path in the private bucket; `/api/media/file` then treats the row as authorisation and mints a signed URL for that object — a signed-URL oracle, and a way to make a private file appear attached to a module the caller controls. | 3 | 3 | Mitigate | `AUTH-10`, `SEC-13` | Frederick | **fixed in code (`F-53`)** — both generic write routes refuse `mediaAssets` create/update; only the upload route may create an asset, and the file route refuses a path that is not a stored non-public asset |
| T26 | E25 | E | An uploader requests `visibility=public` (durable public URL) or a `linkedRecordId` they do not own; an unlinked upload is accepted as a public-library asset; or, after the module split, a module owner cannot attach a file at all. | 2 | 3 | Mitigate | `AUTH-10`, `SEC-13` | Frederick | **fixed in code (`F-54`)** — publishing requires `manage_public_content`, unlinked assets require it too, module owners use `canUploadMediaLinkedTo`, and a department-report attachment is ownership-checked |
| T27 | E25 | D | An authenticated caller sends a chunked multipart body with no `Content-Length`; `request.formData()` buffers it without limit. A non-multipart or boundary-less body throws outside any handler and becomes an unhandled 500. | 2 | 1 | Mitigate | `SEC-17`, `SEC-16` | Frederick | **fixed in code and driven live (`F-55`)** — the body is read through an 8.25 MB capped stream (413), a non-multipart type is 400, and a malformed body is 400 |
| T28 | E12 | E | A department leader changes or deletes another leader's report: the ownership check reads the wrong field shape (`submittedBy` from a snake_case row), compares UUIDs case-sensitively, or skips the upload path because the client sends `departmentReports` while the check matched only `department-reports`. | 2 | 3 | Mitigate | `AUTH-10` | Frederick | **fixed in code (`F-46`)** — the check reads `submitted_by` directly with a workspace filter, denies a missing row, lowercases ids, and normalises every alias; a fresh assessor confirmed the alias table with no bypass |

## 5. Accepted risks

**None accepted.** An accepted risk is a decision with a name and a review date; none has been
signed. Proposed acceptances, if any, are in `COMPLIANCE-REGISTER.md` and are not in force.

## 6. Changes since last review

| Date | Change | New entry points | New threats |
| --- | --- | --- | --- |
| 2026-10-19 | Initial threat model from the full route table and the `securitycomplience` assessment. | E1–E32 catalogued | T1–T21 |
| 2026-10-19 | Passes 2–3 (uncommitted working tree): per-request CSP nonce, media authorization by linked module, view/manage split, role-redacted dashboard counts, admin AI token budgets with provider timeouts, expanded purge, CSV neutralisation tests, panel-size and `Content-Length` caps, axe accessibility gate, incident-response plan. | none | T22–T24 added; T2, T3, T8, T10, T13, T17, T21 reassessed |
| 2026-10-19 | Pass 5 (independent read-only assessor) found the defects above and passes 5a–5d fixed them: signed-URL oracle closed, upload ownership/visibility tightened, capped multipart reading, purge hardened against the live schema, department-report ownership made effective, department-report upload alias normalised. | none | T25–T28 added; T17, T22, T23 reassessed |

> Statuses marked *fixed in code* were written by the agent that made the change. Where a status
> says a fresh assessor checked it, that refers to pass 6 — a read-only assessor that did not write
> the code. Pass 6 verified the department-report alias table (no bypass) and the upload body
> handling live (non-multipart → 400, boundary-less → 400, 9 MB chunked → 413), plus 82/82 tests and
> an axe scan of 10 pages with 0 violations. It did **not** re-drive every other fix, and no pass
> has yet been a quiet whole-register pass. Everything else marked *fixed in code* remains
> **claimed, not confirmed**.

**Redo this model when** a trust boundary changes: a new integration, a new role, file uploads open
to non-admins, payments, a public API, or an AI feature that can take an action rather than draft
text.
