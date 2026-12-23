# API contracts — 32 routes

Every route validates with zod. Every admin route gates: `currentAdmin()` → 401,
`mustChangePassword` → 403, permission → 403. Public writes are rate-limited via
`checkRateLimit(request, key, limits.publicWrite)` → 429 with `Retry-After`.

Supabase errors go through `sanitizeSupabaseError()` before reaching a client.

## Public

**`POST /api/public/membership`** — the member self-registration form.
```ts
profileType: "existing_member"|"first_timer"|"visitor"|"new_member"  // default new_member
fullName: string 2..120                    // the only hard requirement
phone?: max 50 · whatsapp?: max 50 · email?: email|""
gender?: 40 · address?: 240
departmentInterest?: 120 · growthGroupInterest?: 120
baptismStatus?: 80 · notes?: 1500
.refine(phone || whatsapp || email, "Please add a phone number, a WhatsApp number, or an email address.")
```
Creates the member as `pending_review`, `isPublic: false`, plus a FollowUpAction
and a draft CommunicationLog. Dedupes on email/phone → `{ ok, duplicate: true }`.

> **Phone and WhatsApp are separate fields.** They are frequently different
> numbers here, and the follow-up team messages people on WhatsApp
> specifically. `members` has no `whatsapp` column, so it is written into the
> member's notes alongside the interests below. The duplicate check compares
> BOTH submitted numbers against `members.phone` -- keying on `phone` alone
> meant anyone who filled in only the WhatsApp box always looked new and
> quietly acquired a second record.

> `location`, `dateJoined`, `serviceUnit` and `emergencyContact` were removed from
> this form. They remain on the `Member` type, the columns, and the admin editor —
> only the public ask was dropped. `departmentInterest`/`growthGroupInterest` are
> appended to `notes`, not stored as columns.

**`GET /api/public/attendance/search?k={kioskToken}&q={query}`** — the kiosk
type-ahead. zod-validated, rate-limited `limits.lookup`, minimum two characters.
Returns `{ handle, maskedName, phoneTail }` and nothing else. **Every failure —
a wrong token, no match, a database outage — returns the identical
`{ ok: true, suggestions: [] }`**, so the response cannot be used to learn
whether a code is valid or whether a person attends this church.

**`POST /api/public/attendance`** — `mode: "kiosk" | "session"` (default
`session`). `kiosk` verifies the permanent token and resolves the gathering with
`openOrCreateSession()`; `session` resolves the older per-gathering QR. A repeat
check-in returns `200 { duplicate: true }`, not an error. Duplicates are keyed on
the person, never the phone.

**`POST /api/public/departments/interest`** — the "Join this department" form.
```ts
departmentId: string                        // resolved server-side; the name is never sent
name: string 2..120
phone?: max 50 · email?: email|"" · note?: max 2000
.refine(phone || email, "Please add a phone number or an email address.")
```
Resolves the department by id, refusing anything not published in this workspace (404). Writes a `visitors` row with `inquiry_type: "department"`, `source: "website_department"`, and a message beginning `Department interest: <name>`. It sends no email; the admin Visitors tab is the destination.

**`POST /api/public/first-timer`** ·
`GET /api/public/attendance/lookup` (older, gathering-scoped; also masked) ·
`GET /api/public/forms/[qrToken]`
**`POST /api/chat`** → `{ answer, ctas: [{label, href}] }` (max 3).
**`POST /api/contact`** — visit notes / prayer requests.

## Records façade

**`GET /api/records`** → `{ db: redactForRole(db, role), admin }` — the whole
database, redacted.

**`POST /api/records`** → `{ collection, action, id, record }`
- `collection`: a zod enum; unlisted collections are rejected.
- Guards: members may not be created or deleted here.
- `canManageCollection` → 403.
- Returns **`{ saved }`** — one row, not the database.

> It used to run `readDb()` and return everything, so a one-field edit cost ~31
> round trips and every write doubled as a read of the entire database. Clients
> merge the single row with `applySavedItem`.

**`GET|POST|PATCH|DELETE /api/admin/[collection]`** — 15 mapped slugs, each with
its own permission. `GET` uses `readCollection()` (one select).

## Members

| Route | Notes |
|---|---|
| `GET /api/admin/members?view=active\|trash` | |
| `PATCH /api/admin/members/[id]` | zod **`.strict()`** — rejects any extra key, which is what stops the edit form smuggling `deleted_at`, `id` or `workspace_id` into an update |
| `POST /api/admin/members/[id]/decide` | `{ decision: "approve"\|"reject" }` → active / archived. Refuses non-`pending_review` and trashed members |
| `POST .../trash` · `.../restore` · `.../purge` | purge only touches rows already trashed |
| `GET /api/admin/members/metrics?period=` | one narrow 10-column select, aggregated in JS |
| `GET /api/admin/members/export.xlsx?view=` | exceljs; `force-dynamic` |

`decide` is a dedicated route rather than reusing `PATCH`: that schema is
`.strict()` and requires the whole member, so approving from a list would mean
round-tripping every field and blanking any the list did not hold.

## Attendance (admin)

| Route | Notes |
|---|---|
| `GET /api/admin/attendance` | the register: every gathering, headcount, absentees, rows |
| `POST /api/admin/attendance` | `publish` · `close` · `void` · `rename` · `split` · `merge` — a `z.discriminatedUnion`, all gated `manage_attendance` |
| `GET /api/admin/attendance/export.csv?sessionId=&includeVoided=0\|1` | server-side CSV, BOM-prefixed, CRLF, excludes voided by default |

`split` takes `{ sessionId, cutOffIso, newTitle }` and refuses a cut-off that
would leave either side empty. `merge` takes `{ sourceId, targetId }`, repoints
every row, closes the source (never deletes it) and voids anyone now counted
twice — **a merge must not inflate the headcount.** Rejections raise
`AttendanceEditError` → 400 with the reason, not a 500.

> The export replaced one the browser built from the rows it happened to be
> holding: it shipped voided rows as though they counted and could not see past
> the page already loaded.

## Auth and admin users

`POST /api/auth/login` (rate-limited) · `POST /api/auth/logout` ·
`POST /api/admin/password` (self-service; deliberately **not** gated on
`mustChangePassword`, or it would deadlock) ·
`GET|POST|PATCH /api/admin-users` — create requires `manage_admin_users`; password
min 8; **`must_change_password` is hardcoded `true`**; a non-manager may edit only
their own display name; nobody may deactivate themselves. **No DELETE, and no
admin-initiated password reset.**

## AI

`POST /api/admin-ai` · `/api/admin/ai/generate-insights` ·
`/api/admin/ai/structure-report` · `/api/admin/ai/generate-minutes`

All outputs are **drafts**. The system prompts forbid claiming anything was
published or sent, and require marking output as needing admin approval.

## Other

`POST /api/admin/member-health/recalculate` · `POST
/api/admin/consolidated-reports/generate` · `POST /api/media` (upload;
`uploadedBy` stamp) · `GET /api/health/supabase`.

## Adding a route — checklist

1. zod-validate the body; never trust the client.
2. Gate: `currentAdmin()` → `mustChangePassword` → permission.
3. Scope every query by `workspace_id` (use `scopedSelect`/`scopedCount`).
4. Prefer `readCollection()` over `readDb()`.
5. Return the **minimum** — a row, not a database.
6. `sanitizeSupabaseError()` on the way out.
7. Rate-limit if public.
8. Update this file.
9. If it is public and returns anything about a person, mask it (`lib/mask.ts`)
   and make every failure mode return the same shape.
