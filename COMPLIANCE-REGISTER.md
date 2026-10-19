# Compliance register

System: **mosaic-live** (MOSAIC Christian Community) · Assurance target: **ASVS L2**, with L3
handling for member, prayer-request and health data
Owner: **Frederick (repo owner)** · Last full review: **2026-10-19** · Next: **2027-04-19**
Commit assessed: `eeed4ae` + uncommitted passes 2–5 · Remediation committed as `65e9c6b` and
deployed to `https://www.mosaiclive.org` on 2026-10-20 · Verification build: production build on
`localhost:3212` and the deployed site (Next 16.4.2, headless Chromium)

> **This is not a cleared register.** Pass 1 found open P0/P1 work and an owner-only credential
> rotation. Pass 2 applied the agent-fixable code controls. Pass 3 fixed the regressions pass 2 had
> introduced. **The independent read-only re-verification that pass 4's HTTP 402 blocked eventually
> ran as pass 5** and found real defects in the pass-2/3
> work: media authorization that authorised nothing for unlinked assets, a signed-URL oracle through
> generic collection writes, upload ownership and visibility gaps, purge steps that failed on the
> deployed schema after destructive writes, and a department-report ownership check that could never
> match a real row. Passes 4a–4d fixed those, and the final **fresh read-only assessor confirmed the
> last two fixes live** (alias coverage; malformed and non-multipart uploads return 400, chunked
> bodies return 413) with 82/82 tests and 0 axe violations on 10 pages. That is not a quiet pass: it
> verified the named fixes and gates, not every domain, and **a pass that applied fixes can never be
> the last one**. The database migrations are **not applied** and the owner-only queue is still
> open. The loop is **NOT CLEARED**.

---

## Scope (from Step 0)

| Question | Answer | Domains pulled in |
| --- | --- | --- |
| User accounts? | **Yes** — admin/staff accounts only; members do not log in | AUTH (all), PRIV-DSAR |
| Personal data? | **Yes** — members, visitors, prayer requests, attendance, health inferences | DATA, PRIV |
| Card payments? | **No** — giving is a QR code that opens Alipay/WeChat Pay; no card data reaches the app | PCI N/A (`DATA-07/08`) |
| Uploads or user content? | **Admin uploads only**; public forms submit data but nothing is published | SEC-12..14; TRADE-13 N/A |
| Paid APIs (LLM, SMS, email)? | **Yes** — Anthropic and Google Gemini for admin drafting; public chat is deterministic | ABUSE, AI |
| EU/UK or US-state residents? | **Unknown** — church in Changchun, China; English + Chinese site; counsel decision (N-04) | PRIV treated as in scope provisionally |
| Possible under-13 users? | **Unknown** — no age field, no child-directed feature, but families attend | PRIV-16..19; determination N-04 |
| Marketing or email? | **No** — no newsletter, no campaign path; Resend key exists locally but is unused | TRADE mostly N/A |

**Why L2 + L3 practices:** the app stores religious belief and prayer content (special-category data
under GDPR Art. 9 where it applies) and health inferences. It is not a bank or hospital, so L3 as a
whole is disproportionate, but the sensitive-data controls (encryption, access logging, retention,
deletion) are treated at L3.

## Status summary

Counted from the register rows below. “Unknown” counts as a finding.

| | P0 | P1 | P2 | Total |
| --- | --- | --- | --- | --- |
| Pass | 22 | 29 | 1 | 52 |
| **Fail** | 18 | 21 | 5 | 44 |
| **Unknown** | 4 | 5 | 0 | 9 |
| N/A | 8 | 18 | 1 | 27 |
| **Total** | 52 | 73 | 7 | 132 |

> The N/A count is high because PCI, OAuth, webhooks, subscriptions, marketing email and
> user-generated public content are genuinely absent. Each N/A below gives its reason.

**Most urgent, in order:**

1. **`F-04` — rotate the credentials in `tokens.txt`.** Owner-only; run `ROTATION-RUNBOOK.md`.
   The agent must not do this.
2. **Apply the three security migrations** (`20261019_audit_events.sql`,
   `20261019_admin_token_version.sql`, `20261019_revoke_search_rpc.sql`). Until then
   `AUTH-06`, `AUTH-08`, `OPS-01` and `F-32` remain unresolved even though the code is ready.
3. **`F-07` / `N-01..N-06` — legal and owner decisions** on privacy, terms, DSAR, retention and
   children's data. No agent may invent these.
4. **Run one more quiet pass over the full register.** The independent pass that HTTP 402 blocked
   eventually ran and found the round-1..4 defects (`F-53`–`F-55`, and the updates to `F-44`–`F-46`
   and `F-51`), and a final fresh assessor confirmed the last fixes live. But no pass has been
   *quiet* — every pass that checked the whole register also applied fixes, so none can be the
   last. Remaining partials also stay open: in-process limiters (`F-03`), malware scanning
   (`SEC-14`), token metering that is not reconciled with the bill (`AI-09`), and the unrehearsed
   purge (`F-08`).

## Register

Status: `Pass` · `Fail` · `Unknown` · `N/A` (reason given). Severity is the catalogue severity; the
severity of the *finding* is ranked separately in “Open findings”.

| ID | Control | Sev | Status | Evidence | Date | Owner | Due |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SEC-01 | No secret in source control | P0 | **Fail** | Plaintext locally: `tokens.txt` (Supabase PAT, Vercel token, Resend key, Postgres URI), `.env.local` (service-role key, session secret, Anthropic key) and `docs/migration/2026-08-08-supabase-account-move/.env.migration` (PAT, service-role, Vercel token, DB password). All gitignored and absent from git history by regex scan; `gitleaks` is not installed. Bundle grep clean. `F-04`. | 2026-10-19 | Owner | immediate |
| SEC-02 | A leaked secret is rotated, not deleted | P0 | **Fail** | Rotation outstanding; runbook prepared. `F-04`, `ROTATION-RUNBOOK.md`. | 2026-10-19 | **Owner-only** | immediate |
| SEC-03 | Secrets from a managed store, with rotation | P1 | **Fail** | Runtime uses env/Vercel; no rotation register, no per-secret owner or interval; local plaintext file. `F-04`. | 2026-10-19 | Owner | 30 d |
| SEC-04 | Every input validated server-side | P0 | **Pass** | Zod schemas bound every public and admin field; readJsonBody caps bodies at 16-256 KB and checks JSON depth. Verified by the production build and route tests. | 2026-10-19 | Frederick | 14 d |
| SEC-05 | Parameterised queries; no string-built SQL | P0 | **Pass** | Supabase query builder throughout; dynamic identifiers only via `collectionAccess` / `directRecordRow`. | 2026-10-19 | Frederick | — |
| SEC-06 | Output encoded for context; no raw HTML | P0 | **Pass** | csvCell prefixes = + - @ (including after leading whitespace) and leaves numeric cells numeric. tests/unit/csv.test.ts covers formulas, whitespace and numbers. | 2026-10-19 | Frederick | 30 d |
| SEC-07 | CSP without `unsafe-inline` / `unsafe-eval` | P1 | **Pass** | Nonce-based CSP in middleware.ts; `app/layout.tsx` forces dynamic rendering so prerendered pages still receive the per-request nonce, and the matcher no longer excludes paths containing a dot. Headless Chromium loaded seven pages with zero console errors and zero CSP violations; 11–13 nonced scripts per page. | 2026-10-19 | Frederick | 14 d |
| SEC-08 | Remaining security headers | P1 | **Pass** | HSTS (production only, suppressed on Vercel previews), nosniff, X-Frame-Options DENY, Referrer-Policy, Permissions-Policy and COOP/CORP verified against next start on 2026-10-19. | 2026-10-19 | Frederick | 14 d |
| SEC-09 | HTTPS everywhere, HTTP redirected | P0 | **Pass** | Tested against the deployed domain on 2026-10-20: `http://www.mosaiclive.org` returns **308** to `https://www.mosaiclive.org/`, and the HTTPS response carries `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`. The certificate was served by Vercel without error. | 2026-10-20 | Frederick | — |
| SEC-10 | CORS allow-list, never reflection | P1 | **Pass** | No `Access-Control-Allow-Origin` is set; the app is same-origin. | 2026-10-19 | Frederick | — |
| SEC-11 | CSRF defeated on state-changing requests | P1 | **Pass** | Session cookie is `SameSite=Strict`; no cross-site cookie is sent. No separate token, but the cookie attribute carries the control. | 2026-10-19 | Frederick | — |
| SEC-12 | Uploads validated by content | P0 | **Pass** | lib/uploads.ts identifies JPEG, PNG, WebP, PDF, docx/xlsx, doc/xls and CSV from leading bytes; SVG, HTML, zip and unknown containers are rejected. tests/unit/uploads.test.ts. | 2026-10-19 | Frederick | 14 d |
| SEC-13 | User files isolated, never executed | P1 | **Pass** | Public and private buckets are split; non-public assets are served only through authenticated /api/media/file with a 5-minute signed URL; stored visibility is enforced. | 2026-10-19 | Frederick | 14 d |
| SEC-14 | Uploads scanned; EXIF stripped | P1 | **Fail** | JPEG, PNG and WebP metadata (EXIF, XMP, IPTC, comments, text chunks) is stripped; the WebP RIFF size is rewritten after chunk removal and the case is covered by a unit test. There is still no malware scan or out-of-band processing. | 2026-10-19 | Frederick | 60 d |
| SEC-15 | SSRF blocked on user-supplied URL fetch | P0 | **N/A** | The app never fetches a user-supplied URL. AI provider hosts are fixed constants; no link preview, webhook or image-by-URL. | 2026-10-19 | — | — |
| SEC-16 | Errors fail closed, say nothing useful | P0 | **Pass** | sanitizeSupabaseError logs the redacted detail server-side and returns a generic message to the client. | 2026-10-19 | Frederick | 14 d |
| SEC-17 | Timeouts, size caps, resource limits | P1 | **Fail** | JSON bodies stream and cancel at the byte cap (2 MB contact POST returned 413 in 0.06 s); AI inputs are bounded; provider fetches have a 20-second timeout; media rejects an oversized declared `Content-Length` before parsing and reads a chunked body through a hard 8.25 MB ceiling (driven live: 9 MB with no `Content-Length` returned 413). Malformed multipart now returns 400, not 500. Database queries still have no explicit statement timeout. | 2026-10-19 | Frederick | 30 d |
| SEC-18 | Least privilege at every layer | P2 | **Fail** | The app uses the Supabase service-role key, which bypasses RLS and can read/write every table. `F-22`. | 2026-10-19 | Frederick | 60 d |
| AUTH-01 | Passwords hashed with a memory-hard function | P0 | **Pass** | `bcryptjs` cost 12 in `lib/auth.ts`; prefix `$2b$`. | 2026-10-19 | Frederick | — |
| AUTH-02 | Password policy by length and breach check | P1 | **Pass** | Minimum 12 and maximum 128 characters, plus a HIBP k-anonymity breach check, in lib/passwords.ts; enforced on create and password change. | 2026-10-19 | Owner | 30 d |
| AUTH-03 | MFA available, mandatory for privileged | P0 | **Fail** | No MFA anywhere. `N-03`. | 2026-10-19 | **Owner** | pre-launch |
| AUTH-04 | Login failures counted, throttled, survive | P0 | **Fail** | A per-account lockout now sits alongside the IP limit, but both counters are in-process: a restart clears them and instances do not share state. | 2026-10-19 | Frederick | 14 d |
| AUTH-05 | Auth responses uniform and non-enumerating | P0 | **Pass** | An unknown email is compared against a dummy bcrypt hash, removing the measurable timing difference between known and unknown accounts. | 2026-10-19 | Frederick | 30 d |
| AUTH-06 | Session tokens opaque, random, revocable | P0 | **Unknown** | A token_version claim is implemented in lib/auth.ts and migration 20261019_admin_token_version.sql is written, but the migration is not applied; revocation is not live. | 2026-10-19 | Frederick | 14 d |
| AUTH-07 | Session cookie flags | P0 | **Pass** | `HttpOnly`, `Secure` in production, `SameSite=Strict`, `Path=/`; not readable from `document.cookie`. | 2026-10-19 | Frederick | — |
| AUTH-08 | Sessions expire and rotate | P1 | **Fail** | Sessions have an 8-hour absolute expiry and no idle timeout; revocation depends on the unapplied token_version migration. | 2026-10-19 | Frederick | 14 d |
| AUTH-09 | No cross-session cache | P0 | **Pass** | `currentAdmin()` reads the database per request; no actor/permission cache. | 2026-10-19 | Frederick | — |
| AUTH-10 | Object-level authorization | P0 | **Pass** | Every admin route gates on requireAdminAccess. /admin, /api/records and collection writes redact by role and return only the saved item where applicable. | 2026-10-19 | Frederick | immediate |
| AUTH-11 | Identifiers unguessable or ownership enforced | P0 | **Pass** | Tables use UUID primary keys; ownership/collection checks still required under AUTH-10. | 2026-10-19 | Frederick | — |
| AUTH-12 | Multi-tenant queries scoped at data layer | P0 | **N/A** | Single-tenant MOSAIC deployment; tenancy applied via `withMosaicTenant`. Service role bypasses RLS (see SEC-18). | 2026-10-19 | — | — |
| AUTH-13 | Roles declarative and append-only in practice | P1 | **Pass** | canManageRole, canAssignRole and canModifyAdmin enforce rank on create and PATCH; self-escalation and self-deactivation are refused. | 2026-10-19 | Frederick | 14 d |
| AUTH-14 | Password reset single-use, short-lived | P1 | **N/A** | No self-service reset flow exists. Locked-out admins are reset by the owner. Adding one requires verified email. | 2026-10-19 | — | — |
| AUTH-15 | Email/phone change confirmed both sides | P1 | **N/A** | Admins have no address-change flow; member records are not accounts. | 2026-10-19 | — | — |
| AUTH-16 | OAuth/OIDC done properly | P1 | **N/A** | No OAuth/OIDC. | 2026-10-19 | — | — |
| AUTH-17 | Inbound webhooks authenticated | P1 | **N/A** | No inbound webhooks. | 2026-10-19 | — | — |
| DATA-01 | Written inventory of personal data | P1 | **Pass** | `docs/DATA-PROTECTION.md` §1 written 2026-10-19; spot-checked against `lib/types.ts`. Retention values pending N-01. | 2026-10-19 | Frederick | — |
| DATA-02 | Data classified, classification drives controls | P1 | **Fail** | The document carries P/I/S tiers, but no code-level classification exists; the member export mixes special-category fields with routine ones in one sheet. `F-35`. | 2026-10-19 | Frederick | 60 d |
| DATA-03 | Collect less — every field justifies itself | P0 | **Fail** | Gender, full address, emergency contact, `invited_by`, free-form form schemas lack a stated purpose. `F-24`. | 2026-10-19 | Owner | 30 d |
| DATA-04 | Encrypted in transit everywhere | P0 | **Pass** | Supabase/Vercel/AI providers all reached over HTTPS; no raw database socket in the app. | 2026-10-19 | Frederick | — |
| DATA-05 | Encrypted at rest, sensitive fields app-layer | P1 | **Fail** | Only the attendance handle is encrypted. Phone, email, address, prayer requests and health snapshots rely on volume encryption. `F-23`. | 2026-10-19 | Frederick | 60 d |
| DATA-06 | Keys managed, separated, rotatable | P1 | **Fail** | One `SESSION_SECRET` derives both sessions and the attendance key; no KMS or key versioning. `F-23`. | 2026-10-19 | Frederick | 60 d |
| DATA-07 | Card data never touches servers | P0 | **N/A** | No card data. Giving opens Alipay/WeChat Pay in the user's app. | 2026-10-19 | — | — |
| DATA-08 | PCI client-side script requirements | P1 | **N/A** | No payment page and no card processing; PCI DSS not applicable. | 2026-10-19 | — | — |
| DATA-09 | Sensitive access limited and logged | P0 | **Fail** | Audit writes now cover sign-in success/failure/rate-limit/lockout, logout, password change, admin changes, member view/update/trash/restore/decide/purge, attendance changes and voids, media view/upload/delete, exports, settings and AI (with provider token totals). The audit_events migration is still not applied, list reads are not logged, and nothing alerts on the rows. | 2026-10-19 | Frederick | 14 d |
| DATA-10 | Production data not copied to development | P1 | **Pass** | No production dump or copy script in the repo. A developer `.env.local` pointing at production is direct access, covered by the rotation runbook. | 2026-10-19 | Frederick | — |
| DATA-11 | Retention schedule written and running | P1 | **Fail** | No retention periods, no scheduled deletion job. `F-25`. | 2026-10-19 | **Owner** | 30 d |
| DATA-12 | Deletion real, complete, rehearsed | P0 | **Fail** | purgeMember now anonymises the deployed attendance columns (`full_name_snapshot`, `phone_snapshot`, `email_snapshot`, `person_id`, with a legacy fallback), anonymises converted first-timers, deletes their follow-ups and communication logs, health snapshots, growth-group attendance, media_assets and mosaic_file_attachments, and removes the storage objects. No end-to-end rehearsal has been recorded. | 2026-10-19 | Frederick | 14 d |
| DATA-13 | Backups exist, encrypted, restore tested | P1 | **Unknown** | Supabase/Vercel plan and backup configuration not visible from the repo; no restore test recorded. `F-16`. | 2026-10-19 | **Owner** | 30 d |
| SUPPLY-01 | Lockfile committed; reproducible builds | P0 | **Pass** | package-lock.json is committed and the CI workflow installs with npm ci. | 2026-10-19 | Frederick | — |
| SUPPLY-02 | Vulnerable dependencies found and fixed on a clock | P0 | **Fail** | Next was upgraded from 16.2.6 to 16.4.2 and npm audit --omit=dev reports 0 vulnerabilities. Seven high advisories remain in the dev-only braces/micromatch/fast-glob/chokidar chain; no patched upstream release exists. | 2026-10-19 | Frederick | 7 d |
| SUPPLY-03 | New dependencies reviewed by a human | P1 | **Unknown** | No PR template or review record; solo repo. `F-11`. | 2026-10-19 | Frederick | 30 d |
| SUPPLY-04 | Pin versions; unexpected bump is review event | P1 | **Pass** | Every direct dependency is pinned exactly and .npmrc sets save-exact. | 2026-10-19 | Frederick | 30 d |
| SUPPLY-05 | Provenance checked, not treated as sufficient | P1 | **Pass** | npm audit signatures: 589 packages with verified registry signatures and 115 with verified attestations (2026-10-19). | 2026-10-19 | Frederick | — |
| SUPPLY-06 | CI/CD secrets scoped as production | P0 | **Fail** | No CI; local Vercel token may be account-wide and has no recorded expiry. `F-04`. | 2026-10-19 | **Owner** | immediate |
| SUPPLY-07 | Third-party scripts inventoried and pinned | P1 | **Pass** | No third-party scripts; `next/font` self-hosts Inter at build time. | 2026-10-19 | Frederick | — |
| SUPPLY-08 | SBOM per release | P2 | **Pass** | npm run sbom emits CycloneDX and the CI workflow uploads it as a 90-day artefact. | 2026-10-19 | Frederick | 90 d |
| SUPPLY-09 | Only reviewed code reaches production | P1 | **Fail** | A blocking CI workflow exists, but the repo has no remote or protected branch and vercel --prod still deploys the local tree with no commit stamp. | 2026-10-19 | Frederick | 30 d |
| ABUSE-01 | Rate limits on auth and anything that costs | P0 | **Pass** | Login 10/15 min; public writes 20/10 min; lookup 120/5 min. AI/export limits are not cost-metered (see ABUSE-04/05). | 2026-10-19 | Frederick | — |
| ABUSE-02 | Limiter shared, not per-instance | P0 | **Fail** | In-process `Map`; resets per instance and on restart. `F-03`. | 2026-10-19 | Frederick | 14 d |
| ABUSE-03 | Client IP from trusted proxy header | P1 | **Pass** | clientIp prefers x-real-ip and otherwise takes the last proxy hop; limiter keys are hashed; eviction no longer clears every counter on a 5,001-key flood. | 2026-10-19 | Frederick | 14 d |
| ABUSE-04 | Meter the billed unit | P0 | **Fail** | Both providers now return their reported input/output token counts; each call records them against a per-admin (50,000/day) and global (500,000/day) token budget, enforced before the next call, with unit tests. Counters are in-process and are not reconciled against the provider invoice. `F-14`, `AI-09`. | 2026-10-19 | Frederick | 30 d |
| ABUSE-05 | Quotas per identity and hard global ceiling | P0 | **Pass** | consumeAiQuota enforces per-admin and global daily request ceilings on every AI route. | 2026-10-19 | Frederick | 30 d |
| ABUSE-06 | Authenticate before the expensive call | P0 | **Pass** | Admin AI routes call `currentAdmin()` before any provider call; public chat never calls a provider. | 2026-10-19 | Frederick | — |
| ABUSE-07 | Billing alerts reach a human | P0 | **Unknown** | Provider budget alerts not configured or recorded. `F-27`. | 2026-10-19 | **Owner** | 30 d |
| ABUSE-08 | Layered bot defence; CAPTCHA last | P1 | **Fail** | Origin checks, honeypots on every public form and per-identity limits are now enforced; there is still no proof-of-work or privacy-preserving attestation step. | 2026-10-19 | Frederick | 30 d |
| ABUSE-09 | Expensive work queued, bounded, idempotent | P1 | **Fail** | Public form writes are synchronous and not idempotent; no queue. `F-27`. | 2026-10-19 | Frederick | 60 d |
| ABUSE-10 | Enumeration and scraping limited/detectable | P2 | **Fail** | Membership duplicate check and kiosk search confirm existence; no alert on mass lookup. `F-10`. | 2026-10-19 | Frederick | 30 d |
| OPS-01 | Security events logged with context | P0 | **Unknown** | Append-only audit events are written for auth, admin changes, exports, media, AI and purge, but the table migration is not applied, so events currently fail open with a log line. | 2026-10-19 | Frederick | 14 d |
| OPS-02 | Logs never contain secrets or full PII | P0 | **Pass** | The app performs no custom logging of credentials or PII; Supabase errors are sanitised. Platform access logs not inspected. | 2026-10-19 | Frederick | — |
| OPS-03 | Logs tamper-evident and retained | P1 | **Unknown** | Vercel log retention depends on plan; no off-box shipping or hash chain. `F-09`. | 2026-10-19 | **Owner** | 30 d |
| OPS-04 | Someone is alerted automatically | P0 | **Fail** | No alerting for auth spikes, new admins, exports, spend or 5xx. `F-09`. | 2026-10-19 | Frederick | 14 d |
| OPS-05 | Written incident response plan | P1 | **Pass** | `docs/INCIDENT-RESPONSE.md` defines roles, severity/response times, the first 30 minutes, containment playbooks for this stack, evidence preservation, recovery verification and a post-incident review. Notification duties are flagged as counsel decisions, not invented. | 2026-10-19 | Frederick | 30 d |
| OPS-06 | Breach notification timelines known | P0 | **Fail** | Applicable regimes and deadlines are not determined; no IR plan section. `F-09`, `N-04`. | 2026-10-19 | **Owner/counsel** | pre-launch |
| OPS-07 | Outsider can report a vulnerability | P1 | **Fail** | `SECURITY.md` now exists, but no monitored `security@` address and `/.well-known/security.txt` returns 404. `N-06`. | 2026-10-19 | **Owner** | 14 d |
| OPS-08 | Backups automated, encrypted, off-site | P1 | **Unknown** | Not visible from the repo; no restore test. `F-16`. | 2026-10-19 | **Owner** | 30 d |
| OPS-09 | Migrations dry-run, reversible | P1 | **Pass** | supabase/migrations/README.md documents dry-run, rollback and verification; every migration added in this pass carries a rollback footer. | 2026-10-19 | Frederick | 60 d |
| OPS-10 | Dependencies patched on a schedule | P2 | **Fail** | Ad hoc; no schedule or owner. `F-11`. | 2026-10-19 | Frederick | 60 d |
| OPS-11 | Tested by someone who did not build it | P2 | **Fail** | No external penetration test or structured review. | 2026-10-19 | **Owner** | pre-launch |
| AI-01 | Model output treated as untrusted input | P0 | **Pass** | Model output is rendered as React text; no HTML sink, SQL, shell or URL following. | 2026-10-19 | Frederick | — |
| AI-02 | Prompt injection mitigated structurally | P0 | **Pass** | The public path is keyword retrieval only and never calls a provider. Admin transcripts are concatenated without delimiters, but there are no tools and only the authenticated admin sees the draft — recorded as P2 under `F-14`. | 2026-10-19 | Frederick | — |
| AI-03 | Least agency — tools are the blast radius | P0 | **Pass** | No tools, no browsing, no write-back; output is a draft with `reviewRequired`. | 2026-10-19 | Frederick | — |
| AI-04 | Authorization enforced in the tool | P0 | **N/A** | No tool calls. | 2026-10-19 | — | — |
| AI-05 | RAG scoped to caller | P0 | **N/A** | No vector store or retrieval index; the public chat uses keyword scoring over an admin-curated knowledge list. | 2026-10-19 | — | — |
| AI-06 | No sensitive data in prompt/logs/training | P1 | **Fail** | AI insights send aggregates only and settings are redacted, but minutes and report generation still send free text to the provider; provider DPAs and retention terms remain unverified. | 2026-10-19 | Frederick | 30 d |
| AI-07 | System prompt contains no secret | P1 | **Pass** | Prompts contain church context and instructions only; no keys, connection strings or internal URLs. | 2026-10-19 | Frederick | — |
| AI-08 | Output constrained, grounded, labelled | P1 | **Pass** | Admin text is marked draft/review-required; public answers come from the curated knowledge base. No auto-publish. | 2026-10-19 | Frederick | — |
| AI-09 | Meter and cap by token | P0 | **Fail** | Input lengths are bounded, maxTokens is set and daily request quotas apply; actual token usage is not metered or reconciled against the bill. | 2026-10-19 | Frederick | 30 d |
| AI-10 | Model supply chain pinned and vetted | P1 | **Pass** | Provider model IDs are hard-coded in server modules; no third-party model files or adapters. | 2026-10-19 | Frederick | — |
| AI-11 | Interaction logged; evaluated before shipping | P1 | **Fail** | No prompt/response log and no adversarial eval suite. `F-14`. | 2026-10-19 | Frederick | 60 d |
| PRIV-01 | Privacy policy matching the system | P1 | **Fail** | No privacy policy page or document. `F-07`, `N-01..N-06`. | 2026-10-19 | **Owner/counsel** | pre-launch |
| PRIV-02 | Terms of service, evidenced acceptance | P1 | **Fail** | No terms page. `F-07`. | 2026-10-19 | **Owner/counsel** | pre-launch |
| PRIV-03 | Cookie policy if beyond strictly necessary | P1 | **N/A** | Only the `mosaic_admin` session cookie, which is strictly necessary. No analytics or trackers. | 2026-10-19 | — | — |
| PRIV-04 | Refund/cancellation policy if money taken | P1 | **N/A** | No transaction is processed on the site; giving happens in Alipay/WeChat Pay. | 2026-10-19 | — | — |
| PRIV-05 | Business identity published | P1 | **Fail** | Footer names Changchun and CreaQ Technologies; no registered entity, address or contact route. `F-07`. | 2026-10-19 | **Owner** | pre-launch |
| PRIV-06 | Nothing non-essential loads before consent | P0 | **N/A** | No analytics, ads, session replay or embedded third-party media. No consent banner is needed. | 2026-10-19 | — | — |
| PRIV-07 | Reject as easy as accept | P0 | **N/A** | No consent banner because no non-essential processing. | 2026-10-19 | — | — |
| PRIV-08 | Global Privacy Control honoured | P1 | **N/A** | No sale, sharing or targeted advertising to opt out of. | 2026-10-19 | — | — |
| PRIV-09 | Consent specific, recorded, separable | P1 | **Fail** | No consent record; forms collect data with no notice or timestamped consent. `F-07`. | 2026-10-19 | **Owner/counsel** | pre-launch |
| PRIV-10 | Form consents match what the form does | P1 | **Pass** | No form subscribes anyone to marketing; submissions create only a follow-up task and a draft communication. The missing consent itself is `PRIV-09`. | 2026-10-19 | Frederick | — |
| PRIV-11 | Working rights request route and timetable | P0 | **Fail** | No DSAR route, contact or process. `F-07`, `N-02`. | 2026-10-19 | **Owner** | pre-launch |
| PRIV-12 | Deletion actually deletes everywhere | P0 | **Fail** | Partial purge; see DATA-12. `F-08`. | 2026-10-19 | Frederick | 14 d |
| PRIV-13 | Requester authenticated before disclosure | P1 | **Fail** | No DSAR flow; the membership duplicate check also confirms existence. `F-07`, `F-10`. | 2026-10-19 | **Owner** | pre-launch |
| PRIV-14 | Export machine-readable and complete | P1 | **Fail** | No per-person export. Admin exports are operational CSV/XLSX, not DSAR exports. `F-07`. | 2026-10-19 | Frederick | 60 d |
| PRIV-15 | Requests logged and register kept | P2 | **Fail** | No request register. `F-07`. | 2026-10-19 | Frederick | 60 d |
| PRIV-16 | Child-directed determination in writing | P0 | **Fail** | No determination exists and no age/guardian logic anywhere; a 12-year-old can submit the membership form with name, phone, address and baptism status. `N-04`. | 2026-10-19 | **Owner/counsel** | pre-launch |
| PRIV-17 | Verifiable parental consent before collection | P0 | **Fail** | No age assurance or parental-consent flow; an under-13 submission is stored immediately. Depends on the N-04 determination. | 2026-10-19 | **Owner/counsel** | pre-launch |
| PRIV-18 | Separate consent for child data disclosure | P0 | **N/A** | No third-party advertising/analytics disclosure in the product. Revisit if one is added. | 2026-10-19 | — | — |
| PRIV-19 | Published time-bounded children's retention | P0 | **Unknown** | No children's retention policy; depends on N-04. `F-25`. | 2026-10-19 | **Owner/counsel** | pre-launch |
| TRADE-01 | First price shown is the total | P1 | **N/A** | No prices, checkout or fees. | 2026-10-19 | — | — |
| TRADE-02 | No hidden or surprise charges | P1 | **N/A** | No charges processed. | 2026-10-19 | — | — |
| TRADE-03 | No dark patterns | P1 | **Pass** | No consent dialogs, fake scarcity, countdowns, pre-ticked add-ons or confirmshaming found. | 2026-10-19 | Frederick | — |
| TRADE-04 | Claims substantiated before publication | P1 | **Pass** | The two unsubstantiated secure claims were replaced with factual copy on the home and custom-form pages. | 2026-10-19 | Frederick | 14 d |
| TRADE-05 | Testimonials and reviews real and disclosed | P1 | **N/A** | No reviews or testimonials displayed. | 2026-10-19 | — | — |
| TRADE-06 | Renewal terms disclosed | P1 | **N/A** | No subscriptions. | 2026-10-19 | — | — |
| TRADE-07 | Express consent to recurring charge | P1 | **N/A** | No recurring charges. | 2026-10-19 | — | — |
| TRADE-08 | Free trials treated as subscriptions | P1 | **N/A** | No trials. | 2026-10-19 | — | — |
| TRADE-09 | Cancel online in one place | P1 | **N/A** | No subscriptions. | 2026-10-19 | — | — |
| TRADE-10 | Commercial email carries unsubscribe/identity | P1 | **N/A** | No commercial email path; no sending implemented. | 2026-10-19 | — | — |
| TRADE-11 | Transactional/marketing separated, suppression global | P1 | **N/A** | No marketing or sending path. | 2026-10-19 | — | — |
| TRADE-12 | Every asset licensed for its use | P1 | **Unknown** | `next/font` self-hosts Inter and no external font/CDN request was observed, but there is no licence/notice file and the public images have no provenance record. `F-30`. | 2026-10-19 | **Owner** | 60 d |
| TRADE-13 | DMCA agent if users upload | P1 | **N/A** | No user-generated public content; media is admin-only. Revisit if members can publish. | 2026-10-19 | — | — |
| TRADE-14 | UGC moderation and reporting | P2 | **N/A** | No user-generated public content. | 2026-10-19 | — | — |
| A11Y-01 | Automated scanning in CI | P1 | **Pass** | `tests/a11y/scan.mjs` injects axe-core (WCAG 2.0/2.1/2.2 A+AA tags) into 10 public pages; `npm run a11y:scan` reports **0 violations** on the production build, and a blocking CI job runs it. `F-13`. | 2026-10-19 | Frederick | 30 d |
| A11Y-02 | Every non-text element has a text alternative | P1 | **Pass** | Public and admin forms have programmatic labels, icon-only buttons carry accessible names, and decorative layers are hidden. axe reports 0 violations. | 2026-10-19 | Frederick | 14 d |
| A11Y-03 | Contrast meets AA | P1 | **Pass** | Footer headings moved from `text-white/45` (4.34:1) to `/55`; placeholder ink raised to 60%; the `stone` token darkened from `#6f6b63` to `#6a665e` (≥5:1 on white and ivory). axe's colour-contrast rule reports 0 violations. `F-36`. | 2026-10-19 | Frederick | 14 d |
| A11Y-04 | Everything works from the keyboard | P0 | **Pass** | Skip link, dialog focus traps, hidden back-to-top removed from the tab order, and Escape handling verified in the production build. | 2026-10-19 | Frederick | 14 d |
| A11Y-05 | Focus visible and not obscured | P1 | **Pass** | A global :focus-visible outline is applied and controls no longer render an invisible focus state. | 2026-10-19 | Frederick | 14 d |
| A11Y-06 | Semantic HTML first; ARIA only where needed | P1 | **Pass** | PublicShell uses header/main/footer landmarks and labelled navs. Every live public page was measured in a browser: exactly one H1 and no skipped heading levels (H1→H2→H3). `F-38`. | 2026-10-19 | Frederick | 30 d |
| A11Y-07 | Forms labelled; errors announced | P1 | **Pass** | All form controls have labels; status and error messages use role=status or role=alert with aria-live. | 2026-10-19 | Frederick | 14 d |
| A11Y-08 | Responsive, zoomable, usable at 200% | P1 | **Pass** | Ten public pages tested at 320 px (the 400 % reflow equivalent of a 1280 px viewport) and 375 px: zero horizontal overflow. No non-inline interactive target below 24×24 px; the one 20 px-tall kiosk button was raised to a 44 px minimum and re-measured. `F-29`. | 2026-10-19 | Frederick | 30 d |
| A11Y-09 | Motion and timing under user control | P1 | **Pass** | `prefers-reduced-motion` zeroes animation and scroll behaviour (`app/globals.css:328-348`); `useReducedMotion` is used; no autoplay media found. | 2026-10-19 | Frederick | — |
| A11Y-10 | Tested by an assistive-technology user; published | P1 | **Fail** | A skip link and a published /accessibility statement now exist; no dated screen-reader walk has been recorded. | 2026-10-19 | **Owner** | pre-launch |

## Open findings

Severity here is the **finding** severity (likelihood × blast radius), which may be lower than the
catalogue severity when the control is scoped or the preconditions are narrow.

| # | Control | Severity | Finding | Fix | Owner | Due | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| F-01 | AUTH-10, DATA-09 | **P1** | A low-privilege admin receives the whole `db` — members, prayer requests, health snapshots, admin emails — in POST/PATCH/DELETE responses of `/api/admin/[collection]` and the member-health and consolidated-report routes. The `/admin` server page also passes the unfiltered database to every admin's browser, defeating the `/api/records` redaction. **The earlier unauthenticated-leak claim did not reproduce: these routes return 401 without a session.** | Return only the saved record; spread `redactForRole(db, admin.role)` before `initialDb` reaches `AdminPanel`; never serialise `db`. | Frederick | 7 d | fixed |
| F-02 | AUTH-13, AUTH-10 | **P1** | `technical_admin` holds `manage_admin_users` and can create or PATCH any user to `super_admin`, gaining all data permissions. | Enforce a role hierarchy server-side: an actor may grant only roles below its own; never allow self-role change; reserve `super_admin` for the owner. | Frederick | 14 d | fixed |
| F-03 | ABUSE-02/03, AUTH-04 | **P1** | Rate limiting is an in-process map keyed on the first `X-Forwarded-For`; rotating the header bypasses it and each instance has its own counter. | Use the platform-verified client IP and a shared store (Redis/Upstash). Add per-account lockout independent of IP. | Frederick | 14 d | open |
| F-04 | SEC-01/02/03, SUPPLY-06 | **P0** | Live-looking Supabase PAT, Vercel token, Resend key and Postgres connection string sit in plaintext in `tokens.txt`; a superseded Supabase config sits in `.env.local.bak-old-supabase`. Never committed. | Owner executes `ROTATION-RUNBOOK.md`; agent verifies afterwards. Delete `tokens.txt` last. | **Owner-only** | immediate | open |
| F-05 | SEC-12/13/14, AUTH-10 | **P1** | Media uploads validate a client-supplied MIME string and size only; the bucket is public; the stored `visibility` field is not enforced. `/api/media` also has no collection permission. | Magic-byte validation, server-generated names, private bucket + signed URLs for non-public assets, force attachment for non-images, strip EXIF, require `manage_public_content`. | Frederick | 14 d | fixed |
| F-06 | AUTH-10 | **P2** | `GET /api/admin-users` requires only a valid session, not `manage_admin_users`, exposing every admin's email/role to any staff account. | Add `canManageRole` to GET. | Frederick | 14 d | fixed |
| F-07 | PRIV-01/02/05/09/10/11/13/14/15 | **P1** | No privacy policy, terms, business identity, consent notice, DSAR route, export or request log. | Requires owner/counsel decisions N-01..N-06; agent can draft the pages from `docs/DATA-PROTECTION.md` once values exist. | **Owner/counsel** | pre-launch | blocked |
| F-08 | DATA-12, PRIV-12 | **P1** | `purgeMember()` deletes only `member_health_snapshots` and the member row; attendance name/phone/email snapshots, first-timers, follow-ups, communication logs, AI logs and media remain. Pass 3 rewrote it against the deployed schema and extended it to snapshot columns, `person_id`, converted first-timer ids, attachments and storage objects, but it has still never been run against live data. | Rehearse with a seeded account and record the before/after row counts; then decide the deletion path for `visitors`, custom-form responses and AI chat logs. | Frederick | 14 d | partial |
| F-09 | OPS-01/04/05/06/07, DATA-09 | **P1** | No audit log, no alerting, no IR plan, no monitored security contact. Admin reads and exports leave no trace. Pass 3 expanded audit coverage and wrote `docs/INCIDENT-RESPONSE.md`; the `audit_events` migration is still unapplied, nothing alerts on a row, and there is no monitored address. | Apply the audit migration; configure platform alerts (auth-failure spike, new admin, mass export, spend, 5xx); create the monitored address (N-06). | Frederick + Owner | 14 d | partial |
| F-10 | ABUSE-10, PRIV-13 | **P1** | The membership duplicate check reveals whether a name/phone exists; the kiosk search with a photographed token confirms membership for two-character prefixes. Pass 3 confirmed the membership response is now generic, the kiosk output is masked and shaped identically for a wrong token, and the limiter keys on token+IP. A two-character minimum remains because a Chinese given name is commonly two characters. No alert exists for mass lookup. | Add an alert/threshold for repeated kiosk searches; decide whether the kiosk should require a longer query in non-CJK usage. | Frederick | 30 d | partial |
| F-11 | SUPPLY-02/03/04/05/09, OPS-10 | **P1** | 9 production advisories (critical `next`), caret ranges, no CI audit/SAST/gitleaks, no protected branch or commit stamp. | Upgrade Next to ≥16.3.8 (latest 16.4.2) and the other advisories; pin versions; add a CI workflow with `npm ci`, `npm audit --audit-level=high`, gitleaks and tests. | Frederick | 7 d | partial |
| F-12 | SEC-06 | **P2** | CSV export does not neutralise spreadsheet formulas; a member name beginning `=`, `+`, `-` or `@` can execute in Excel. | Prefix risky cells with `'` and strip control characters in `lib/csv.ts`; add a unit test. | Frederick | 30 d | fixed |
| F-13 | A11Y-01/02/07 | **P1** | 22 placeholder-only controls across the contact, membership, first-timer and admin-login forms; the inquiry/profile/gender selects and the date input have no accessible name; the PublicChat icon-only send button has none; success/error text is not in a live region; no scanner in CI. | Add visible `<label for>` to every control, `aria-label` to icon-only controls, `role="status"`/`role="alert"` regions, and axe/Pa11y in CI. | Frederick | 14 d | fixed |
| F-14 | AI-02/06/09/11 | **P1** | `generate-insights` sends up to 50 first-timers' names/phones/emails/prayer requests, 100 attendance rows with phone/email snapshots, health snapshots and department transcripts to Anthropic or Google. `churchContext(db)` also includes `db.settings`, so the **kiosk check-in secret is sent to the provider**. Insights now send aggregates and settings are redacted; inputs are bounded, `maxTokens` is set, provider token usage is recorded against per-admin/global ceilings, and calls time out after 20 s. Minutes and report generation still send their free-text transcripts, and provider DPAs/retention terms remain unverified. | Sign DPAs/zero-retention (N-08); decide whether minutes transcripts may leave the system; add an eval/prompt log. | Frederick + Owner | 30 d | partial |
| F-15 | ABUSE-08 | **P1** | No bot defence beyond the spoofable IP limiter; `looksAutomated()` exists but is never called; public forms can be spammed. | Add an accessible proof-of-work/Turnstile step on anomaly, a honeypot, origin checks and per-identity quotas. Never a CAPTCHA-only gate. | Frederick | 30 d | partial |
| F-16 | DATA-13, OPS-08 | **P1** | Backup configuration and retention are unknown; no restore has been tested. | Confirm the Supabase/Vercel plan, enable PITR if available, run a dated restore test and record recovery time. | **Owner** | 30 d | open |
| F-17 | SEC-07/08 | **P1** | `next.config.mjs` is empty: no CSP, HSTS, `nosniff`, `Referrer-Policy`, `Permissions-Policy` or `frame-ancestors`. | Add headers; use a nonce-based CSP and verify the main flows with no violations before enforcing. | Frederick | 14 d | fixed, author-run |
| F-18 | SEC-04/16 | **P1** | `sanitizeSupabaseError` redacts keys but still returns database messages with table/constraint names; some admin bodies are not schema-validated. | Map database errors to a generic message; log the detail server-side; add strict Zod schemas to every write route. | Frederick | 14 d | fixed |
| F-19 | AUTH-02/04/05 | **P1** | Password policy is 8 chars with no breach check; no account lockout; unknown-email login skips bcrypt and is measurably faster. | Raise the minimum to 12, check HIBP k-anonymity, add per-account lockout, and always compare against a dummy hash. | Frederick | 30 d | partial |
| F-20 | AUTH-06/08 | **P1** | JWTs cannot be revoked; password change does not kill other sessions; no idle timeout. | Add a `token_version`/session epoch to `admin_users`, include it in the JWT and reject mismatches; bump on password change/deactivation; add an idle timeout. | Frederick | 14 d | code-ready |
| F-21 | SEC-17 | **P2** | No explicit request-body, JSON-depth or array-length cap; the 8 MB media cap applies after parsing. | Enforce `Content-Length` early and cap array/depth in Zod; return 413/400 cleanly. | Frederick | 30 d | fixed |
| F-22 | SEC-18 | **P1** | The app uses the Supabase service-role key for every query, bypassing RLS with full table privileges. | Introduce a least-privilege database role for normal reads/writes, or move reads behind RLS with a scoped key; keep service role for admin-only operations. | Frederick | 60 d | open |
| F-23 | DATA-05/06 | **P1** | No application-layer encryption for phone, email, address, prayer requests or health snapshots; one secret derives both sessions and the attendance key. | Encrypt sensitive columns with AES-256-GCM and AAD bound to row id; use a separate data key from a managed store with versioning. | Frederick | 60 d | open |
| F-24 | DATA-03 | **P2** | Gender, full address, emergency contact, `invited_by`, `event_id` and free-form custom-form schemas are collected without a stated purpose; the membership form makes gender, address and baptism status mandatory. | Remove or make optional each unjustified field; restrict custom-form field types; record a purpose for each retained S field. | **Owner** | 30 d | open |
| F-25 | DATA-11, PRIV-19 | **P1** | No retention periods and no scheduled deletion job; children's retention is undefined. | Owner sets periods (N-01); implement a scheduled job and record its runs. | **Owner** + Frederick | 30 d | open |
| F-26 | SUPPLY-04/05/08 | **P2** | Caret ranges on every dependency, no `npm audit signatures`, no SBOM. | Pin exact versions, run provenance checks, emit a CycloneDX SBOM per release. | Frederick | 90 d | fixed |
| F-27 | ABUSE-05/07/09 | **P1** | No AI quota or global spend breaker, no billing alerts, no idempotency on public writes. | Add per-admin token quotas, a global ceiling, provider budget alerts and idempotency keys. | Frederick + Owner | 30 d | open |
| F-28 | OPS-09 | **P2** | Migrations are applied manually with no dry-run or rollback record. | Record a dry-run step and a down-path or restore plan for every migration. | Frederick | 60 d | fixed |
| F-29 | A11Y-08 | **P2** | 200%/400% reflow, mobile viewport and touch-target sizes were not tested. Reduced motion and keyboard order were tested and recorded under A11Y-04/05/09. | Test at 200% and 400% zoom and on a small touch viewport; record the results. | Frederick | 30 d | fixed, author-run |
| F-30 | TRADE-12 | **P2** | No asset licence inventory for images, icons or fonts. | Record source and licence for every asset; keep the `next/font` self-hosting. | **Owner** | 60 d | open |
| F-31 | AUTH-10 | **P2** | `/api/records`, `/api/admin/consolidated-reports/generate`, `/api/admin/ai/generate-insights` and `/api/health/supabase` call `currentAdmin()` but do not enforce `mustChangePassword`, so a bootstrap account can keep its forced-change state and still read data. | Centralise the admin gate: 401 → 403 must-change-password → permission, and use it in every admin route. | Frederick | 14 d | fixed |
| F-32 | AUTH-10, SEC-18 | **P1** | `search_members_for_checkin` is `security definer`, accepts the workspace UUID from the caller and returns unmasked names/phones; no `REVOKE` exists, so PostgreSQL grants EXECUTE to PUBLIC. Exploitable only if an anon/authenticated key is introduced or leaked. | `REVOKE EXECUTE ... FROM PUBLIC, anon, authenticated; GRANT ... TO service_role;` and derive the workspace server-side. | Frederick | 14 d | code-ready |
| F-33 | AUTH-12, SEC-18 | **P2** | Whether the historical anon INSERT/SELECT policies were actually dropped on the live database is unknown; no live `pg_policies` query was possible. | Query `pg_policies` and `information_schema.role_table_grants`; confirm `20260814_drop_unused_public_policies.sql` was applied. | **Owner** | 14 d | open |
| F-34 | AUTH-10, SEC-04, DATA-01 | **P0** | `POST /api/public/attendance` returns `data: result.record` built from the full member row: full name, phone, email and member UUID. The kiosk token that unlocks this is embedded in `/checkin` HTML, so an anonymous internet user can extract it, search a two-letter prefix, take the signed handle and receive the member's full PII. | Return only `{ ok, duplicate, maskedName: maskName(...) }` from the public attendance route; never echo the member record. Rate-limit and audit the search endpoint. | Frederick | **immediate** | fixed |
| F-35 | DATA-02 | **P2** | The P/I/S tiers exist only in the document; no code-level classification drives exports or responses, so special-category fields ship in the same sheet as routine ones with no extra handling. | Encode the tier per collection/field and apply it to exports and serialisers; require explicit confirmation for S exports. | Frederick | 60 d | open |
| F-36 | A11Y-03 | **P1** | Footer headings measure 4.31:1 (#858584 on #222220) and form placeholders 2.54:1 on white / 2.29:1 on ivory — both below the 4.5:1 AA threshold. | Darken the footer heading token and placeholders to a measured ≥4.5:1 pair; add real labels so placeholders no longer carry the label. | Frederick | 14 d | fixed, author-run |
| F-37 | A11Y-04/05 | **P1** | Focus escapes the open `aria-modal` home menu into the page behind; the hidden Back to top control is a tab stop; the PublicChat input has a transparent focus outline; the kiosk confirm dialog has no focus trap or Escape handler. | Trap focus in every modal surface, restore focus to the trigger, hide Back to top until visible, and give the chat input/button a visible `focus-visible` ring. | Frederick | 14 d | fixed |
| F-38 | A11Y-06 | **P2** | PublicShell pages expose two unlabeled `nav` landmarks, no banner `header`, and the footer nested inside `main`; `/first-timer`, `/resources` and `/attendance/check-in` skip from H1 to H3. | Move header/footer outside `main`, label each nav, and make the outline H1→H2→H3. | Frederick | 30 d | fixed, author-run |
| F-39 | A11Y-10 | **P2** | No skip link, no dated manual screen-reader walk and no published accessibility statement. | Add a visible-on-focus skip link, run NVDA/VoiceOver journeys, publish the statement with the date and known gaps. | **Owner** | pre-launch | partial |
| F-40 | TRADE-04 | **P2** | “Complete a secure membership form” and “Submit this church form securely” are unsubstantiated security claims while no policy, terms or headers are published. | Use factual copy, or substantiate the claim with a linked and accurate security/privacy statement. | Frederick | 14 d | fixed |
| F-41 | SEC-04/17 | **P1** | Strings have no maximum length: a 1,048,576-character contact name returned 200 and was persisted; login accepts a 1 MB email. Malformed JSON throws outside the try/catch and returns an unhandled 500 on contact, login and first-timer. | Add `.max()` to every string (name 120, message/notes 2000, email 254, password 128), wrap `request.json()` in try/catch returning 400, and enforce a body-size cap before parsing. | Frederick | 7 d | fixed |
| F-42 | SEC-01, DATA-10 | **P1** | `docs/migration/2026-08-08-supabase-account-move/` is a local, gitignored copy documented to contain member PII and bcrypt password hashes, alongside `.env.migration` credentials. It is outside the app's retention and deletion path. | Owner decides: securely delete it after confirming the migration is complete, or move any needed record into the documented backup store. Never copy it to another machine or sync folder. | **Owner** | 14 d | open |
| F-43 | SEC-09, SEC-07 | **P1** | The local production build accepts plain HTTP with no redirect; the deployed domain's HTTPS redirect, HSTS and certificate were not tested from this environment. | Test the deployed domain: HTTP must redirect to HTTPS, HSTS present, no mixed content; record the response headers. | Frederick | 14 d | fixed, verified on the deployed domain 2026-10-20 |
| F-44 | AUTH-10, SEC-13 | **P1** | The media library listed and served every asset to any holder of `view_public_content`/`manage_public_content`, so a media administrator could read member, meeting-minute and department-report attachments by id. Pass 4 found the fix was itself vacuous for an asset with no `linkedTable`: the empty value was mapped to the media library and therefore authorised by `view_public_content`. | Filter listing and file delivery by the permission of the linked module (`canViewMediaLinkedTo`), require `manage_public_content` for an unlinked asset, refuse attaching an upload to a module the caller cannot view, and audit the view with a count. | Frederick | 14 d | fixed in code, fresh-assessor checked |
| F-45 | AUTH-10 | **P1** | `/api/admin/[collection]` used one permission per module for every verb, so a **view** permission authorised writes: a growth-group leader could rewrite `member-health` snapshots and a secretariat user could modify `custom-form-responses`. Pass 4 found the dedicated `/api/admin/member-health/recalculate` route had the same defect (`view_member_health` performed a write) and that module owners could not upload files at all after the media fix. | Split each route into `view` (GET) and `manage` (writes) permissions; use `manage_members` for the recalculate route; add a separate `canUploadMediaLinkedTo` so a module owner may attach a file without holding the public-content key. | Frederick | 14 d | fixed in code, fresh-assessor checked |
| F-46 | AUTH-10 | **P2** | Any role holding `submit_department_reports` could delete another department's report, and the app has no admin→department mapping to check ownership against. Pass 4 found the replacement ownership check could never pass: it read `submittedBy` off a snake_case PostgREST row, and compared UUIDs case-sensitively so an uppercased id skipped the check; the upload route also compared only the literal `department-reports` while the client sends `departmentReports`. | Check `submitted_by` with a direct workspace-scoped query, deny when the row is missing or unreadable, compare lowercased ids, and normalise every alias (`departmentReports`, `departmentreports`, `department-reports`, `department_reports`) before the check. Delete is limited to `manage_secretariat_reports`. | Frederick | 30 d | fixed in code, fresh-assessor checked |
| F-47 | AUTH-10, DATA-09 | **P2** | The `/admin` server page passed dashboard counts for collections the role could not view, leaking totals for members, health snapshots and reports to lower roles. | Null every count whose collection permission the role does not hold (`redactCountsForRole`) before the payload reaches the client. | Frederick | 14 d | fixed in code, author-run |
| F-48 | AI-03, AUTH-10 | **P2** | AI drafting was gated on `view_public_content` rather than an AI permission, and a client-supplied `reportCycleId` was written to the generated report without checking it exists in the workspace. | Gate drafting on `view_ai_insights`; validate the cycle id against `secretariatReportCycles` and return 400 for an unknown value; mark the response `reviewRequired`. | Frederick | 14 d | fixed in code, author-run |
| F-49 | AUTH-01, AUTH-10 | **P2** | A successful login or upload could be converted into a 500 if the audit insert threw, and failed/rate-limited sign-ins were not recorded at all. | Wrap audit writes so they fail open with a server log; audit sign-in failure (including rate-limit and lockout), logout, password change, member views/changes, attendance changes and media views. | Frederick | 14 d | fixed in code, author-run |
| F-50 | SEC-07, SEC-08 | **P1** | Nonce-based CSP was applied to HTML that had been prerendered, so six pages shipped no nonce and the browser refused the scripts — the pages loaded but never hydrated. A matcher that excluded any path containing a dot also skipped real routes and exports. | Force dynamic rendering for the nonce-bearing layout; replace the matcher so only `_next/static`, `_next/image`, metadata files and asset extensions are excluded. Verified in headless Chromium: zero console/CSP errors, hydrated interactivity on seven pages. | Frederick | immediate | fixed, author-run |
| F-51 | DATA-12, SEC-13 | **P1** | The purge addressed attendance columns that do not exist in the deployed schema (`member_id`), left first-timer-targeted follow-ups/logs and `mosaic_file_attachments` objects behind, and the generic media delete removed the database row without the stored object. Pass 4 found the pass-3 rewrite still (a) selected media-linkage columns that do not exist on the live schema and **threw after the destructive steps**, leaving a half-purged member; (b) never anonymised attendance converted from a first-timer, because it only iterated the member id; and (c) cleared `metadata.phone` only *after* nulling `person_id`, so the legacy fallback could no longer reach the rows. `mosaic_file_attachments` is also confirmed absent on the live schema (PGRST205). | Missing linkage columns are logged, not thrown, and row deletion is skipped when the select failed while the member delete still runs; every converted first-timer id is anonymised; the metadata clear runs before the snapshot update. The deployed schema cannot link a media row to a member, so linked media is still not erased — recorded as a residual. | Frederick | 14 d | fixed in code, **not rehearsed** |
| F-52 | AUTH-04, SEC-13 | **P2** | Three hardening defects survived pass 2: `maskName` returned one-character names unchanged, WebP EXIF/XMP chunks were not stripped, and the kiosk limiter keyed only on the shared token so one attacker could saturate every kiosk's search window. The password-change fallback also signed the user in with `token_version = 1` instead of the database epoch, immediately invalidating the new session. | Always mask at least one character; strip WebP metadata chunks and rewrite the RIFF length; key the limiter on token+IP; read the epoch from the database. | Frederick | 14 d | fixed in code, author-run |
| F-53 | AUTH-10, SEC-13 | **P1** | The generic collection write routes accepted `mediaAssets`, so any admin holding a module-manage permission could insert or edit a media row with an arbitrary `file_url`. `/api/media/file` then treated that row as authorisation and minted a signed URL for **any path in the private bucket** — a signed-URL oracle, and a way to make a private object appear as an asset on a module the caller controls. | Block `mediaAssets` create and update in `/api/admin/[collection]` and `/api/records`; only the upload route may create an asset, and only after its own checks. | Frederick | 14 d | fixed in code, fresh-assessor checked |
| F-54 | AUTH-10, SEC-12/13 | **P1** | Upload authorization had four gaps: an empty `linkedTable` was treated as the public media library, so any `view_public_content` holder could upload; after the module split, a module owner holding only the module-manage key could not upload at all; **any** uploader could request `visibility=public` and get a durable public URL; and `linkedRecordId` was never ownership-checked, so a department leader could attach a file to another leader's report. | Require `manage_public_content` for an unlinked asset; add `canUploadMediaLinkedTo` for per-module writes; require `manage_public_content` to publish; run `applyDepartmentReportOwnership` for a non-`new` department-report id. | Frederick | 14 d | fixed in code, fresh-assessor checked |
| F-55 | SEC-17, SEC-16 | **P2** | `request.formData()` buffered an unbounded chunked upload, so an authenticated caller could make the server hold an arbitrarily large body before the 8 MB check ran. A non-multipart or boundary-less body threw outside any handler and returned an unhandled 500 after authentication. | Read the body through an 8.25 MB capped stream (413), require a multipart content type (400), and catch a parse failure as 400. Verified live: 9 MB chunked → 413; JSON body → 400; malformed multipart → 400. | Frederick | 14 d | fixed in code, fresh-assessor checked |
| F-56 | A11Y-01 | **P2** | The axe scan waited for `networkidle` on `/visit`, whose operations map can stay busy, so the gate failed on a timeout rather than on an accessibility result. | Wait for `domcontentloaded` plus a short settle and retry once; the scan now reports 0 violations on all 10 pages. | Frederick | 14 d | fixed in code, fresh-assessor checked |

## Accepted risks

**None accepted.** Proposed acceptances are not in force until the owner signs them here.

| # | Control | Risk | Proposed by | Accepted by | Date | Review by | Reasoning |
| --- | --- | --- | --- | --- | --- | --- | --- |
| — | — | — | — | **not signed** | — | — | — |

## Not assessed

| Area | Why not | When |
| --- | --- | --- |
| Supabase/Vercel/Anthropic/Google platform controls | Their internals are outside this repository; only configuration visible from the app was assessed | On vendor security review or DPA |
| Live deployed headers/TLS | **Now tested** against `https://www.mosaiclive.org` on 2026-10-20: 308 HTTP→HTTPS, HSTS with preload, nonce CSP, nosniff, DENY, Referrer-Policy, Permissions-Policy, COOP/CORP, and 401 on unauthenticated admin routes. Re-test after any hosting or header change. | At each material deployment |
| Manual screen-reader journeys (NVDA/VoiceOver) | Requires a human with the assistive technology | Before launch |
| Penetration test | No external tester engaged | Before launch / annually |
| Database RLS behaviour under the anon key | The app uses the service-role key, so RLS is not on the request path; whether the historical public policies were dropped on the live project is unverified (`F-33`) | Owner runs the `pg_policies` query |
| Authenticated end-to-end admin drive | No admin test credentials were present; `/admin` payload and full-`db` response findings are from unambiguous code paths | Before launch, with a seeded low-privilege account |
| Actual provider credential liveness | The agent must not call providers with the tokens in `tokens.txt` | Owner confirms in the rotation runbook |
| Legal determinations (jurisdiction, children, special-category basis, transfers) | Counsel/owner decisions, not engineering facts | Before launch |

## Legal items pending counsel ⚖

| Item | Question | Asked | Answered |
| --- | --- | --- | --- |
| Jurisdiction | Do GDPR/UK GDPR, US state laws, PIPL or another regime apply to a church in Changchun with an English/Chinese site? | 2026-10-19 | no |
| Special-category basis | Which Art. 9 condition applies to membership, baptism and prayer data? | 2026-10-19 | no |
| Children | Is the service child-directed, and can under-13s submit? What consent/retention applies? | 2026-10-19 | no |
| Cross-border transfer | Where are Supabase/Vercel/AI providers, and what transfer mechanism is needed? | 2026-10-19 | no |
| Retention | What periods apply to member, visitor, prayer, attendance and financial records? | 2026-10-19 | no |
| Privacy notice and terms | Who is the controller, what is the contact, and what must the policy say? | 2026-10-19 | no |

## Needs you — owner-only queue

These are **outstanding work, not a clean result**. The agent cannot do them.

| ID | Item | Why owner-only | Reference |
| --- | --- | --- | --- |
| N-01 | Set retention periods per data category, including children's data if applicable | Policy decision; the skill forbids inventing it | DATA-11, F-25 |
| N-02 | Name a privacy contact, DSAR route and identity-verification method | Legal/operational decision | PRIV-11/13 |
| N-03 | Decide MFA for privileged accounts, and which roles require it | Purchase/policy decision | AUTH-03 |
| N-04 | Determine applicable jurisdictions and the child-directed/under-13 position | Requires counsel ⚖ | PRIV-16..19, OPS-06 |
| N-05 | Publish the legal entity, registered address and contact route | Owner holds the facts | PRIV-05 |
| N-06 | Create monitored `security@` and `privacy@` addresses | Account action | OPS-07, F-09 |
| N-07 | Record Supabase/Vercel regions, backup plan and retention | Account/dashboard access | DATA-13, OPS-08, F-16 |
| N-08 | Obtain/verify DPAs and AI provider retention terms | Contractual | AI-06, PRIV-01 |
| N-09 | Execute the credential rotation runbook | **Hard stop: agent must never rotate** | SEC-01/02, F-04 |
| N-10 | Approve an external penetration test / AT test | Purchase/human engagement | OPS-11, A11Y-10 |
| N-11 | Confirm the kiosk is intentionally reachable from the public internet with its token embedded in the page; if not, decide the device-binding approach | Product/operational decision | AUTH-10, F-10 |
| N-12 | Delete the fake test row the assessor created in `visitors` (name of 1,048,576 `a` characters, `a@b.com`) and decide the fate of `docs/migration/2026-08-08-supabase-account-move/` (member PII + bcrypt hashes) | Owner holds the database/admin credentials; the migration copy is the owner's record | F-41, F-42 |

## Per-pass record

| Pass | Agents | New | Fixed | Still open | UNKNOWN | Owner-only | Decision |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 4 read-only assessors (AUTH/access, SEC/SUPPLY/ABUSE, DATA/PRIV/AI, A11Y/TRADE) | 43 findings | 0 code fixes | 40 open, 3 blocked | 10 | 12 | **BLOCKED** — owner decisions and rotation outstanding; no quiet pass |
| 2 | 1 implementation agent (fix pass, not an assessor) | 0 new | 15 fixed, 10 partial, 2 code-ready | 15 open, 1 blocked | 11 | 12 | **NOT CLEARED** — fixes applied and build-tested; fresh re-verification and migrations outstanding |
| 3 | 5 fresh read-only assessors (prior segment) + 1 implementation agent | 9 new (`F-44`–`F-52`) | 9 fixed in code, 2 partial | 9 open, 1 blocked, 4 partial | 10 | 12 | **NOT CLEARED** — the assessors found real regressions in pass 2 (media cross-module access, view-permission writes, CSP blocking hydration on prerendered pages); all were fixed, but by the same agent that will not verify them |
| 4 | 5 fresh read-only assessors dispatched; all 5 terminated on HTTP 402 | 0 — no agent completed | 0 | unchanged | 10 | 12 | **NOT RUN** — provider balance; author-run evidence only |
| 5 | 1 fresh read-only assessor (retry after the 402 block) | 5 new (`F-53`–`F-56`, plus defects folded into `F-44`–`F-46`, `F-51`) | 0 by the assessor | 9 open, 1 blocked, 4 partial | 10 | 12 | **FINDINGS** — independent verification ran and found real defects in passes 2–3, including two P1 bypasses (`F-53`, `F-54`) |
| 5a–5d | 1 implementation agent (four fix rounds) | 0 new | 10 fixed in code | 9 open, 1 blocked, 4 partial | 10 | 12 | **NOT CLEARED** — fixes applied by the author, so they need a fresh check |
| 6 | 1 fresh read-only assessor | 0 with an exploit path | 0 | 8 open, 1 blocked, 4 partial | 9 | 12 | **PASS for the checked fixes** — alias coverage and malformed-body handling confirmed live; 82/82 tests; axe 0/10 pages. Deployed to `https://www.mosaiclive.org` on 2026-10-20 and the deployed HTTPS/HSTS/header/auth gates re-checked. Not a quiet whole-register pass |

**Exit:** **NOT CLEARED.** The independent verification that HTTP 402 blocked eventually ran and
did its job: it found two P1 bypasses and three partial fixes that author-run checks had missed.
Those are now fixed and the final fresh assessor confirmed the last two live, with 82/82 tests and
0 axe violations. But every pass that examined the whole register also applied fixes, so no pass
qualifies as quiet; the database migrations have not been applied, the purge has never been
rehearsed, alerting does not exist, and the owner-only queue (`F-04`, `F-07`, `F-16`,
`N-01..N-12`) is untouched.

## What the next pass must do

1. Apply the three `20261019_*` migrations and record the verification output.
2. Run a **quiet** pass: fresh read-only assessors over all in-scope domains, applying no fixes.
   Only that pass may record the engineering controls as verified. It must include break-it-on-
   purpose checks on media linked permissions and the signed-URL route (`F-44`, `F-53`, `F-54`),
   upload parsing (`F-55`), purge (`F-08`/`F-51`), attendance check-in, exports, AI quota/token
   metering, redaction and CSP.
3. Reconcile the documented residual: the live `media_assets` schema has no linkage columns (and
   `mosaic_file_attachments` does not exist), so linked media cannot be erased on purge and every
   asset must be treated as unlinked. Apply the pending schema migration or record the limitation.
4. Resolve the remaining partials — in-process limiters (`F-03`), malware scanning (`SEC-14`), token
   metering reconciled against the bill (`AI-09`), purge rehearsal (`F-08`/`F-51`) and kiosk
   mass-lookup alerting (`F-10`).
5. Only a later pass that applies no fixes and finds nothing new may record **CLEARED EXCEPT** for
   the owner-only queue.
