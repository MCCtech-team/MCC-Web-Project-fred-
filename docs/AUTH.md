# Authentication and authorization

Owner: Frederick (repo owner) · Last reviewed: **2026-10-19** · Commit: `eeed4ae`

> This describes the system **as built**, including the parts that are weaker than they should be.
> A wrong description here is worse than none.

---

## 1. Identity — who gets in

| | |
| --- | --- |
| Provider | Custom, backed by Supabase Postgres (`admin_users`) |
| Methods | Email + password only. No OAuth, magic link, SSO or public account registration. |
| Password hashing | `bcryptjs`, cost **12** (`lib/auth.ts`) |
| Password policy | **12–128 characters**, plus a HIBP k-anonymity breach check (`lib/passwords.ts`). No composition rules. |
| MFA | **None.** Not available, not enforced. Owner decision outstanding (N-03). |
| Lockout | **Per-account lockout** (5 failures, 15 minutes, keyed on a hash of the email) plus 10 login attempts per 15 minutes per derived IP (`lib/rateLimit.ts`). Both counters are in memory. |
| Bootstrap | `creaqtech@gmail.com` is created as `super_admin` on the first sign-in **only if `BOOTSTRAP_ADMIN_PASSWORD` is set**. There is no default password. The account is created with `must_change_password = true`. |

**Lockout counters:** both are in-process `Map`s (`lib/rateLimit.ts`), not database rows. They are
lost on restart and are not shared between instances. The address key prefers `x-real-ip` and
otherwise takes the **last** proxy hop, so rotating `X-Forwarded-For` no longer creates a fresh
window. See `AUTH-04`, `ABUSE-02`, `ABUSE-03`.

**Member authentication:** there is none. Members submit profiles through public forms; they do not
get accounts, passwords or sessions. “Member login” is not a feature.

## 2. Session — for how long

| | |
| --- | --- |
| Token | **JWT**, HS256, signed with `SESSION_SECRET` (falls back to `AUTH_SECRET`, then `NEXTAUTH_SECRET`) |
| Transport | Cookie `mosaic_admin` · `HttpOnly` · `Secure` when `VERCEL` or `NODE_ENV=production` · `SameSite=Strict` · `Path=/` · no `Domain` attribute · no `__Host-` prefix |
| Idle timeout | None beyond the JWT expiry. |
| Absolute lifetime | **8 hours** (`setExpirationTime("8h")`, `maxAge: 8h`). |
| Rotation | A new JWT is issued at sign-in and at the user's own password change. |
| Revocation | A `token_version` session epoch is implemented: the JWT carries `ver`, and `currentAdmin()` rejects a token whose version does not match `admin_users.token_version`. A password change increments the column, which invalidates every other session. **This requires migration `20261019_admin_token_version.sql`; until it is applied, the code detects the missing column and skips the increment, so revocation is not live.** `currentAdmin()` also re-reads `admin_users` on every request and rejects a missing or inactive account. |
| “Sign out everywhere” | **On password change, once the migration is applied.** `signOut()` itself deletes only the current browser's cookie. |
| Dev fallback | If no database client is configured and the process is not on Vercel, `currentAdmin()` trusts the JWT payload without re-reading the database. This is development-only and is refused on Vercel. A hard-coded local secret means a non-production deployment without `SESSION_SECRET` accepts forged tokens (`F-20`). |

**Caching:** there is no actor/permission cache. `currentAdmin()` performs a database read per
request. The Supabase service-role client is cached as a connection object only; it carries no
session-scoped value. `AUTH-09` passes.

**Secret handling:** if `SESSION_SECRET` is absent in production, `authSecret()` returns `null` and
session verification fails closed. There is a hard-coded local-development secret
(`mosaic-live-local-dev-secret`) used only outside production.

## 3. Authorization — what they may touch

**Model:** RBAC, 11 roles, 30 named permission keys (`lib/permissions.ts`).

| Role | Granted to | May do (summary) | May **not** do |
| --- | --- | --- | --- |
| anonymous | everyone | Read public pages; submit membership, first-timer, contact and attendance forms; use the public Q&A | Read any admin route; list members; read the database |
| `super_admin` | bootstrap / owner | Everything | — |
| `admin` | staff | View first-timers, follow-up, attendance, forms, public content | Manage members, admins or settings |
| `pastor` | pastoral staff | All permissions except `manage_settings` | Change platform settings |
| `technical_admin` | platform maintainer | Manage admin users and settings; forms; AI knowledge; public content | View members, attendance, giving, department reports |
| `secretariat` | reporting staff | Department reports, minutes, tasks, form responses | Manage admins, members or money |
| `follow_up_unit` | follow-up team | View members and attendance; manage first-timers and follow-up | Manage members, admins, settings |
| `department_leader` | department heads | View members; submit department reports; view tasks/forms/public content | Manage members, admins, money |
| `growth_group_leader` | group leaders | View members, attendance, health; manage growth groups | Manage admins, settings, money |
| `finance_admin` | finance | Manage payment QR settings | Everything else |
| `media_admin` | media team | Manage forms and public content | Everything else |
| `general_admin` | general staff | View first-timers, follow-up, forms, public content | Everything else |

**Enforcement point:** per route handler. There is no middleware gate. Every admin handler calls
`currentAdmin()` and then a named permission check:

- `app/api/records/route.ts` — `requireAdminAccess()` (401 → 403 must-change-password →
  permission); `canViewCollection` / `canManageCollection`, deny-by-default; returns
  `redactForRole(db, role)` on read and only the saved row on write
- `app/api/admin/[collection]/route.ts` — separate **view** permission for GET and **manage**
  permission for POST/PATCH/DELETE; returns only the saved row; a department report is stamped with
  the caller as `submittedBy` on create and may be changed only by that submitter or a role holding
  `manage_secretariat_reports`; `mediaAssets` may not be created or edited here (only the upload
  route creates an asset)
- `app/api/media/route.ts` — authenticated first, then a per-account upload ceiling (30 per
  10 minutes, in-process). Listing is authenticated and filtered per asset to the linked module the
  role may view; an asset with no linked module requires `manage_public_content`. An upload may be
  attached only to a module the caller may write (`canUploadMediaLinkedTo`), `visibility=public`
  requires `manage_public_content`, and a department-report attachment is ownership-checked. The
  body must be multipart, is read through an 8.25 MB capped stream, and a malformed body is a 400.
- `app/api/media/file/route.ts` — authenticated, then requires the linked module's permission;
  returns 404 for both missing and forbidden, and refuses a path that is not a stored non-public
  asset (so it cannot be used as a signed-URL oracle)
- `app/api/records/route.ts` — same collection rules as `/api/admin/[collection]`, including the
  department-report ownership stamp and the `mediaAssets` write block
- `app/api/admin-users/route.ts` — `canManageRole` on GET and POST; role-ceiling and
  self-escalation checks on every role change (`canAssignRole`, `canModifyAdmin`)
- `app/api/admin-ai/route.ts` — `view_ai_insights`
- `app/api/admin/password/route.ts` — authentication + current-password verification
- `app/api/admin/consolidated-reports/generate/route.ts` — `manage_secretariat_reports` through
  the central guard; the supplied report cycle must exist in the workspace
- `app/api/admin/ai/generate-insights/route.ts` — `view_ai_insights` through the central guard
- `app/api/health/supabase/route.ts` — `manage_settings`; unauthenticated calls return 401
- `app/admin/page.tsx` — server-side session check, then passes `redactForRole(db, role)` **and**
  role-redacted dashboard counts to `AdminPanel`

**Object-level checks.** Admin data is church-wide, not per-row; a role with `view_members` is
intended to see all members. The object-level questions that matter here are **collection scope**,
**attachment scope** and **department-report ownership**: a response may include only the
collections the caller may view, a media asset inherits the permission of the module it is attached
to, and a department report records `submitted_by` and is writable by that admin or the
secretariat. Ownership is read directly from `department_reports` with a workspace filter; a
missing or unreadable row is denied, and ids are compared case-insensitively because the column is
a Postgres `uuid`. Public attendance lookups are object-scoped by a signed, 15-minute AES-256-GCM
handle with the lookup scope bound as AAD
(`lib/attendanceToken.ts`), and the POST that consumes the handle returns only
`{ ok, duplicate, maskedName }` — never the resolved member row.

**Multi-tenancy:** the application is single-tenant for MOSAIC. Every query and write passes
`withMosaicTenant()` using hard-coded organization/workspace UUIDs (`lib/tenant.ts`). The migrations
enable RLS and drop the old `anon` policies, but whether those migrations were applied to the live
project is **unverified** (`F-33`). The server uses the **service-role key, which bypasses RLS**, so
tenancy is enforced by application code, not by the database. This is recorded as `AUTH-12` N/A
(single tenant) with the service-role caveat under `SEC-18`.

## 4. Third-party and machine access

| | |
| --- | --- |
| OAuth / OIDC | Not used. |
| Inbound webhooks | None. |
| Outbound paid APIs | Anthropic and Google Gemini, called only from server-side admin AI routes with keys in server environment variables. No model tools, no browsing, no write-back. |
| Kiosk token | A permanent check-in token stored in `settings.attendanceCheckInToken`, rotatable from the admin. It authorises the public attendance search and check-in endpoints. It is a bearer secret: anyone with a photo of the check-in poster has it — and `/checkin` embeds it in the page HTML, so anyone who can load that URL has it (`F-34`). |
| Attendance handle | AES-256-GCM, 15-minute TTL, AAD-bound scope, key derived from `SESSION_SECRET` (`lib/attendanceToken.ts`). |

## 5. What is deliberately not done

| Not implemented | Why | Revisit |
| --- | --- | --- |
| MFA | Owner has not decided; no second-factor infrastructure exists. | Before launch if any admin holds member data (N-03) |
| Self-service password reset | No transactional email is configured; a reset flow that cannot deliver mail is worse than none. Admins change their own password with the current password, or the owner resets the row. | When a verified sending domain exists |
| Session revocation list / “sign out everywhere” | Would require a session table or token version column. | Before launch (AUTH-06) |
| Per-row member ACLs | The church operates as one staff team; access is by collection permission. | If members ever get accounts |
| Public member accounts | Members self-register as profiles only; the skill forbids staff-created credentials. | Product decision |
