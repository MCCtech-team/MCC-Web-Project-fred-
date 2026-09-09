-- Attendance kiosk: one permanent QR, rolling four-hour sessions, fuzzy search.
--
-- The church wanted a single printed code that never changes, and a check-in
-- page where someone types two letters of any part of their name and picks
-- themselves off a masked list. Three things in the database stood in the way.
--
-- 1. Search was a bare ILIKE '%term%' on members.full_name with no index. A
--    leading wildcard cannot use a btree index, so every keystroke from every
--    phone in the building was a sequential scan, and a typo ("Jonson") found
--    nothing at all. pg_trgm fixes both: the GIN index serves the leading
--    wildcard, and similarity() tolerates the typo.
--
-- 2. attendance_records_session_phone_unique keyed uniqueness on the phone
--    number. A husband and wife who share a number could not both be marked
--    present -- the second check-in failed with a constraint violation the
--    person on the door could do nothing about. Worse, the index is not
--    partial on status, so voiding a row did not free the slot: a mistaken
--    check-in permanently locked that number out of the gathering.
--    uniq_attendance_member_session and uniq_attendance_first_timer_session
--    (20260602_mosaic_core_workflows.sql) already enforce one row per PERSON
--    per gathering, and they are correctly partial on status = 'present'.
--    That is the constraint that was actually wanted, so the phone one goes.
--
-- 3. The dedupe check and the register's headcount both filter on
--    (session_id, status <> 'voided') and had no index for it.
--
-- Tenant: Mosaic is workspace 44444444-4444-4444-8444-444444444444, per
-- 20260602_mosaic_workspace_isolation.sql. Every read goes through the
-- service-role client, which bypasses RLS; the function below is scoped to
-- the workspace it is handed so it cannot be used to read across tenants.
--
-- Idempotent: safe to run repeatedly.
--
-- NOTE: the application works WITHOUT this migration. The search endpoint
-- falls back to the old ILIKE path when the function is absent, so the kiosk
-- ships before this file is pasted into the Supabase SQL editor. Applying it
-- makes search fast and typo-tolerant; nothing breaks until then.

create extension if not exists pg_trgm;

-- ---------------------------------------------------------------------------
-- Fuzzy name search
-- ---------------------------------------------------------------------------

-- Serves both halves of the query below: the leading-wildcard ILIKE and the
-- similarity() ranking. Members have one full_name column and no separate
-- first/middle/last, so "search by any part of the name" is trigram matching
-- inside that one string -- which is exactly what this index is for.
create index if not exists members_full_name_trgm_idx
  on public."members" using gin (full_name gin_trgm_ops);

-- Ranked, workspace-scoped name search for the check-in kiosk.
--
-- security definer so it can be granted narrowly, with search_path pinned --
-- an unpinned search_path on a definer function lets a caller who can create
-- a schema shadow the operators it uses.
--
-- It returns the phone because the caller masks it down to the last four
-- digits before anything reaches a browser (lib/mask.ts). Nothing from this
-- function is sent to a client unmasked.
create or replace function public.search_members_for_checkin(
  p_workspace uuid,
  p_query text,
  p_limit int default 8
)
returns table (id uuid, full_name text, phone text, score real)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    m.id,
    m.full_name,
    coalesce(m.phone, '') as phone,
    -- A substring hit is always the better answer, so it outranks any
    -- similarity score. Typing "joh" should put "John Doe" above "Josiah",
    -- which trigram similarity alone does not guarantee on short queries.
    greatest(
      similarity(m.full_name, p_query),
      case when m.full_name ilike '%' || p_query || '%' then 1.0 else 0.0 end
    )::real as score
  from public."members" m
  where m.workspace_id = p_workspace
    and m.deleted_at is null
    and m.full_name is not null
    and (
      m.full_name ilike '%' || p_query || '%'
      or similarity(m.full_name, p_query) > 0.2
    )
  order by score desc, m.full_name asc
  limit greatest(1, least(coalesce(p_limit, 8), 25));
$$;

-- ---------------------------------------------------------------------------
-- Attendance record constraints and indexes
-- ---------------------------------------------------------------------------

-- Reason 2 above. Dropped rather than made partial: person-level uniqueness
-- already covers the real duplicate, and no correct behaviour depends on two
-- different people sharing a phone being treated as one person.
drop index if exists public.attendance_records_session_phone_unique;
alter table public."attendance_records"
  drop constraint if exists attendance_records_session_phone_unique;

-- The dedupe lookup on check-in, and the register's headcount.
create index if not exists attendance_records_session_live_idx
  on public."attendance_records" (workspace_id, session_id, person_id)
  where attendance_status <> 'voided';

-- ---------------------------------------------------------------------------
-- Sessions
-- ---------------------------------------------------------------------------

-- openOrCreateSession() looks for "the gathering that is open right now" on
-- every kiosk check-in. attendance_sessions_open_idx
-- (20260814_attendance_lifecycle.sql) already indexes exactly that
-- (workspace_id, status, expires_at) where status = 'published', so there is
-- nothing to add here.

-- Marks the gatherings the kiosk opened by itself, so an admin can tell an
-- auto-opened window from one a person deliberately created. Stored in the
-- existing metadata jsonb rather than a new column -- this table already
-- carries six pairs of duplicated columns and does not need a seventh.
alter table public."attendance_sessions" add column if not exists metadata jsonb default '{}'::jsonb;
