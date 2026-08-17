-- Restore security_invoker on every public view.
--
-- Why this is needed: the 2026-08-08 Supabase account move recreated all views
-- from pg_get_viewdef(), which does NOT emit view reloptions. Every view lost the
-- `with (security_invoker=true)` set by 20260602_mosaic_workspace_isolation.sql:304.
--
-- Without security_invoker a view executes as its OWNER (postgres). postgres owns
-- these tables, and a table owner bypasses RLS unless FORCE ROW LEVEL SECURITY is
-- set (it is not). anon holds SELECT on all 35 views, so anon could read every row
-- of every table through them - including members (name/phone/email/address) and
-- admin_users - even though the base tables' RLS correctly returned nothing.
--
-- Restoring security_invoker makes RLS evaluate as the *querying* role again, so
-- the policies created by the isolation migration take effect as designed:
--   public read  -> site_sections, events, departments, resources, bible_plan,
--                   giving_items, message_templates, ai_knowledge_base
--   insert only  -> visitors, first_timers, members, attendance_records,
--                   custom_form_responses, ai_chat_logs
--   no anon read -> everything else
--
-- Idempotent: safe to run repeatedly.

do $$
declare
  v record;
begin
  for v in
    select c.relname
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind = 'v'
    order by c.relname
  loop
    execute format('alter view public.%I set (security_invoker = true)', v.relname);
  end loop;
end $$;

-- Defense in depth. These mosaic_* views are admin-only surfaces and no
-- application code reads them (the apps query base tables with the service-role
-- key). Dropping the anon/authenticated grant means a future accidental loss of
-- security_invoker cannot re-expose them.
--
-- Deliberately NOT touching the cf_s3c_* views: those may be consumed by the
-- separate S3C/creaqsku app through its own anon key, and security_invoker
-- already restores their intended RLS behaviour.
do $$
declare
  v text;
  admin_views text[] := array[
    'mosaic_admin_users',
    'mosaic_members',
    'mosaic_visitors',
    'mosaic_first_timers',
    'mosaic_follow_up_actions',
    'mosaic_communication_logs',
    'mosaic_member_health_snapshots',
    'mosaic_role_permissions',
    'mosaic_custom_form_responses'
  ];
begin
  foreach v in array admin_views loop
    if to_regclass('public.' || v) is not null then
      execute format('revoke all on public.%I from "anon", "authenticated"', v);
    end if;
  end loop;
end $$;
