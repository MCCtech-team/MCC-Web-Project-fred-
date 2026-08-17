-- Remove the anonymous-role RLS policies. Nothing uses them.
--
-- Every query in this application goes through the service-role client in
-- lib/supabaseServer.ts, which bypasses RLS. There is no anon key anywhere in
-- the codebase and no NEXT_PUBLIC_SUPABASE_* variable, so the browser never
-- holds a key at all. These 14 policies are the entire anonymous surface of the
-- database and they exist only as leftovers.
--
-- They are not currently exploitable -- a probe with the real anon key confirms
-- inserts are workspace-scoped by WITH CHECK and members/visitors/first_timers/
-- admin_users return zero rows. Two things still argue for removing them:
--
--   * message_templates is readable by anon. It is empty today, so the leak is
--     theoretical, but those are internal staff drafts and the church is about
--     to start writing them.
--   * attendance_records accepts anonymous INSERT. Scoped or not, that is a
--     path around recordAttendanceSubmission -- session validation, expiry and
--     duplicate suppression all bypassed.
--
-- RLS stays enabled on every table, which denies by default. If a client-side
-- Supabase integration is ever added, policies get written then, deliberately,
-- for the specific tables it needs.

drop policy if exists mosaic_public_insert_ai_chat_logs on public.ai_chat_logs;
drop policy if exists mosaic_public_insert_attendance_records on public.attendance_records;
drop policy if exists mosaic_public_insert_custom_form_responses on public.custom_form_responses;
drop policy if exists mosaic_public_insert_first_timers on public.first_timers;
drop policy if exists mosaic_public_insert_members on public.members;
drop policy if exists mosaic_public_insert_visitors on public.visitors;

drop policy if exists mosaic_public_read_ai_knowledge_base on public.ai_knowledge_base;
drop policy if exists mosaic_public_read_bible_plan on public.bible_plan;
drop policy if exists mosaic_public_read_departments on public.departments;
drop policy if exists mosaic_public_read_events on public.events;
drop policy if exists mosaic_public_read_giving_items on public.giving_items;
drop policy if exists mosaic_public_read_message_templates on public.message_templates;
drop policy if exists mosaic_public_read_resources on public.resources;
drop policy if exists mosaic_public_read_site_sections on public.site_sections;
