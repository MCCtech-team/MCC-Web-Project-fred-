-- Remove the S3CSystems tenant from the Mosaic Live database.
--
-- Context: Mosaic Live was migrated on 2026-08-08 out of a Supabase project it
-- shared with the S3CSystems help-desk app, and into its own account
-- (org "mosaicLIVE", project mhocmhuwrjzifiuizepm). The migration copied the
-- whole database, so S3C's tables, views and tenant rows came along as orphaned
-- copies. The live S3C app still points at the old project ref, not this one.
--
-- Verified before running, on 2026-08-13:
--   * newest write to any cf_* table was 2026-06-23 -- nothing since
--   * every cf_* statement in pg_stat_statements came from the migration loader
--     itself (quoted-identifier inserts, `disable trigger user`, and the
--     Management API query marker) -- no application traffic
--   * 0 rows in any shared church table carry a non-Mosaic workspace_id, so
--     removing the S3C workspace cannot cascade into church data
--
-- Everything dropped here was dumped first to
--   docs/migration/2026-08-08-supabase-account-move/backup/pre-s3c-removal-2026-08-13/
-- (data.json, ddl.json, dependent-views.json, row-counts.json -- 359 rows).
--
-- Idempotent: safe to re-run, and it also cleans up after a replay of
-- 20260602_mosaic_workspace_isolation.sql, which creates some of these objects.

-- 1. Views over the S3C tables. Dropped explicitly rather than relying on the
--    cascade below, so the set is visible in this file.
drop view if exists public."cf_s3c_active_knowledge_base" cascade;
drop view if exists public."cf_s3c_active_service_categories" cascade;
drop view if exists public."cf_s3c_dashboard_overview" cascade;
drop view if exists public."cf_s3c_leads" cascade;
drop view if exists public."cf_s3c_live_conversations" cascade;

-- 2. The S3C help-desk tables.
drop table if exists public."cf_conversation_messages" cascade;
drop table if exists public."cf_conversations" cascade;
drop table if exists public."cf_handoff_requests" cascade;
drop table if exists public."cf_follow_up_tasks" cascade;
drop table if exists public."cf_proposals" cascade;
drop table if exists public."cf_leads" cascade;
drop table if exists public."cf_client_profiles" cascade;
drop table if exists public."cf_admin_notifications" cascade;
drop table if exists public."cf_audit_logs" cascade;
drop table if exists public."cf_ai_brain_runs" cascade;
drop table if exists public."cf_knowledge_base_entries" cascade;
drop table if exists public."cf_knowledge_base" cascade;
drop table if exists public."cf_message_templates" cascade;
drop table if exists public."cf_service_categories" cascade;

-- 3. S3C rows written into shared church tables.
--    These carry Mosaic's workspace_id, so they are identified by content:
--    the S3C app namespaces its section keys with an "s3c:" prefix.
delete from public."site_sections" where section_key like 's3c:%';

--    All message_templates in this project are S3C sales/help-desk copy
--    ("New Lead Follow-Up", "Proposal Intake", ...) with categories the church
--    app does not use. The church's own templates get created for the WhatsApp
--    follow-up work; nothing here is reusable.
delete from public."message_templates"
where coalesce(category, '') in ('lead', 'proposal', 'support', 'reminder', 'general');

-- 4. The tenant rows themselves. Safe only after the above: any remaining row
--    pointing at this workspace would be cascade-deleted with it.
delete from public."workspaces" where id = '22222222-2222-4222-8222-222222222222';
delete from public."organizations" where id = '11111111-1111-4111-8111-111111111111';

-- 5. Assert the church's own tenant survived, so a bad run fails loudly here
--    rather than silently leaving the app without a workspace.
do $$
begin
  if not exists (select 1 from public."organizations" where id = '33333333-3333-4333-8333-333333333333') then
    raise exception 'Mosaic Live organization is missing after S3C removal';
  end if;
  if not exists (select 1 from public."workspaces" where id = '44444444-4444-4444-8444-444444444444') then
    raise exception 'Mosaic Live workspace is missing after S3C removal';
  end if;
end $$;
