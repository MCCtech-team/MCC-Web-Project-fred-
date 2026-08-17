# Persistence Debug Report

## Root Cause

Admin saves looked stale because the shared persistence path rewrote every Supabase-backed collection after a single form action. Two things broke that broad write:

- `announcements` was treated as required even though the current Supabase project does not have an `announcements` table.
- the `settings` site section was read as a normal `site_sections` row, then appended again during write, causing a duplicate `section_key=settings` upsert conflict.
- after those were fixed, production smoke testing still found a read/write mismatch: the admin API returned an updated in-memory `db`, but the broad rewrite did not reliably persist the target row before returning.

Visitor saves had a related UX bug: the contact API returned `ok: true` even when a permanent save failed.

## Fixes

- Visitor follow-up now uses a targeted `visitors` insert.
- Admin saves no longer require the missing `announcements` table.
- `settings` is filtered out of normal `siteSections` before writing.
- `/api/records` returns safe failure messages instead of silent failures.
- `/api/records` now uses targeted row-level Supabase create/update/delete writes for the edited collection instead of rewriting every collection.
- Admin create/update/delete responses patch the returned dashboard snapshot so the UI reflects the saved row even if Supabase read-after-write visibility lags for a moment.
- `/api/health/supabase` checks required tables without exposing secrets.

## Verification

- Contact form save returns `persistence: stored`.
- Admin create/update/delete routes return safe errors if Supabase rejects a write.
- Production smoke test passed for login, health, visitor create/update, event create/delete, knowledge-base create/match, routed chat unread logging, and public routes.
- Build and audit must pass before deployment.

## Remaining Risks

- Optional workflow columns still need migration for the richest AI workflow: `ai_chat_logs.admin_response`, `ai_chat_logs.updated_at`, `ai_knowledge_base.keywords`, `ai_knowledge_base.status`, and `message_templates.status`.
