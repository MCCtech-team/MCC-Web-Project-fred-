# Church Operations Upgrade Scope

## 2026-06-01 Correction Pass

- AI provider changed from OpenAI placeholders to the server-side provider router with Anthropic active now.
- Gemini/Google support remains future-ready but inactive until a key is provided.
- Public homepage now exposes **Connect With Mosaic Live** with first-timer, membership, attendance, prayer/follow-up, and AI actions.
- Public-created member profiles are submitted through `/membership/create` and default to `pending_review`.
- First-timer and attendance QR links are visible from admin operations records; homepage display is controlled from Settings.
- Church Operations modules are surfaced on the admin Overview for fast access.
- Supabase migration SQL was updated with `pending_review` membership status and written to `docs/supabase_migration_to_apply.sql`.
- Build and audit verification should be run before deployment: `npm run build`, `npm audit --omit=dev`.

Mosaic Live is being extended into CreaQChurch Operations OS without rebuilding the public website.

## Added Modules

- Members
- First-Timers
- Follow-Up
- Attendance
- Member Health
- Growth Groups
- Department Reports
- Secretariat Reports
- Meeting Minutes
- Tasks
- Central Forms
- Payment QR / Offering Flow
- AI Insights
- Role Permissions

## Guardrails

- Existing public pages stay intact.
- Existing admin login stays intact.
- Private member and follow-up data stays admin-only.
- All writes go through server-side API routes.
- Supabase service role key is never exposed to the browser.
- WhatsApp remains manual-copy first.
- Offering flow only displays Alipay/WeChat QR codes and does not process payments.
- AI features are optional and should not block manual reports.

## Seed Rule

Seed/demo operations records are capped at 3 per module and labeled `DEMO`. Real admin-created records are not capped.
