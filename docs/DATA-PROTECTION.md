# Data protection

Owner: Frederick (repo owner) · Last reviewed: **2026-10-19** · Commit: `eeed4ae`
Controller: **MOSAIC Christian Community (MCC), Changchun** — registered legal entity details are
not recorded in this repo and must be confirmed by the owner (N-05).

> This file doubles as the GDPR Article 30 record of processing **if** GDPR applies. Whether it
> applies is an open legal question (see §7). Retention periods, jurisdiction and the children's
> determination are **owner/counsel decisions** and are marked “not set” rather than invented.
>
> Classify → protect → limit access → retain → delete. **Collect less. Protect it. Delete on
> schedule.**

---

## 1. Inventory — what we hold

Tiers: **P** public · **I** internal · **S** sensitive (PII, credentials, payment, health,
biometric, children's, precise location, government id).

Religious affiliation and baptism status are **special-category data** under GDPR Art. 9 where GDPR
applies. Prayer requests may reveal health, belief or family circumstances and are treated as
sensitive even when the field is free text.

| Field / table | Tier | Purpose | Lawful basis (proposed ⚖) | Source | Retention | Deleted by |
| --- | --- | --- | --- | --- | --- | --- |
| `admin_users.email`, `display_name` | S | Staff sign-in and audit identity | Contract / legitimate interest | Owner | Not set (N-01) | No purge flow |
| `admin_users.password_hash` | S | Credential verification | Contract | Generated | Not set | No purge flow |
| `admin_users.role`, `is_active`, `must_change_password` | I | Authorization state | Legitimate interest | Owner | Not set | No purge flow |
| `members.full_name`, `phone`, `email` | S | Member care and follow-up | Consent / legitimate interest ⚖ | Self-registration; admin | Not set (N-01) | `purgeMember()` — partial |
| `members.gender` | S | Aggregate metrics only | Legitimate interest ⚖ | Self-registration | Not set | `purgeMember()` |
| `members.address`, `location` | S | Pastoral visits / area grouping | Consent ⚖ | Self-registration; admin | Not set | `purgeMember()` |
| `members.date_joined`, `membership_status`, `profile_type`, `is_public` | I | Membership administration | Legitimate interest | Admin | Not set | `purgeMember()` |
| `members.baptism_status`, `leadership_role`, `service_unit` | S | Church membership record (reveals religious belief) | Art. 9(2)(d) religious-association condition ⚖ | Self-registration; admin | Not set | `purgeMember()` |
| `members.emergency_contact` | S | Member safety | Consent ⚖ | Self-registration | Not set | `purgeMember()` |
| `members.notes` | S | Pastoral notes (free text; may contain health/belief) | Consent / legitimate interest ⚖ | Admin | Not set | `purgeMember()` |
| `first_timers.full_name`, `phone`, `email`, `preferred_contact_method` | S | Visitor follow-up | Consent ⚖ | Self-registration | Not set | Anonymised by `purgeMember()` when converted to a member; follow-ups and communication logs keyed to the first-timer id are deleted |
| `first_timers.prayer_request` | S | Prayer and pastoral care | Explicit consent ⚖ | Self-registration | Not set | Anonymised with the converted record |
| `first_timers.location`, `invited_by`, `event_id`, `service_date`, `department_interest` | I/S | Follow-up context | Legitimate interest | Self-registration | Not set | Anonymised with the converted record |
| `first_timers.follow_up_status`, `follow_up_notes`, `assigned_to` | S | Follow-up administration | Legitimate interest | Admin | Not set | Follow-up actions deleted; conversion link cleared |
| `attendance_records.full_name_snapshot`, `phone_snapshot`, `email_snapshot` | S | Proof of attendance at a session | Legitimate interest | Kiosk / admin | Not set | Anonymised by `purgeMember()`; aggregate counts kept |
| `attendance_records.scan_time`, `status`, `method`, `source` | I | Attendance record | Legitimate interest | Kiosk / admin | Not set | Retained as an anonymous attendance count |
| `attendance_sessions.title`, `event_date`, `location`, `qr_token` | I | Running a check-in session | Legitimate interest | Admin | Not set | No purge flow |
| `member_health_snapshots.health_status`, `reason`, counts | S | Pastoral attention (inference about a person) | Explicit consent ⚖ | Derived | Not set | `purgeMember()` |
| `follow_up_actions.message`, `outcome`, `next_follow_up_date` | S | Follow-up administration | Legitimate interest | Admin | Not set | Deleted by `purgeMember()` |
| `communication_logs.message`, `sent_at`, `sent_by` | S | Record of contact | Legitimate interest | Admin | Not set | Deleted by `purgeMember()` |
| `visitors.name`, `email`, `phone`, `message`, `inquiry_type` | S | Contact and prayer requests | Consent ⚖ | Contact form | Not set | **Not purged** |
| `custom_form_responses.respondent_name/email/phone`, `response_json` | S | Event/volunteer/questionnaire responses; schema is admin-defined and may request anything | Consent ⚖ | Public form | Not set | **Not purged** |
| `ai_chat_logs.visitor_name`, `visitor_contact`, `user_message`, `bot_response` | S | Answering questions and follow-up | Consent ⚖ | Public chat | Not set | **Not purged** |
| `department_reports.raw_voice_transcript`, `ai_structured_summary`, `testimonies` | S | Department reporting; may contain personal data | Legitimate interest | Staff | Not set | **Not purged** |
| `meeting_minutes.attendees`, `raw_transcript`, `ai_generated_minutes` | S | Meeting record | Legitimate interest | Staff | Not set | **Not purged** |
| `church_tasks.assigned_to`, `description` | I | Task management | Legitimate interest | Staff | Not set | **Not purged** |
| `media_assets.uploaded_by`, file contents | S | Media library; images may identify people | Consent / legitimate interest ⚖ | Admin | Not set | **The deployed `media_assets` table has no `linked_record_id`/`linked_table` columns** (and `mosaic_file_attachments` does not exist), so a purge cannot identify a member's media. The code attempts row and storage deletion when the linkage columns are present; on the current schema it logs the absence and leaves the objects. Apply the pending schema migration before claiming media erasure. |
| `audit_events.actor_id`, `actor_role`, `action`, `subject_id`, `detail` | I | Security and access record | Legitimate interest / legal obligation ⚖ | Generated | Not set | Append-only; retention is an owner decision (N-01) |
| `payment_qr_settings.label`, `qr_image_url`, `instructions` | P/I | Displaying giving QR codes | Legitimate interest | Admin | Not set | No personal data |
| `settings.attendance_check_in_token` | S (secret) | Kiosk authentication | Legitimate interest | Generated | Until rotated | Rotatable |
| `settings.alipay_payment_url`, `wechat_payment_url` | P | Tap-to-pay links | Legitimate interest | Admin | Not set | No personal data |
| Auth cookie `mosaic_admin` | S | Admin session | Contract | Generated | 8 hours | Browser / sign-out |
| Server / platform logs | S | Operations and security | Legitimate interest | Platform | **Unknown** (Vercel plan) | Platform retention |

Fields whose purpose is not established and which should be challenged under `DATA-03`:
`members.gender` (aggregate metrics only — is that worth the sensitivity?), `members.address`
(is a full street address needed?), `members.emergency_contact` (is it used anywhere?),
`first_timers.location`, `first_timers.invited_by`, `custom_form_responses` free-form schemas.

## 2. Where it lives

| Store | Contains | Region | Encrypted at rest | Who can read |
| --- | --- | --- | --- | --- |
| Supabase Postgres | All tables in §1 | **Unknown** — project region not recorded (N-07) | Platform volume encryption, plan-dependent (**unverified**) | Service-role key (app); Supabase staff under their terms; any role the app grants |
| Supabase Storage | Media uploads, payment QR images | Unknown | Platform encryption | Only assets explicitly marked public sit in the public bucket. Non-public assets are served through authenticated `/api/media/file`, which issues a 5-minute signed URL. |
| Vercel function logs | Request metadata; whatever the app logs | Unknown | Platform | Owner / Vercel staff |
| Browser cookie | Signed JWT (role, id, email, display name) | User device | N/A | The user; any XSS on the origin |
| Browser `localStorage` (`mosaic-consent`) | The tracking choice — `granted` or `denied` — and the time it was made. No identifier, no page history. Never sent to the server and never written to the database | User device | N/A | Only the site's own script on that browser; any XSS on the origin |
| Anthropic API | Prompt text sent by admin AI routes. Insights are aggregates only and `churchContext()` redacts settings, but transcripts and report text are still sent | US (provider) | Provider | Provider under its terms; retention/training terms **not verified** (N-08) |
| Google Gemini API | Same, when Gemini is the configured provider | US (provider) | Provider | Provider under its terms; **not verified** |
| Resend | Transactional email after a public form submission: the person's name, email address and, in the team copy only, the free text they wrote. No marketing, no tracking pixels, no open or click tracking | US (provider) | Provider | Provider under its terms; church team for the copy sent to `TEAM_NOTIFICATION_EMAIL` |
| Local migration record `docs/migration/2026-08-08-supabase-account-move/` | Member PII and bcrypt password hashes per the migration notes, plus `.env.migration` credentials | This workstation | Disk encryption **unverified** | Owner; anyone with file read access or a synced backup (`F-42`) |

**Every store in this table must also appear in the deletion runbook (§5).**

## 3. Protection

- **In transit:** HTTPS to Supabase, Vercel and AI providers. The app never opens a raw database
  socket; it uses the Supabase HTTPS API. No plaintext internal hop is configured in this repo.
- **At rest:** relies on Supabase volume encryption. **No application-level encryption of phone,
  email, address, prayer requests or health snapshots.** The only application-layer cryptography is
  the attendance lookup handle (`lib/attendanceToken.ts`, AES-256-GCM, AAD-bound, 15-minute TTL) —
  that protects a capability token, not stored personal data.
- **Keys:** `SESSION_SECRET` in the platform environment; the attendance-handle key is derived from
  it with SHA-256 and a domain separator. No KMS, no key versioning, no separate data-encryption
  key. Rotating `SESSION_SECRET` invalidates sessions and outstanding attendance handles.
- **Card data:** never touches the server. Giving is a QR code that opens Alipay or WeChat Pay in
  the user's own app. **PCI DSS is not applicable** (`DATA-07`, `DATA-08` N/A).

## 4. Access

| Who | May read | Logged |
| --- | --- | --- |
| The person themselves | Nothing through an account — there is no member login. They can see their own submitted confirmation only. | N/A |
| Anonymous kiosk caller with the public token | A **masked name only** from the attendance POST; no phone, email, UUID or record echo | **No** |
| Any admin with the collection permission | The rows that permission grants, redacted by role; the whole database is no longer returned; media is filtered to modules the role may view | Partly — audit events cover writes, exports, media, AI, purge, member-detail reads and attendance changes; collection **list** reads are not logged |
| `super_admin`, `pastor` | All collections except settings (pastor) | Partly, as above |
| `technical_admin` | Admin users, settings, forms, AI knowledge — **not** member data | Partly, as above |
| Service role (the app) | Everything, bypassing RLS | Partly, as above |
| Supabase / Vercel staff | Platform-level access under their terms | Provider-side, not visible here |

Production data is **not copied into development by any script in this repo**. A developer with
`.env.local` pointed at the production Supabase project has direct production access — that is a
credential-handling risk, not a copy, and is covered by the rotation runbook.

## 5. Retention and deletion

| Category | Keep for | From | Then | Enforced by |
| --- | --- | --- | --- | --- |
| Admin accounts | **Not set (N-01)** | Creation / deactivation | Delete or anonymise | No job |
| Member records | **Not set (N-01)** | Last activity / membership end | Delete or anonymise | `purgeMember()` — manual, covers the linked stores in the runbook below; never run against live data |
| First-timer and visitor records | **Not set (N-01)** | Submission | Delete | No job |
| Attendance records | **Not set (N-01)** | Session date | Delete or aggregate | No job |
| Prayer requests / contact messages / AI chat logs | **Not set (N-01)** | Submission | Delete | No job |
| Department reports / minutes | **Not set (N-01)** | Meeting date | Delete or archive | No job |
| Media | **Not set (N-01)** | Upload | Delete from storage and DB | `purgeMember()` for media linked to a member **only if the linkage columns exist** (they do not on the current live schema); no age-based job |
| Platform logs | **Unknown** (Vercel plan) | Write | Platform expiry | Vercel |
| Backups | **Unknown** (Supabase plan) | Snapshot | Platform expiry | Supabase |
| **Children's data** (if any) | **Not set — and a published period is legally required if COPPA applies** | — | — | No job |
| Financial records | **N/A** — no transactions are processed | — | — | — |

**Deletion runbook.** A deletion request must reach all of these, in order:

1. `members` row and soft-deleted rows (`deleted_at`) — **`purgeMember()` does this**
2. `member_health_snapshots` — **`purgeMember()` does this**
3. `attendance_records` name/phone/email snapshots, `person_id` and the raw `metadata.phone` — **anonymised by `purgeMember()`**, including attendance converted from a first-timer; the aggregate row remains
4. `first_timers` converted from this member and `follow_up_actions` — **anonymised / deleted by `purgeMember()`**
5. `visitors`, `custom_form_responses`, `ai_chat_logs` — **not linked to a member record; no automated path**
6. `communication_logs` (`target_id`) — **deleted by `purgeMember()`**; free-text mentions in reports, minutes and tasks are **not** searched or removed
7. `media_assets`, `mosaic_file_attachments` and the Supabase Storage objects behind them — **deleted
   only when the linkage columns exist**. The live `media_assets` table currently has none and
   `mosaic_file_attachments` is absent, so this step is documented but **not effective on the live
   schema**; the purge logs it rather than throwing.
8. Caches — none
9. Search index — none
10. Analytics — none. The site loads no analytics, tracking pixel or third-party script at all.
    The cookie banner exists so that adding one later is gated by default: nothing from
    `lib/consentScripts.ts` is appended until the visitor has explicitly accepted, and the
    registry is currently empty. The consent record is a single `localStorage` key on the
    visitor's own device (see §2), so it belongs to a browser, not to a person the church can
    look up — it is cleared by "Cookie settings" in the footer, and there is nothing on the
    server side of it to delete.
11. Email platform — Resend holds delivered message content under its own retention policy
    (**not verified**). Deleting a record here does not recall a message already delivered.
    There is no CRM. This is a known limit of `DATA-12`, not a covered store.
12. AI providers — prompts and completions are governed by provider retention; **not verified** (N-08)
13. **Backups** — cannot be surgically edited. Maximum lag **unknown**; restores must not
    reintroduce deleted records. This must be disclosed in the privacy policy once written.

**Last rehearsed: never.** The code path covers the linked stores above except media on the current
schema, and it has not been run end-to-end against the live database. This remains `DATA-12` /
`F-08`, with the media-linkage caveat under `F-51`.

## 6. Sub-processors

| Vendor | Processes | Region | DPA signed | Transfer mechanism |
| --- | --- | --- | --- | --- |
| Supabase | Database, storage, backups | **Unknown** (N-07) | **Not verified** | **Not verified** |
| Vercel | Hosting, serverless execution, logs | **Unknown** | **Not verified** | **Not verified** |
| Anthropic | Admin AI prompts/completions | US | **Not verified** | **Not verified** |
| Google (Gemini) | Admin AI prompts/completions, if configured | US | **Not verified** | **Not verified** |
| Resend | Transactional email (form confirmation and welcome, plus a team notice) | US | **Not verified** | **Not verified** |

No sub-processor list is published. This is `PRIV-01` / `F-07`.

## 7. Rights and incidents

| | |
| --- | --- |
| Request route | **None.** No privacy contact, no in-app route, no export, no delete endpoint. (N-02) |
| Deadline | GDPR 1 month · most US state laws 45 days — **applies only if the regime applies** |
| Identity verification | **Not defined.** No process exists. |
| Breach notification | GDPR **72 h** to the supervisory authority if GDPR applies; US state deadlines vary; PIPL (China) has its own notification duties. **The applicable regimes are not yet determined** (N-04). |
| Contact | **Not configured** (N-06) · DPO: **not appointed** — required only if the thresholds are met ⚖ |
| Jurisdiction determination | **Not made.** The church is in Changchun, China; the site is in English and Simplified Chinese and accepts submissions from anywhere. Whether GDPR/UK GDPR, US state laws, PIPL or none of them apply is a counsel question (N-04). |
| Children | **Not determined.** There is no age field and no child-directed feature, but the church community includes families. Whether under-13s can submit through public forms, and whether COPPA/PIPL children's rules apply, is a counsel question (N-04). |
| Cross-border transfers | **Not assessed.** Supabase/Vercel/Anthropic regions are unknown; no SCC/DPF position is recorded. |

## 8. Open owner decisions referenced above

| ID | Decision |
| --- | --- |
| N-01 | Retention periods per category, including children's data if applicable |
| N-02 | Privacy contact, DSAR route, identity-verification method |
| N-03 | MFA for privileged accounts |
| N-04 | Applicable privacy regimes and the child-directed / under-13 determination |
| N-05 | Legal entity name, registered address, published contact |
| N-06 | Monitored `security@` and `privacy@` addresses |
| N-07 | Supabase/Vercel regions and backup plan |
| N-08 | AI provider retention/training terms and DPAs |
| N-12 | Fate of the local August 2026 migration record (member PII + bcrypt hashes) and deletion of the assessor's fake `visitors` row |
