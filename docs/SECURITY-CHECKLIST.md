# Security checklist

Three gates. Every item is machine-checkable or has a named proof. **An item ticked without running
its check is worse than an unticked one** — it converts an unknown into a false claim.

> The checkboxes below are the gate to run on each change. They are intentionally **unticked in this
> file**; the verified state is recorded separately in “Verified state” at the bottom, with dates
> and evidence in `COMPLIANCE-REGISTER.md`.

---

## Before merge — in the PR

- [ ] **[CI]** No secret in the diff (`gitleaks`), and none in a client bundle or `*_PUBLIC_*` var
- [ ] Every new route makes an explicit **authentication** decision
- [ ] Every new route makes an explicit **authorization** decision, including **object ownership**
- [ ] Every new input validated server-side against a schema; unknown fields rejected
- [ ] No string-built SQL; no raw HTML from user data
- [ ] **[CI]** `npm audit --audit-level=high` clean; lockfile committed
- [ ] Any **new dependency** reviewed by a human (downloads, maintenance, install scripts, name)
- [ ] **[CI]** SAST clean on changed files (`semgrep --config auto`)
- [ ] Tests cover the **negative** case: wrong user, no token, expired session, oversized body
- [ ] Nothing sensitive added to a log line or a URL query string
- [ ] New user-facing UI is keyboard-operable and labelled

## Before deploy — against the built artefact

- [ ] Secrets present in the platform store, **absent** from the image and the bundle
- [ ] HTTPS enforced, HSTS set, no mixed content
- [ ] Security headers present: CSP (no `unsafe-inline`), `nosniff`, `Referrer-Policy`,
      `Permissions-Policy`, `frame-ancestors`
- [ ] Rate limits active and **shared across instances** on auth, write, upload and paid-API routes
- [ ] Paid providers are called only **after** auth and quota checks
- [ ] Logs redact credentials, tokens, card numbers and full PII
- [ ] Migrations **dry-run and read**; rollback path exists
- [ ] Backup taken, and a **restore has been tested** (date: ________)
- [ ] Alerting live: auth-failure spike, new admin, mass export, spend velocity, 5xx surge
- [ ] The deployed build reports its commit, and that commit is an ancestor of the branch tip

## Before launch — once, and at every material change

- [ ] Threat model written, P0s closed, accepted risks signed
- [ ] **IDOR sweep** run across every endpoint taking an id
- [ ] Privacy policy, terms, refund and cookie policies live, linked, and **matching reality**
- [ ] Consent banner **blocks non-essential tags before consent**; reject is as easy as accept
- [ ] `Sec-GPC: 1` honoured
- [ ] A deletion request fulfilled end-to-end **and rehearsed**, including sub-processors
- [ ] Business identity, contact address, and (if user content) a **registered DMCA agent** with
      its three-year renewal diarised
- [ ] Every commercial email: unsubscribe, physical address, working suppression
- [ ] If subscriptions: cancellation completable **in the account UI alone**
- [ ] WCAG 2.2 AA — automated scan clean, **plus** the keyboard and screen-reader walk
- [ ] `SECURITY.md` and a monitored `security@` address
- [ ] Incident response plan with current names and the breach-notification deadlines that apply

---

## Verified state — working tree after pass 6 (2026-10-19, based on `eeed4ae`)

This is **not** a set of ticks. It is what was run and observed. Evidence lives in
`COMPLIANCE-REGISTER.md`; failures are open findings, not checklist exceptions.

**Read the “State” column carefully.** *Verified* means a command, browser run or test was run
against this tree. *Fixed in code* means the change exists but has **not** been re-checked by a
fresh assessor — the skill forbids a fix verifying itself. Code changes are uncommitted.

> **Independent verification did run — and it found defects.** The five assessors blocked earlier by
> HTTP 402 were replaced by one fresh read-only assessor (pass 5). It found two P1 bypasses (a
> signed-URL oracle through generic media writes; vacuous media permission for unlinked assets) and
> three partial fixes (purge failing on the deployed schema after destructive steps, a
> department-report ownership check that could never match, upload parsing). Those were fixed in
> rounds 5a–5d. A **final fresh read-only assessor (pass 6)** confirmed the last two fixes live —
> every department-report alias is recognised, malformed/non-multipart bodies return 400 and a
> 9 MB chunked body returns 413 — with **82/82 tests in 10 files** and **0 axe violations on 10
> pages**. That is a check of the named fixes and gates, not a whole-register quiet pass; no pass
> has yet been quiet, so the register stays **NOT CLEARED**.

| Gate item | State | Evidence / note |
| --- | --- | --- |
| No secret in git history | **Pass** | `tokens.txt` is gitignored and was never committed; `git log -p --all` regex scan found no key prefixes. A gitleaks CI job now exists but has not run (no remote). |
| No secret in the working tree | **Fail** | `tokens.txt` (Supabase PAT, Vercel token, Resend key, Postgres URL), `.env.local` (service-role, session secret, Anthropic key) and `docs/migration/…/.env.migration` (PAT, service-role, Vercel token, DB password) are plaintext locally. Owner rotation required (`F-04` / N-09). |
| No secret in client bundle | **Verified** | Built bundle grepped for key prefixes; none found. No `NEXT_PUBLIC_*` secret. |
| Every route has authn decision | **Verified** | Route table reviewed; public routes are the intentional public POSTs and `/api/health/supabase`. Unauthenticated calls to `/api/media`, `/api/records`, `/api/admin-ai` and every `/api/admin/*` route tested on the production build returned **401**. |
| Every route has authz decision | **Fixed in code, fresh-assessor checked** | Media listing and file serving are filtered by the linked module's permission, an unlinked asset requires `manage_public_content`, and only the upload route may create an asset; `/api/admin/[collection]` separates view permission (GET) from manage permission (writes); `/api/admin/member-health/recalculate` uses `manage_members`; dashboard counts are redacted by role; AI drafting is gated on `view_ai_insights`; department-report update/delete is ownership-checked with the secretariat override (`F-01`, `F-02`, `F-05`, `F-06`, `F-34`, `F-44`–`F-48`, `F-53`, `F-54`). The final assessor verified the media alias and malformed-body paths; the other fixes have not been individually re-driven. |
| Input validated against schema | **Partial** | `readJsonBody` now streams and cancels at the byte cap; all JSON is capped, malformed JSON returns 400, public strings carry maximum lengths. Media rejects an oversized `Content-Length` before parsing, reads a chunked body through an 8.25 MB ceiling (413) and turns a malformed multipart body into 400. Admin write schemas still vary by collection (`F-21`). |
| No string-built SQL | **Verified** | Supabase query builder throughout; dynamic identifiers go through `collectionAccess` and `directRecordRow`. |
| No raw HTML from user data | **Verified** | No `dangerouslySetInnerHTML` with user or model content found. |
| `npm audit --audit-level=high` clean | **Partial** | `npm audit --omit=dev` reports **0** production advisories (Next 16.4.2, React 19.2.1). Seven **high dev-only** advisories remain in the `braces`/`micromatch`/`chokidar` chain; no upstream patched release. CI runs production audit as blocking and full audit at `critical`. |
| Lockfile committed | **Verified** | `package-lock.json` present and updated by `npm ci`-compatible install. |
| Dependency review / pinned ranges | **Partial** | All direct dependencies are pinned exactly (`save-exact=true` in `.npmrc`), with `overrides` for postcss and uuid; CI fails on a new high advisory. No human review process for an unexpected version bump. |
| SAST in CI | **Added, unrun** | `.github/workflows/security.yml` runs gitleaks, semgrep, audit, signature verification, SBOM, tests, build and an axe scan. It has never executed — the repo has no remote. |
| Negative tests | **Partial** | `npm test` → **82 tests in 10 files, all passing**, including token-budget ceilings, spreadsheet-formula neutralisation, upload magic-byte/EXIF/WebP handling, media path decoding, media linked-permission checks and every department-report alias. Still no route-level tests for IDOR, expired session or oversized body. |
| No PII / secrets in logs or URLs | **Partial** | Client errors are generic; `sanitizeSupabaseError` logs a redacted detail server-side only. Audit detail carries counts, ids and provider token totals, not row contents. Vercel access-log retention and contents remain uninspected. |
| New UI keyboard-operable and labelled | **Partial** | Labels, skip link, landmarks, visible focus, heading order and touch targets were verified; the screen-reader walk has not been done (`F-39`). |
| HTTPS enforced | **Verified** | On 2026-10-20 the deployed `http://www.mosaiclive.org` returned **308** to `https://www.mosaiclive.org/`, and the HTTPS response carried `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`. Certificate served without error (`SEC-09`, `F-43`). |
| HSTS / security headers | **Verified locally (author-run)** | Against the production build: HSTS, `nosniff`, `DENY`, `Referrer-Policy`, `Permissions-Policy`, COOP and CORP present. Every page tested carries a per-request nonce (11–13 nonced scripts); a headless-Chromium run of seven pages recorded **zero console errors, zero CSP violations and hydrated interactivity**. HSTS is suppressed on Vercel previews so a preview cannot poison the domain's HSTS cache. Deployed verification pending. |
| Shared rate limits | **Fail** | Still an in-process `Map` that resets per instance; the address key now takes the last proxy hop rather than the first `X-Forwarded-For`, and the kiosk limiter is keyed per token+IP (`F-03`). |
| Paid providers after auth/quota | **Partial** | Admin AI routes check auth first, then a per-admin/global **token** budget and a request budget, before the provider call; both providers now report `usage`, which is recorded and written to the audit entry. Provider calls have a 20-second timeout. Counters are still in memory and are not reconciled against the invoice (`AI-09`, `F-14`). |
| Logs redact secrets/PII | **Partial** | Client-facing errors are generic; redacted detail is logged server-side. No log aggregation or retention review. |
| Migrations dry-run / rollback | **Partial** | Three migrations written with rollback footers and a dry-run procedure (`supabase/migrations/README.md`): audit events, `token_version`, RPC execute revocation. None has been applied to any database. |
| Backup + tested restore | **Unknown** | Supabase plan/backup configuration not available from the repo; no restore test recorded (`F-16`). |
| Alerting live | **Fail** | No alerting. Append-only `audit_events` code exists, but the migration is unapplied and nothing reads the table (`F-09`). |
| Build reports its commit | **Fail** | No commit stamp in the build output. CI provenance is defined but unrun. |
| Threat model written / P0s closed | **Partial** | `docs/THREAT-MODEL.md` updated. `F-34` is fixed in code pending independent re-verification; `F-04` (credential rotation) is owner-only and open. |
| IDOR sweep | **Partial** | Over-broad admin responses, media cross-module access, the media signed-URL oracle, view-permission writes, upload ownership/visibility and the full attendee echo are fixed in code (`F-01`, `F-34`, `F-44`–`F-47`, `F-53`, `F-54`). The final fresh assessor re-checked the department-report alias path; no assessor has driven every id-taking endpoint. |
| Privacy policy / terms live | **Fail** | Neither exists; legal drafting is owner/counsel work (`F-07`, N-01…N-06). An accessibility statement is published at `/accessibility`. |
| Consent mechanics | **Verified (local production build)** | `components/CookieConsent.tsx` shows a banner until a choice is stored; Decline and Accept are the same size and in the same row. The choice lives only in `localStorage["mosaic-consent"]` as `{tracking, decidedAt}` — no database row, no cookie, no server call — and changes are published as a `mosaic:consent-change` event, with the `storage` event covering other tabs. `consentAllowsTracking()` is **false for no record, a malformed record and a denial**; it is true only for an explicit grant. `components/ConsentScripts.tsx` is the single place third-party code may be appended, and it appends nothing unless that check passes. `THIRD_PARTY_SCRIPTS` in `lib/consentScripts.ts` is **currently empty**: the site loads no analytics, no tracking pixel and no third-party script, and the CSP (`script-src 'nonce-…' 'strict-dynamic'`) would block an unregistered one anyway. Withdrawal is one click on "Cookie settings" in the footer of every public page. Playwright against the production build: banner visible on first visit, **zero third-party requests before and after consent**, no external `<script src>`, choice survives reload as denied, banner returns after Cookie settings, accept hides it. `tests/unit/consent.test.ts` covers parsing, the fail-closed default and single-append. |
| Deletion rehearsed end-to-end | **Partial** | `purgeMember()` clears the deployed attendance snapshot columns (`*_snapshot`, `person_id`, with a legacy fallback), the raw metadata phone, converted first-timer ids, follow-ups, communication logs, health snapshots, growth-group attendance, `media_assets` and `mosaic_file_attachments`, and removes both storage objects. A missing media-linkage column is logged rather than thrown, so a half-purged member is not left behind. It has **never** been run against live data; the live `media_assets` schema cannot link a row to a member, so linked media is not erased; and `visitors`, custom-form responses and AI chat logs still have no deletion path (`F-08`, `F-51`). |
| Business identity / DMCA | **Fail / N/A** | Footer names Changchun and CreaQ Technologies, no registered legal entity or postal contact. No public user-generated content, so DMCA is N/A. |
| Commercial email compliance | **N/A for marketing; transactional sending exists** | `lib/email/` sends one confirmation/welcome to the person who submitted the membership, first-timer or contact form, and one notice to `TEAM_NOTIFICATION_EMAIL`. It is transactional: no list, no campaign path, no tracking pixel, no open or click tracking, and the footer says why the message was sent. Resend has no unsubscribe requirement for this class. While `MAIL_TEST_REDIRECT` is set (currently `lovederick2000@gmail.com`), every message goes to that inbox instead of the real recipient; church approval is pending and the real `info@mosaiclive.org` mailbox does not yet exist. |
| WCAG 2.2 AA | **Partial** | Automated: axe-core (WCAG 2.2 AA tags) reports **0 violations on 10 public pages**; the scan is now an npm script and a blocking CI job. Reflow at 320 px/400 % and 375 px shows no horizontal overflow, and no interactive target is below 24×24 px. Heading order is H1→H2 with no skips on every public page. The keyboard/screen-reader walk remains an owner task (`F-39`). |
| `SECURITY.md` + monitored address | **Partial** | `SECURITY.md` is written; no monitored mailbox (N-06). |
| Incident response plan | **Written** | `docs/INCIDENT-RESPONSE.md` defines roles, severity, first 30 minutes, containment playbooks for this stack, evidence preservation and a post-incident review. Notification deadlines remain undetermined (N-04) and are flagged, not invented. |

## Accepted risks

| Date | Risk | Decision and exposure | Review |
|---|---|---|---|
| 2026-11-26 | Both `super_admin` accounts share one twelve-character numeric password on a public login. It clears the twelve-character minimum but is trivially guessable. | Accepted explicitly by the owner after the exposure was described: member, giving and pastoral data sit behind this login; neither account has MFA; the live database has no `token_version`, so a password change does not revoke existing sessions. | Give each administrator a distinct value of 12 or more before any staff account is created. Revisit at the next security review. |

No password value is recorded in this document or anywhere in this repository.

Verification commands: `securitycomplience` skill → `references/verification.md`.
