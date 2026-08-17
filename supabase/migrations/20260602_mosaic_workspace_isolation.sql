create extension if not exists pgcrypto;

-- Mosaic/S3C tenant constants for this migration.
-- Mosaic Live canonical tenant:
--   organization_id = 33333333-3333-4333-8333-333333333333
--   workspace_id    = 44444444-4444-4444-8444-444444444444
-- S3CSystems tenant preserved untouched:
--   organization_id = 11111111-1111-4111-8111-111111111111
--   workspace_id    = 22222222-2222-4222-8222-222222222222

create table if not exists organizations (
  id uuid primary key default gen_random_uuid(),
  name text,
  slug text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table organizations add column if not exists name text;
alter table organizations add column if not exists slug text;
alter table organizations add column if not exists created_at timestamptz default now();
alter table organizations add column if not exists updated_at timestamptz default now();

create table if not exists workspaces (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references organizations(id) on delete cascade,
  name text,
  slug text,
  workspace_type text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table workspaces add column if not exists organization_id uuid references organizations(id) on delete cascade;
alter table workspaces add column if not exists name text;
alter table workspaces add column if not exists slug text;
alter table workspaces add column if not exists app_context text default 'church_system';
alter table workspaces add column if not exists workspace_type text;
alter table workspaces add column if not exists created_at timestamptz default now();
alter table workspaces add column if not exists updated_at timestamptz default now();
alter table workspaces alter column app_context set default 'church_system';

insert into organizations (id, name, slug, created_at, updated_at)
values ('33333333-3333-4333-8333-333333333333', 'Mosaic Live', 'mosaic-live', now(), now())
on conflict (id) do update set name = excluded.name, slug = excluded.slug, updated_at = now();

insert into workspaces (id, organization_id, name, slug, app_context, workspace_type, created_at, updated_at)
values ('44444444-4444-4444-8444-444444444444', '33333333-3333-4333-8333-333333333333', 'Mosaic Live Church Workspace', 'church-assistant', 'church_system', 'church', now(), now())
on conflict (id) do update set organization_id = excluded.organization_id, name = excluded.name, slug = excluded.slug, app_context = excluded.app_context, workspace_type = excluded.workspace_type, updated_at = now();

-- Keep S3C tenant identity explicit without touching cf_ records.
insert into organizations (id, name, slug, created_at, updated_at)
values ('11111111-1111-4111-8111-111111111111', 'S3CSystems', 's3csystems', now(), now())
on conflict (id) do update set name = excluded.name, slug = excluded.slug, updated_at = now();

insert into workspaces (id, organization_id, name, slug, app_context, workspace_type, created_at, updated_at)
values ('22222222-2222-4222-8222-222222222222', '11111111-1111-4111-8111-111111111111', 'S3CSystems AI Help Desk Workspace', 's3csystems-help-desk', 'service_desk', 'ai_help_desk', now(), now())
on conflict (id) do update set organization_id = excluded.organization_id, name = excluded.name, slug = excluded.slug, app_context = excluded.app_context, workspace_type = excluded.workspace_type, updated_at = now();

-- Move legacy S3C helpdesk KB out of the shared ai_knowledge_base table.
create table if not exists cf_knowledge_base (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references organizations(id) on delete cascade,
  workspace_id uuid references workspaces(id) on delete cascade,
  app_context text default 'service_desk',
  question text not null,
  answer text not null,
  category text default 'general',
  keywords text,
  status text default 'published',
  is_active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table cf_knowledge_base enable row level security;
create index if not exists idx_cf_knowledge_base_workspace on cf_knowledge_base(workspace_id);

insert into cf_knowledge_base (id, organization_id, workspace_id, app_context, question, answer, category, keywords, status, is_active, created_at, updated_at)
select id, organization_id, workspace_id, coalesce(app_context, 'service_desk'), question, answer, category, keywords, coalesce(status, 'published'), is_active, created_at, updated_at
from ai_knowledge_base
where workspace_id = '22222222-2222-4222-8222-222222222222'
on conflict (id) do update set
  organization_id = excluded.organization_id,
  workspace_id = excluded.workspace_id,
  app_context = excluded.app_context,
  question = excluded.question,
  answer = excluded.answer,
  category = excluded.category,
  keywords = excluded.keywords,
  status = excluded.status,
  is_active = excluded.is_active,
  updated_at = now();

delete from ai_knowledge_base
where workspace_id = '22222222-2222-4222-8222-222222222222';

-- Add Mosaic tenant scope to church tables only. Never run this on cf_ tables.
do $$
declare
  tbl text;
  tables text[] := array[
    'admin_users',
    'site_sections',
    'events',
    'departments',
    'resources',
    'visitors',
    'message_templates',
    'bible_plan',
    'giving_items',
    'media_assets',
    'ai_chat_logs',
    'ai_knowledge_base',
    'members',
    'first_timers',
    'follow_up_actions',
    'attendance_sessions',
    'attendance_records',
    'member_health_snapshots',
    'growth_groups',
    'growth_group_attendance',
    'department_reports',
    'secretariat_report_cycles',
    'consolidated_reports',
    'meeting_minutes',
    'church_tasks',
    'custom_forms',
    'custom_form_responses',
    'payment_qr_settings',
    'communication_logs',
    'role_permissions'
  ];
begin
  foreach tbl in array tables loop
    if to_regclass('public.' || tbl) is not null then
      execute format('alter table %I add column if not exists organization_id uuid references organizations(id) on delete cascade', tbl);
      execute format('alter table %I add column if not exists workspace_id uuid references workspaces(id) on delete cascade', tbl);
      execute format('update %I set organization_id = $1, workspace_id = $2 where workspace_id is null or workspace_id <> $3', tbl)
        using '33333333-3333-4333-8333-333333333333'::uuid, '44444444-4444-4444-8444-444444444444'::uuid, '22222222-2222-4222-8222-222222222222'::uuid;
      execute format('create index if not exists %I on %I(workspace_id)', 'idx_' || tbl || '_workspace', tbl);
      execute format('alter table %I enable row level security', tbl);
    end if;
  end loop;
end $$;

-- Helpful public/content columns and dedupe supports.
do $$
begin
  if to_regclass('public.departments') is not null then
    alter table departments add column if not exists slug text;
    alter table departments add column if not exists status text default 'published';
    alter table departments add column if not exists is_active boolean default true;
    update departments
      set slug = coalesce(nullif(slug, ''), regexp_replace(lower(name), '[^a-z0-9]+', '-', 'g'))
      where workspace_id = '44444444-4444-4444-8444-444444444444';
    update departments set status = case when is_public = false then 'hidden' else coalesce(status, 'published') end
      where workspace_id = '44444444-4444-4444-8444-444444444444';
  end if;

  if to_regclass('public.ai_knowledge_base') is not null then
    alter table ai_knowledge_base add column if not exists approved_answer text;
    alter table ai_knowledge_base add column if not exists keywords text;
    alter table ai_knowledge_base add column if not exists status text default 'published';
    update ai_knowledge_base
      set approved_answer = coalesce(nullif(approved_answer, ''), answer),
          keywords = coalesce(nullif(keywords, ''), category),
          status = coalesce(status, case when is_active then 'published' else 'hidden' end)
      where workspace_id = '44444444-4444-4444-8444-444444444444';
  end if;

  if to_regclass('public.ai_chat_logs') is not null then
    alter table ai_chat_logs add column if not exists admin_response text;
    alter table ai_chat_logs add column if not exists updated_at timestamptz default now();
  end if;
end $$;

-- Archive duplicate Mosaic department names instead of deleting records.
do $$
begin
  if to_regclass('public.departments') is not null then
    with ranked as (
      select id, row_number() over (partition by workspace_id, lower(name) order by created_at nulls last, id) as rn
      from departments
      where workspace_id = '44444444-4444-4444-8444-444444444444'
    )
    update departments d
       set is_active = false,
           is_public = false,
           status = 'hidden',
           updated_at = now()
      from ranked r
     where d.id = r.id and r.rn > 1;
  end if;
end $$;

-- Seed/update approved Mosaic public content.
insert into site_sections (organization_id, workspace_id, section_key, title, subtitle, body, metadata, sort_order, is_public, updated_at)
values
('33333333-3333-4333-8333-333333333333','44444444-4444-4444-8444-444444444444','services','Service rhythm','Weekly worship and prayer rhythms','Sunday Bible Study 11:30 AM, Sunday Service 12:00 PM, Saturday Morning Glory 7:30 AM','{"sortOrder":2}'::jsonb,2,true,now()),
('33333333-3333-4333-8333-333333333333','44444444-4444-4444-8444-444444444444','visit_contact','Visit Mosaic Live','Yunyou Road, Changchun, Jilin Province','Mosaic Live meets at Yunyou Road Christian Church Living Water Hall — Northwest Gate, Yunyou Road, Caizhi Street, Changchun City, Jilin Province, China. Visitors can leave a note for service details, directions, prayer, or follow-up.','{"sortOrder":5}'::jsonb,5,true,now())
on conflict (section_key) do update set organization_id = excluded.organization_id, workspace_id = excluded.workspace_id, title = excluded.title, subtitle = excluded.subtitle, body = excluded.body, metadata = excluded.metadata, sort_order = excluded.sort_order, is_public = excluded.is_public, updated_at = now();

-- IDEMPOTENCE: the block below previously ended in a bare `on conflict do
-- nothing`. With no unique constraint on (workspace_id, name) there is nothing
-- to conflict *on*, so that clause suppressed nothing and every re-application
-- of this migration inserted another full copy of the seed. Applying it eight
-- times left 8 copies of each department (and of each knowledge-base entry
-- below), which is what produced the duplicate content cleaned up on 2026-08-13.
--
-- The guard is now an explicit `where not exists` on the natural key, which is
-- correct regardless of what constraints the shared database happens to carry.
insert into departments (organization_id, workspace_id, name, slug, leader, description, meeting_schedule, is_public, is_active, status, updated_at)
-- Columns are listed explicitly because a VALUES list yields text, and
-- INSERT ... SELECT does not coerce text into a uuid column the way
-- INSERT ... VALUES does.
select seed.organization_id::uuid, seed.workspace_id::uuid, seed.name, seed.slug, seed.leader,
       seed.description, seed.meeting_schedule, seed.is_public, seed.is_active, seed.status, seed.updated_at
from (values
('33333333-3333-4333-8333-333333333333','44444444-4444-4444-8444-444444444444','Choir','choir','Leader pending','Music and worship support for services and special gatherings.','Schedule pending',true,true,'published',now()),
('33333333-3333-4333-8333-333333333333','44444444-4444-4444-8444-444444444444','Ushering / Protocol','ushering-protocol','Leader pending','Welcoming, seating, order, and visitor guidance.','Schedule pending',true,true,'published',now()),
('33333333-3333-4333-8333-333333333333','44444444-4444-4444-8444-444444444444','Prayer Team','prayer-team','Leader pending','Prayer, intercession, and care support.','Schedule pending',true,true,'published',now()),
('33333333-3333-4333-8333-333333333333','44444444-4444-4444-8444-444444444444','Evangelism / Outreach','evangelism-outreach','Leader pending','Outreach, evangelism, and community connection.','Schedule pending',true,true,'published',now()),
('33333333-3333-4333-8333-333333333333','44444444-4444-4444-8444-444444444444','Media / Technical','media-technical','Leader pending','Sound, media, technical support, and digital operations.','Schedule pending',true,true,'published',now()),
('33333333-3333-4333-8333-333333333333','44444444-4444-4444-8444-444444444444','Welfare / Care','welfare-care','Leader pending','Practical care, welfare, and member support.','Schedule pending',true,true,'published',now()),
('33333333-3333-4333-8333-333333333333','44444444-4444-4444-8444-444444444444','Teaching / Bible Study','teaching-bible-study','Leader pending','Bible study, teaching, and discipleship support.','Schedule pending',true,true,'published',now()),
('33333333-3333-4333-8333-333333333333','44444444-4444-4444-8444-444444444444','Follow-Up Team','follow-up-team','Leader pending','First-timer, visitor, member care, and follow-up coordination.','Schedule pending',true,true,'published',now())
) as seed (organization_id, workspace_id, name, slug, leader, description, meeting_schedule, is_public, is_active, status, updated_at)
where not exists (
  -- seed.* comes from an untyped VALUES list, so the uuid comparison needs a cast.
  select 1 from departments d
  where d.workspace_id = seed.workspace_id::uuid and d.name = seed.name
);

-- Mosaic AI knowledge only: keep S3C sales/helpdesk KB scoped to S3C.
-- Same idempotence problem as departments above: guarded on the question text
-- rather than a bare `on conflict do nothing`.
insert into ai_knowledge_base (organization_id, workspace_id, category, question, answer, approved_answer, keywords, is_active, status, created_at, updated_at)
-- Explicit column list and uuid casts, for the same reason as departments above.
select seed.organization_id::uuid, seed.workspace_id::uuid, seed.category, seed.question, seed.answer,
       seed.approved_answer, seed.keywords, seed.is_active, seed.status, seed.created_at, seed.updated_at
from (values
('33333333-3333-4333-8333-333333333333','44444444-4444-4444-8444-444444444444','services','What time are Mosaic Live services?','Mosaic Live currently has Sunday Bible Study at 11:30 AM, Sunday Service at 12:00 PM, and Saturday Morning Glory at 7:30 AM at Yunyou Road, Changchun, Jilin Province.','Mosaic Live currently has Sunday Bible Study at 11:30 AM, Sunday Service at 12:00 PM, and Saturday Morning Glory at 7:30 AM at Yunyou Road, Changchun, Jilin Province.','service, sunday, bible study, morning glory, time, schedule',true,'published',now(),now()),
('33333333-3333-4333-8333-333333333333','44444444-4444-4444-8444-444444444444','visiting','Where is Mosaic Live located?','Mosaic Live meets at Yunyou Road Christian Church Living Water Hall — Northwest Gate, Yunyou Road, Caizhi Street, Changchun City, Jilin Province, China. If you are planning to visit, leave your contact details through the Visit page so the church team can follow up with confirmed directions.','Mosaic Live meets at Yunyou Road Christian Church Living Water Hall — Northwest Gate, Yunyou Road, Caizhi Street, Changchun City, Jilin Province, China. If you are planning to visit, leave your contact details through the Visit page so the church team can follow up with confirmed directions.','location, address, visit, directions, changchun, jilin',true,'published',now(),now()),
('33333333-3333-4333-8333-333333333333','44444444-4444-4444-8444-444444444444','departments','What departments can I join at Mosaic Live?','Mosaic Live has teams including Choir, Ushering / Protocol, Prayer Team, Evangelism / Outreach, Media / Technical, Welfare / Care, Teaching / Bible Study, and Follow-Up Team.','Mosaic Live has teams including Choir, Ushering / Protocol, Prayer Team, Evangelism / Outreach, Media / Technical, Welfare / Care, Teaching / Bible Study, and Follow-Up Team.','department, ministry, choir, media, ushering, prayer, welfare, follow-up, outreach',true,'published',now(),now()),
('33333333-3333-4333-8333-333333333333','44444444-4444-4444-8444-444444444444','prayer','How can I request prayer?','You can request prayer or follow-up through the Visit page. Your note is sent privately to the Mosaic Live admin team for care and follow-up.','You can request prayer or follow-up through the Visit page. Your note is sent privately to the Mosaic Live admin team for care and follow-up.','prayer, pray, request prayer, follow-up, care',true,'published',now(),now()),
('33333333-3333-4333-8333-333333333333','44444444-4444-4444-8444-444444444444','general','Can Mosaic Live AI help me build a website?','I am here to answer Mosaic Live church questions such as service times, visiting, departments, prayer, Bible plan, resources, and giving instructions. For technical or website-building requests, please contact the appropriate admin team.','I am here to answer Mosaic Live church questions such as service times, visiting, departments, prayer, Bible plan, resources, and giving instructions. For technical or website-building requests, please contact the appropriate admin team.','website, build, software, technical, church ai scope',true,'published',now(),now())
) as seed (organization_id, workspace_id, category, question, answer, approved_answer, keywords, is_active, status, created_at, updated_at)
where not exists (
  -- seed.* comes from an untyped VALUES list, so the uuid comparison needs a cast.
  select 1 from ai_knowledge_base k
  where k.workspace_id = seed.workspace_id::uuid and k.question = seed.question
);

-- Re-run department duplicate archival after seed inserts.
do $$
begin
  if to_regclass('public.departments') is not null then
    with ranked as (
      select id, row_number() over (partition by workspace_id, lower(name) order by created_at nulls last, id) as rn
      from departments
      where workspace_id = '44444444-4444-4444-8444-444444444444'
    )
    update departments d
       set is_active = false,
           is_public = false,
           status = 'hidden',
           updated_at = now()
      from ranked r
     where d.id = r.id and r.rn > 1;
  end if;
end $$;

-- Keep Mosaic AI knowledge active set unique by category/question.
do $$
begin
  if to_regclass('public.ai_knowledge_base') is not null then
    with ranked as (
      select id, row_number() over (partition by workspace_id, lower(coalesce(category, 'general')), lower(question) order by created_at nulls last, id) as rn
      from ai_knowledge_base
      where workspace_id = '44444444-4444-4444-8444-444444444444'
        and coalesce(is_active, true) = true
        and coalesce(status, 'published') = 'published'
    )
    update ai_knowledge_base kb
       set is_active = false,
           status = 'hidden',
           updated_at = now()
      from ranked r
     where kb.id = r.id and r.rn > 1;
  end if;
end $$;

-- Mosaic-scoped views. Security invoker keeps RLS semantics when supported by Postgres.
do $$
declare
  def record;
  view_sql text;
begin
  for def in select * from (values
    ('mosaic_admin_users','admin_users'),
    ('mosaic_site_sections','site_sections'),
    ('mosaic_members','members'),
    ('mosaic_first_timers','first_timers'),
    ('mosaic_follow_up_actions','follow_up_actions'),
    ('mosaic_attendance_sessions','attendance_sessions'),
    ('mosaic_attendance_records','attendance_records'),
    ('mosaic_member_health_snapshots','member_health_snapshots'),
    ('mosaic_growth_groups','growth_groups'),
    ('mosaic_growth_group_attendance','growth_group_attendance'),
    ('mosaic_department_reports','department_reports'),
    ('mosaic_secretariat_report_cycles','secretariat_report_cycles'),
    ('mosaic_consolidated_reports','consolidated_reports'),
    ('mosaic_meeting_minutes','meeting_minutes'),
    ('mosaic_church_tasks','church_tasks'),
    ('mosaic_custom_forms','custom_forms'),
    ('mosaic_custom_form_responses','custom_form_responses'),
    ('mosaic_payment_qr_settings','payment_qr_settings'),
    ('mosaic_communication_logs','communication_logs'),
    ('mosaic_role_permissions','role_permissions'),
    ('mosaic_departments','departments'),
    ('mosaic_events','events'),
    ('mosaic_resources','resources'),
    ('mosaic_visitors','visitors'),
    ('mosaic_bible_plan','bible_plan'),
    ('mosaic_giving_items','giving_items'),
    ('mosaic_message_templates','message_templates'),
    ('mosaic_media_assets','media_assets'),
    ('mosaic_ai_knowledge_base','ai_knowledge_base'),
    ('mosaic_ai_chat_logs','ai_chat_logs')
  ) as t(view_name, table_name) loop
    if to_regclass('public.' || def.table_name) is not null then
      view_sql := format('create or replace view %I with (security_invoker=true) as select * from %I where workspace_id = %L', def.view_name, def.table_name, '44444444-4444-4444-8444-444444444444');
      execute view_sql;
    end if;
  end loop;
end $$;

-- RLS policies: service-role server routes bypass RLS; anon/authenticated clients do not get broad private reads.
do $$
declare
  tbl text;
  public_tables text[] := array['site_sections','events','departments','resources','bible_plan','giving_items','message_templates','ai_knowledge_base'];
  insert_tables text[] := array['visitors','first_timers','members','attendance_records','custom_form_responses','ai_chat_logs'];
  all_tables text[] := array[
    'admin_users','site_sections','events','departments','resources','visitors','message_templates','bible_plan','giving_items','media_assets','ai_chat_logs','ai_knowledge_base','members','first_timers','follow_up_actions','attendance_sessions','attendance_records','member_health_snapshots','growth_groups','growth_group_attendance','department_reports','secretariat_report_cycles','consolidated_reports','meeting_minutes','church_tasks','custom_forms','custom_form_responses','payment_qr_settings','communication_logs','role_permissions'
  ];
begin
  foreach tbl in array all_tables loop
    if to_regclass('public.' || tbl) is not null then
      execute format('drop policy if exists %I on %I', 'mosaic_public_read_' || tbl, tbl);
      execute format('drop policy if exists %I on %I', 'mosaic_public_insert_' || tbl, tbl);
    end if;
  end loop;

  foreach tbl in array public_tables loop
    if to_regclass('public.' || tbl) is not null then
      execute format('create policy %I on %I for select using (workspace_id = %L)', 'mosaic_public_read_' || tbl, tbl, '44444444-4444-4444-8444-444444444444');
    end if;
  end loop;

  foreach tbl in array insert_tables loop
    if to_regclass('public.' || tbl) is not null then
      execute format('create policy %I on %I for insert with check (workspace_id = %L)', 'mosaic_public_insert_' || tbl, tbl, '44444444-4444-4444-8444-444444444444');
    end if;
  end loop;
end $$;
