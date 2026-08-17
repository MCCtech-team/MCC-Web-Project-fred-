-- Attendance: make the session lifecycle real.
--
-- The admin form has always let staff edit starts_at, ends_at, qr_status and
-- display_on_homepage, but none of those columns existed. Writes go through
-- mutateTableWithOptionalRetry, which drops columns Postgres rejects, so the
-- form reported "Saved successfully." and silently discarded them.
--
-- The consequence that mattered: app/attendance/check-in/page.tsx gates on
-- qr_status not being 'closed'/'expired', so there was no working way to close
-- a session, and with no end time nothing could expire on its own. A session
-- created in June was still accepting check-ins in August and logging them
-- against the June date.
--
-- Idempotent.

alter table public."attendance_sessions" add column if not exists starts_at timestamptz;
alter table public."attendance_sessions" add column if not exists ends_at timestamptz;
alter table public."attendance_sessions" add column if not exists published_at timestamptz;
alter table public."attendance_sessions" add column if not exists expires_at timestamptz;
-- Added WITHOUT a default on purpose. A default would stamp every pre-existing
-- row 'draft' before the backfill below could read is_active, and the backfill
-- would then skip them because 'draft' is a legal value. Null first, backfill,
-- then set the default for future inserts.
alter table public."attendance_sessions" add column if not exists status text;

-- draft     -> created, QR generated, not yet reachable by congregants
-- published -> live; the QR resolves and records check-ins
-- closed    -> finished, or auto-expired; the QR refuses new check-ins
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'attendance_sessions_status_check'
  ) then
    alter table public."attendance_sessions"
      add constraint attendance_sessions_status_check
      check (status in ('draft', 'published', 'closed'));
  end if;
end $$;

-- Backfill: rows that existed before this migration have a null status, so the
-- new gate inherits whatever is_active already said about them.
update public."attendance_sessions"
set status = case when is_active then 'published' else 'closed' end
where status is null;

-- Now that no row is null, new sessions start as drafts.
alter table public."attendance_sessions" alter column status set default 'draft';

-- Corrective, for databases where an earlier run of this migration added the
-- column WITH a 'draft' default and so skipped the backfill above. A session
-- that is inactive and was never published is closed, not a draft.
update public."attendance_sessions"
set status = 'closed'
where status = 'draft' and is_active = false and published_at is null;

-- A published session must expire. 24 hours from publish, per the church's
-- rule that a code should not outlive its gathering by more than a day.
update public."attendance_sessions"
set published_at = coalesce(published_at, created_at),
    expires_at = coalesce(expires_at, coalesce(created_at, now()) + interval '24 hours')
where status = 'published';

-- Check-in resolves a token to an open session on every scan; this is the
-- lookup that has to stay fast on a Sunday morning.
create index if not exists attendance_sessions_open_idx
  on public."attendance_sessions" (workspace_id, status, expires_at)
  where status = 'published';

-- Phase two: a per-member code so a congregant can identify themselves with
-- something that is not their (guessable, non-secret) phone number. Populated
-- and distributed later; unique where present so it can be relied on.
alter table public."members" add column if not exists member_code text;

create unique index if not exists members_member_code_unique
  on public."members" (member_code)
  where member_code is not null and member_code <> '';
