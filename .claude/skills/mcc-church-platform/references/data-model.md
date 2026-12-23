# Data model

## The `Database` type — 34 collections

`admins, siteSections, events, departments, members, resources, businesses,
givingItems, announcements, bibleReadings, affirmations, visitors,
messageTemplates, messages, mediaAssets, aiChatLogs, aiKnowledgeBase, settings,
firstTimers, followUpActions, attendanceSessions, attendanceRecords,
memberHealthSnapshots, growthGroups, growthGroupAttendance, departmentReports,
secretariatReportCycles, consolidatedReports, meetingMinutes, churchTasks,
customForms, customFormResponses, paymentQrSettings, communicationLogs`

Plus three status fields:

```ts
connected?: boolean          // false = could not read. Treat as UNKNOWN, not empty.
dataError?: string           // why, for the admin banner. Never shown publicly.
failedCollections?: string[] // errored while the rest succeeded
```

## Tenant

```ts
MOSAIC_ORGANIZATION_ID   = "33333333-3333-4333-8333-333333333333"
MOSAIC_WORKSPACE_ID      = "44444444-4444-4444-8444-444444444444"
MOSAIC_ORGANIZATION_SLUG = "mosaic-live"     // historical; do not rename
MOSAIC_WORKSPACE_SLUG    = "church-assistant"
```

**33 tenant-scoped tables.** Every one carries `workspace_id` and
`organization_id`. Reads filter on it (`scopedSelect`, `scopedCount`), writes
stamp it (`withMosaicTenant` via `tenantRowForTable`), updates and deletes add
`.eq("workspace_id", …)`.

`admin_users site_sections events departments resources visitors message_templates
bible_plan giving_items media_assets ai_chat_logs ai_knowledge_base members
first_timers follow_up_actions attendance_sessions attendance_records
member_health_snapshots growth_groups growth_group_attendance department_reports
secretariat_report_cycles consolidated_reports meeting_minutes church_tasks
custom_forms custom_form_responses payment_qr_settings communication_logs
role_permissions announcements affirmations businesses messages`

`role_permissions` is scoped and documented but **never selected** by `readDb`.

`site_sections` is shared with another app; rows whose `section_key` starts
`s3c:` are excluded on read so that app's data stays out of the church admin.

## Naming

Database is `snake_case`, app is `camelCase`. Row mappers (`rowToMember`,
`rowToEvent`, …) translate, each accepting both spellings:
`String(row.full_name || row.fullName || "")`. `directRecordRow` maps back.

## Tables read by `readDb()` — 33 selects

Only 1 narrows columns (`admin_users`). 6 carry a `.limit()`:
`ai_chat_logs` 200; `attendance_records`, `member_health_snapshots`,
`growth_group_attendance`, `custom_form_responses`, `communication_logs` 300.

> Those caps are why client-side counts can disagree with server counts.
> `ChurchOperationsPanel` derives health tallies from a 300-row window while
> `readAdminDashboardCounts` counts every row. Prefer the server counts.

Tables read by `readPublicDb()` — 12: `site_sections, events, departments,
resources, giving_items, bible_plan, attendance_sessions, custom_forms,
payment_qr_settings, announcements, affirmations, businesses`.

## Key entities

**Member** — `membershipStatus: pending_review | active | inconsistent |
relocated | graduated | inactive | transferred | archived`. Soft-deleted via
`deleted_at`; every read path adds `.is("deleted_at", null)`.

Public submissions land as `pending_review` and are decided in **Members →
Approvals**: approve → `active`, reject → `archived` (kept, never deleted).
`decideMember()` refuses anything not currently `pending_review`, and refuses
trashed members, so a double-click cannot downgrade an active member.

`departmentInterest` and `growthGroupInterest` from the public form are **not
columns** — they are appended into the member's `notes` blob.

**AdminUser** — 11 roles (see permissions.md). `admin_users.email` is UNIQUE
**globally**, not per workspace. `must_change_password` is forced `true` by both
creation paths.

**Visitor** — `inquiryType` is `visit | prayer | general | department`. The public
visit form no longer asks for a reason, so a new row is stored as `general`; a
department join is `department`, with the department named in the message and
`source: website_department`.

**AttendanceSession** — the kiosk opens one automatically on the first scan and
it expires `ATTENDANCE_WINDOW_HOURS` (4) later; `openOrCreateSession()` closes
expired ones as it passes, so no cron is needed. Admins can rename, split and
merge afterwards. **Renaming cannot rewrite history**: records key on
`session_id` and carry their own snapshots, and no record stores a title.

**SiteSection** — `section_key` addresses editable copy. Keys in use:
`home_hero, services, church_rhythm, events_intro, departments_intro, bible_plan,
giving, resources, visit_contact, ai_chat_intro, footer_platform, settings`.
`settings` is a metadata blob, not a visible section.

**PublishStatus** — `draft | published | hidden` (+ `archived` on some entities).
`publicSnapshot` only ever returns `published`.

## Attendance — what the live database actually has

**Do not trust `lib/types.ts` here.** `AttendanceRecord` declares `memberId`,
`firstTimerId`, `profileSubmissionId` and duplicate spellings
(`full_name`/`full_name_snapshot`, `checked_in_at`/`scan_time`,
`status`/`attendance_status`, `check_in_method`/`source`). The migration that
adds them, `20260602_mosaic_core_workflows.sql`, **was never applied**. The live
columns are:

```
attendance_sessions  id title session_type event_date start_time location
                     qr_token is_active enable_offering_prompt created_by
                     created_at updated_at organization_id workspace_id
                     app_context environment starts_at ends_at published_at
                     expires_at status
attendance_records   id session_id person_type person_id full_name_snapshot
                     phone_snapshot email_snapshot scan_time attendance_status
                     source metadata created_at updated_at organization_id
                     workspace_id app_context environment
```

Writers send both spellings and `mutateTableWithOptionalRetry` drops whatever
Postgres rejects, which is why saving works. **Reads must not.** A filter naming
a column that does not exist fails the whole query — `.or("member_id.eq.…")` in
the duplicate check turned every check-in into a 503.

`attendance_records_session_phone_unique` is a unique index on
`(session_id, phone_snapshot)`. It stops a husband and wife who share a number
from both being marked present, and — because empty strings collide too — stops
any two people with no number on file. It is not partial on status, so voiding a
row does not free the slot. `20260909_attendance_kiosk.sql` drops it;
`recordAttendanceSubmission` catches the 23505 and retries with a NULL phone
(kept in `metadata`) so the door keeps working until that is run.

## Migrations — `supabase/migrations/`, 11 files

Applied history. **Never edit an existing one**; add a new file. Notable:

- `20260602_mosaic_workspace_isolation.sql` — creates the tenant, backfills
  `workspace_id`, seeds site sections and the knowledge base.
- `20260813_remove_s3c_tenant.sql` — removed a co-tenant.
- `20260818_content_collections.sql` — creates `announcements`, `affirmations`,
  `businesses`, `messages`. **Idempotent, workspace-scoped, RLS enabled, CHECK
  constraints mirroring the TypeScript unions.**
- `20260909_attendance_kiosk.sql` — `pg_trgm`, a GIN trigram index on
  `members.full_name`, the `search_members_for_checkin` RPC, drops the shared-phone
  unique index, adds `attendance_sessions.metadata`. **Written so the application
  ships before it is applied**: search falls back to `ILIKE` when the function is
  absent. Applying it makes search fast and typo-tolerant.

> Those four collections were declared in `types.ts` from the start with no table
> behind them. `readDb` hardcoded three to `[]` and never mentioned the fourth.
> `announcements` was in the `/api/records` zod schema, so saves were accepted —
> and then rejected 403 by `collectionAccess`, which had no entry for it. The
> visible symptom looked like silent data loss; the cause was the permission map.

**Status: `20260818_content_collections.sql` may not yet be applied.** Verify the
four tables exist before assuming those collections work.

RLS is enabled on new tables so they deny by default. The app uses the
service-role client, which bypasses RLS — this is defence for the day an anon key
appears, not the current access path.

## Content that lives only in Supabase

Not reproducible from the repo. A rebuild needs these rows created by hand:

- **`site_sections`** — the 12 keys above, with the church's own wording.
- **`ai_knowledge_base`** — ~38 published Q&A pairs (service times, location,
  visiting, departments, giving, prayer, membership, attendance).
- **`settings`** (metadata on the `settings` section) — `churchName`,
  `serviceTimes`, `location`, `locationAddress`, `locationAddressZh`, `mission`,
  `vision`, `telegramChannel`, `whatsappGroup`, homepage toggles, and
  `attendanceCheckInToken` (minted on first use; rotating it invalidates the
  printed poster's API access), and `showAttendanceOnHomepage` — the
  **Attendance Tracking QR code** checkbox, which shows or hides the check-in QR
  beneath the weekly affirmation on the homepage. Absent means shown; only an
  explicit `false` hides it.

> `homepageAttendanceSessionId` is dead. Sessions open themselves now and
> nothing reads that id. Still rendered in the Settings form; left deliberately
> rather than removed unasked.
- **`departments`**, **`bible_plan`**, **`payment_qr_settings`** — church data.

> **`payment_qr_settings` is narrower than its TypeScript type.** `PaymentQrSetting`
> declares `storagePath`, `displayOnHomepage` and `status`; the live table has only
> `id, label, payment_method, qr_image_url, instructions, is_active, created_at,
> updated_at, organization_id, workspace_id, app_context, environment`. No migration
> is needed — `rowToPaymentQrSetting` derives `status` from `is_active`, and
> `publicSnapshot`'s filter passes on `isActive` alone. Writing one of the missing
> fields silently does nothing.

> `settings.mission` and `settings.vision` currently describe the *software*, not
> the church. Anything reading them shows platform copy where church copy belongs.
