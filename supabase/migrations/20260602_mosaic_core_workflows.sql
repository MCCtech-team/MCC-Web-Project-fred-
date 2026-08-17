create extension if not exists pgcrypto;

do $$
begin
  if to_regclass('public.attendance_sessions') is not null then
    alter table attendance_sessions add column if not exists service_type text;
    alter table attendance_sessions add column if not exists session_date date;
    alter table attendance_sessions add column if not exists starts_at timestamptz;
    alter table attendance_sessions add column if not exists ends_at timestamptz;
    alter table attendance_sessions add column if not exists qr_status text default 'active';
    alter table attendance_sessions add column if not exists display_on_homepage boolean default false;

    update attendance_sessions
    set
      service_type = coalesce(service_type, session_type, 'service'),
      session_date = coalesce(session_date, event_date),
      qr_status = case when is_active is false then 'inactive' else coalesce(qr_status, 'active') end
    where workspace_id = '44444444-4444-4444-8444-444444444444';

    create index if not exists idx_attendance_sessions_mosaic_home
      on attendance_sessions(workspace_id, display_on_homepage, qr_status);
  end if;

  if to_regclass('public.attendance_records') is not null then
    alter table attendance_records add column if not exists member_id uuid;
    alter table attendance_records add column if not exists first_timer_id uuid;
    alter table attendance_records add column if not exists profile_submission_id uuid;
    alter table attendance_records add column if not exists full_name text;
    alter table attendance_records add column if not exists phone text;
    alter table attendance_records add column if not exists email text;
    alter table attendance_records add column if not exists checked_in_at timestamptz default now();
    alter table attendance_records add column if not exists check_in_method text default 'qr';
    alter table attendance_records add column if not exists status text default 'present';
    alter table attendance_records add column if not exists updated_at timestamptz default now();

    update attendance_records
    set
      member_id = coalesce(member_id, case when person_type = 'member' and person_id is not null then person_id else null end),
      first_timer_id = coalesce(first_timer_id, case when person_type = 'first_timer' and person_id is not null then person_id else null end),
      full_name = coalesce(full_name, full_name_snapshot),
      phone = coalesce(phone, phone_snapshot),
      email = coalesce(email, email_snapshot),
      checked_in_at = coalesce(checked_in_at, scan_time, created_at),
      check_in_method = coalesce(check_in_method, source, 'qr'),
      status = coalesce(status, attendance_status, 'present')
    where workspace_id = '44444444-4444-4444-8444-444444444444';

    create unique index if not exists uniq_attendance_member_session
      on attendance_records(workspace_id, session_id, member_id)
      where member_id is not null and status = 'present';
    create unique index if not exists uniq_attendance_first_timer_session
      on attendance_records(workspace_id, session_id, first_timer_id)
      where first_timer_id is not null and status = 'present';
    create index if not exists idx_attendance_records_mosaic_session
      on attendance_records(workspace_id, session_id, checked_in_at);
  end if;

  if to_regclass('public.payment_qr_settings') is not null then
    alter table payment_qr_settings add column if not exists title text;
    alter table payment_qr_settings add column if not exists image_url text;
    alter table payment_qr_settings add column if not exists storage_path text;
    alter table payment_qr_settings add column if not exists display_on_homepage boolean default false;
    alter table payment_qr_settings add column if not exists status text default 'active';

    update payment_qr_settings
    set
      title = coalesce(title, label),
      image_url = coalesce(image_url, qr_image_url),
      status = coalesce(status, case when is_active is false then 'inactive' else 'active' end)
    where workspace_id = '44444444-4444-4444-8444-444444444444';
  end if;

  if to_regclass('public.media_assets') is not null then
    alter table media_assets add column if not exists file_name text;
    alter table media_assets add column if not exists file_size bigint default 0;
    alter table media_assets add column if not exists storage_path text;
    alter table media_assets add column if not exists visibility text default 'admin_only';
    alter table media_assets add column if not exists uploaded_at timestamptz default now();

    update media_assets
    set
      file_name = coalesce(file_name, title),
      storage_path = coalesce(storage_path, file_url),
      uploaded_at = coalesce(uploaded_at, created_at)
    where workspace_id = '44444444-4444-4444-8444-444444444444';
  end if;

  if to_regclass('public.events') is not null then
    alter table events add column if not exists event_type text;
    alter table events add column if not exists starts_at timestamptz;
    alter table events add column if not exists ends_at timestamptz;
    alter table events add column if not exists is_recurring boolean default false;
    alter table events add column if not exists recurrence_rule text;
    alter table events add column if not exists visibility text default 'public';
    alter table events add column if not exists status text default 'published';
    alter table events add column if not exists display_on_homepage boolean default false;

    update events
    set
      event_type = coalesce(event_type, category, 'service'),
      is_recurring = coalesce(is_recurring, recurrence is not null and recurrence <> 'none'),
      visibility = coalesce(visibility, case when is_public is false then 'private' else 'public' end),
      status = coalesce(status, case when is_public is false then 'draft' else 'published' end)
    where workspace_id = '44444444-4444-4444-8444-444444444444';

    create index if not exists idx_events_mosaic_public_calendar
      on events(workspace_id, visibility, status, event_date);
  end if;

  if to_regclass('public.members') is not null then
    alter table members add column if not exists profile_type text;
    alter table members add column if not exists possible_duplicate boolean default false;
  end if;
end $$;

create table if not exists mosaic_file_attachments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  workspace_id uuid not null,
  linked_table text not null,
  linked_record_id uuid,
  file_name text,
  file_type text,
  mime_type text,
  file_size bigint,
  storage_path text,
  public_url text,
  visibility text default 'admin_only',
  uploaded_by text,
  uploaded_at timestamptz default now(),
  status text default 'active'
);

create index if not exists idx_mosaic_file_attachments_workspace
  on mosaic_file_attachments(workspace_id, linked_table, linked_record_id);
