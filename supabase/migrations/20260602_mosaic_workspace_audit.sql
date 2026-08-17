-- Mosaic Live tenant isolation audit queries.
-- Expected final results: no S3C workspace rows in Mosaic church tables, no Mosaic rows in cf_ tables,
-- no null workspace IDs in active Mosaic tables, and Mosaic AI knowledge contains only church content.

select 'members_wrong_s3c_workspace' as check_name, count(*) from members where workspace_id = '22222222-2222-4222-8222-222222222222'
union all select 'first_timers_wrong_s3c_workspace', count(*) from first_timers where workspace_id = '22222222-2222-4222-8222-222222222222'
union all select 'follow_up_actions_wrong_s3c_workspace', count(*) from follow_up_actions where workspace_id = '22222222-2222-4222-8222-222222222222'
union all select 'attendance_records_wrong_s3c_workspace', count(*) from attendance_records where workspace_id = '22222222-2222-4222-8222-222222222222'
union all select 'departments_wrong_s3c_workspace', count(*) from departments where workspace_id = '22222222-2222-4222-8222-222222222222'
union all select 'events_wrong_s3c_workspace', count(*) from events where workspace_id = '22222222-2222-4222-8222-222222222222'
union all select 'resources_wrong_s3c_workspace', count(*) from resources where workspace_id = '22222222-2222-4222-8222-222222222222'
union all select 'ai_chat_logs_wrong_s3c_workspace', count(*) from ai_chat_logs where workspace_id = '22222222-2222-4222-8222-222222222222';

select 'cf_conversations_mosaic_workspace' as check_name, count(*) from cf_conversations where workspace_id = '44444444-4444-4444-8444-444444444444'
union all select 'cf_leads_mosaic_workspace', count(*) from cf_leads where workspace_id = '44444444-4444-4444-8444-444444444444';

select 'admin_users_missing_workspace' as check_name, count(*) from admin_users where workspace_id is null
union all select 'site_sections_missing_workspace', count(*) from site_sections where workspace_id is null
union all select 'events_missing_workspace', count(*) from events where workspace_id is null
union all select 'departments_missing_workspace', count(*) from departments where workspace_id is null
union all select 'visitors_missing_workspace', count(*) from visitors where workspace_id is null
union all select 'ai_knowledge_base_missing_workspace', count(*) from ai_knowledge_base where workspace_id is null
union all select 'ai_chat_logs_missing_workspace', count(*) from ai_chat_logs where workspace_id is null
union all select 'members_missing_workspace', count(*) from members where workspace_id is null
union all select 'first_timers_missing_workspace', count(*) from first_timers where workspace_id is null;

select 'mosaic_ai_knowledge_entries' as check_name, count(*)
from ai_knowledge_base
where workspace_id = '44444444-4444-4444-8444-444444444444';

select 'mosaic_ai_s3c_terms' as check_name, count(*)
from ai_knowledge_base
where workspace_id = '44444444-4444-4444-8444-444444444444'
  and (
    lower(coalesce(category,'')) like '%s3c%'
    or lower(coalesce(answer,'')) like '%s3csystems%'
    or lower(coalesce(approved_answer,'')) like '%s3csystems%'
    or lower(coalesce(answer,'')) like '%software development%'
    or lower(coalesce(approved_answer,'')) like '%software development%'
  );

select 'mosaic_duplicate_active_departments' as check_name, count(*)
from (
  select lower(name), count(*)
  from departments
  where workspace_id = '44444444-4444-4444-8444-444444444444'
    and coalesce(is_active, true) = true
    and coalesce(is_public, true) = true
  group by lower(name)
  having count(*) > 1
) d;