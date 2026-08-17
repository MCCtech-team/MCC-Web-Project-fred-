# Supabase Schema

Run this after the existing Mosaic Live admin tables are present. These migrations add the CreaQChurch Operations OS modules without removing current public-site tables.

```sql
create extension if not exists pgcrypto;

create table if not exists members (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text,
  email text,
  gender text,
  address text,
  location text,
  department_id uuid,
  growth_group_id uuid,
  date_joined date,
  membership_status text default 'pending_review' check (membership_status in ('pending_review','active','inconsistent','relocated','graduated','inactive','transferred','archived')),
  baptism_status text,
  leadership_role text,
  service_unit text,
  emergency_contact text,
  notes text,
  is_public boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  -- Soft delete: non-null means the member sits in the admin Trash and is
  -- filtered out of every read path. See 20260808_members_soft_delete.sql.
  deleted_at timestamptz
);

create table if not exists first_timers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text,
  email text,
  preferred_contact_method text default 'whatsapp' check (preferred_contact_method in ('whatsapp','email','phone','none')),
  prayer_request text,
  department_interest text,
  location text,
  invited_by text,
  event_id uuid,
  service_date date,
  follow_up_status text default 'new' check (follow_up_status in ('new','contacted','invited_again','joined','inactive','closed')),
  assigned_to uuid,
  follow_up_notes text,
  converted_member_id uuid,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists follow_up_actions (
  id uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('first_timer','member','growth_group_member')),
  target_id uuid not null,
  assigned_to uuid,
  action_type text check (action_type in ('call','whatsapp','email','visit','prayer','admin_note')),
  message text,
  outcome text,
  next_follow_up_date date,
  status text default 'pending' check (status in ('pending','completed','overdue','cancelled')),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists attendance_sessions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  session_type text default 'service' check (session_type in ('sunday_service','bible_study','prayer_meeting','growth_group','department_meeting','special_event','service')),
  event_date date not null,
  start_time text,
  location text,
  qr_token text unique,
  is_active boolean default true,
  enable_offering_prompt boolean default false,
  created_by uuid,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists attendance_records (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  person_type text not null check (person_type in ('member','first_timer','visitor')),
  person_id uuid,
  full_name_snapshot text,
  phone_snapshot text,
  email_snapshot text,
  scan_time timestamptz default now(),
  attendance_status text default 'present' check (attendance_status in ('present','absent','late')),
  source text default 'qr' check (source in ('qr','manual','import')),
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz default now()
);

create unique index if not exists attendance_records_session_person_unique
on attendance_records (session_id, person_type, person_id)
where person_id is not null;

create unique index if not exists attendance_records_session_phone_unique
on attendance_records (session_id, phone_snapshot)
where phone_snapshot is not null and phone_snapshot <> '';

create table if not exists member_health_snapshots (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null,
  period_start date,
  period_end date,
  attendance_count int default 0,
  expected_attendance_count int default 0,
  missed_count int default 0,
  health_status text default 'green' check (health_status in ('green','yellow','red')),
  reason text,
  generated_at timestamptz default now()
);

create table if not exists growth_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  leader_id uuid,
  meeting_day text,
  meeting_time text,
  location text,
  description text,
  is_active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists growth_group_attendance (
  id uuid primary key default gen_random_uuid(),
  growth_group_id uuid not null,
  member_id uuid not null,
  meeting_date date not null,
  attendance_status text default 'present' check (attendance_status in ('present','absent','late')),
  notes text,
  created_at timestamptz default now()
);

create table if not exists department_reports (
  id uuid primary key default gen_random_uuid(),
  department_id uuid,
  department_name text,
  reporting_month text not null,
  submitted_by uuid,
  activities_completed text,
  attendance_participation text,
  achievements text,
  challenges text,
  testimonies text,
  needs_support text,
  plans_next_month text,
  tasks_completed text,
  pending_tasks text,
  raw_voice_transcript text,
  ai_structured_summary text,
  status text default 'draft' check (status in ('not_submitted','draft','submitted','reviewed','returned')),
  submitted_at timestamptz,
  reviewed_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists secretariat_report_cycles (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  reporting_month text not null,
  due_date date,
  status text default 'open' check (status in ('open','closed','archived')),
  created_by uuid,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists consolidated_reports (
  id uuid primary key default gen_random_uuid(),
  report_cycle_id uuid,
  title text,
  period_start date,
  period_end date,
  summary text,
  department_comparison_json jsonb default '{}'::jsonb,
  insights text,
  recommendations text,
  generated_by uuid,
  created_at timestamptz default now()
);

create table if not exists meeting_minutes (
  id uuid primary key default gen_random_uuid(),
  meeting_title text not null,
  meeting_type text,
  meeting_date date not null,
  attendees text,
  agenda text,
  discussions text,
  resolutions text,
  action_items text,
  raw_transcript text,
  ai_generated_minutes text,
  status text default 'draft' check (status in ('draft','reviewed','approved','archived')),
  created_by uuid,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists church_tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  source_type text check (source_type in ('meeting','department_report','manual')),
  source_id uuid,
  assigned_to uuid,
  assigned_department_id uuid,
  priority text default 'normal' check (priority in ('low','normal','high','urgent')),
  due_date date,
  status text default 'pending' check (status in ('pending','in_progress','completed','overdue','cancelled')),
  completion_notes text,
  created_by uuid,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists custom_forms (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  form_type text check (form_type in ('membership','first_timer','event_registration','questionnaire','seminar','magazine','department_application','volunteer','prayer_request','testimony','custom')),
  owner_department_id uuid,
  created_by uuid,
  schema_json jsonb not null default '{}'::jsonb,
  qr_token text unique,
  status text default 'draft' check (status in ('draft','active','closed','archived')),
  visibility text default 'public' check (visibility in ('public','private','internal')),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists custom_form_responses (
  id uuid primary key default gen_random_uuid(),
  form_id uuid not null,
  respondent_name text,
  respondent_email text,
  respondent_phone text,
  response_json jsonb not null default '{}'::jsonb,
  submitted_at timestamptz default now()
);

create table if not exists payment_qr_settings (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  payment_method text not null check (payment_method in ('alipay','wechat','other')),
  qr_image_url text,
  instructions text,
  is_active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists communication_logs (
  id uuid primary key default gen_random_uuid(),
  target_type text,
  target_id uuid,
  channel text check (channel in ('email','whatsapp_manual','whatsapp_api','sms','phone')),
  message text,
  status text default 'draft' check (status in ('draft','sent','failed','copied')),
  sent_by uuid,
  sent_at timestamptz,
  created_at timestamptz default now()
);

create table if not exists role_permissions (
  id uuid primary key default gen_random_uuid(),
  role_name text not null,
  permission_key text not null,
  is_allowed boolean default true,
  created_at timestamptz default now(),
  unique (role_name, permission_key)
);

alter table admin_users
drop constraint if exists admin_users_role_check;

alter table members
drop constraint if exists members_membership_status_check;

alter table members
add constraint members_membership_status_check
check (membership_status in ('pending_review','active','inconsistent','relocated','graduated','inactive','transferred','archived'));

alter table members
alter column membership_status set default 'pending_review';

alter table members add column if not exists gender text;
alter table members add column if not exists address text;
alter table members add column if not exists location text;
alter table members add column if not exists department_id uuid;
alter table members add column if not exists growth_group_id uuid;
alter table members add column if not exists baptism_status text;
alter table members add column if not exists leadership_role text;
alter table members add column if not exists service_unit text;
alter table members add column if not exists emergency_contact text;
alter table members add column if not exists notes text;
alter table members add column if not exists is_public boolean default false;

alter table ai_chat_logs add column if not exists admin_response text;
alter table ai_chat_logs add column if not exists updated_at timestamptz default now();
alter table ai_knowledge_base add column if not exists keywords text;
alter table ai_knowledge_base add column if not exists status text default 'published';
```

## Storage Bucket

Keep using the existing public bucket:

- `mosaic-live-media`

## Environment Variables

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SESSION_SECRET`
- `ANTHROPIC_API_KEY`
- `AI_PROVIDER=anthropic`
- `ANTHROPIC_MODEL=claude-3-5-haiku-latest`
- `GEMINI_API_KEY` reserved for future Google/Gemini provider
- `GEMINI_MODEL=gemini-2.5-flash`
- `GOOGLE_API_KEY` reserved for future Google integrations
