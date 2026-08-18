-- Give the four phantom collections real tables.
--
-- lib/types.ts has always declared Business, Announcement, Affirmation and
-- MessageLog, and Database carries businesses/announcements/affirmations/
-- messages. None of them ever had a table. readDb hardcoded three of them to
-- [] (lib/store.ts) and the fourth was never added to the return object at all,
-- so it inherited [] from emptyDatabase().
--
-- The consequence that actually hurt: `announcements` is in the write schema at
-- app/api/records/route.ts, and the permission gate lets an admin through, but
-- writeDb has no upsert for it. Saving an announcement reported success and
-- discarded the record. app/page.tsx carries two comments recording tiles that
-- were deleted from the homepage because the collections behind them could
-- never render anything.
--
-- Column names follow the snake_case convention every other table in this
-- database uses, and the row mappers in lib/store.ts translate to the camelCase
-- the app types declare.
--
-- Tenant: Mosaic Live is workspace 44444444-4444-4444-8444-444444444444 (see
-- 20260602_mosaic_workspace_isolation.sql). Every read in this app goes through
-- the service-role client in lib/supabaseServer.ts, which bypasses RLS; RLS is
-- enabled anyway so the tables deny by default if an anon key is ever
-- introduced, matching the posture set by 20260814_drop_unused_public_policies.
--
-- Idempotent: safe to run repeatedly.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- announcements
-- ---------------------------------------------------------------------------
create table if not exists public."announcements" (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid,
  title text,
  body text,
  audience text default 'public',
  status text default 'draft',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table public."announcements" add column if not exists workspace_id uuid;
alter table public."announcements" add column if not exists title text;
alter table public."announcements" add column if not exists body text;
alter table public."announcements" add column if not exists audience text default 'public';
alter table public."announcements" add column if not exists status text default 'draft';
alter table public."announcements" add column if not exists created_at timestamptz default now();
alter table public."announcements" add column if not exists updated_at timestamptz default now();

alter table public."announcements" drop constraint if exists announcements_audience_check;
alter table public."announcements"
  add constraint announcements_audience_check
  check (audience = any (array['public', 'admins', 'department']));

-- PublishStatus in lib/types.ts. Kept in step with the other content tables.
alter table public."announcements" drop constraint if exists announcements_status_check;
alter table public."announcements"
  add constraint announcements_status_check
  check (status = any (array['draft', 'published', 'hidden']));

create index if not exists announcements_workspace_status_idx
  on public."announcements" (workspace_id, status, created_at desc);

-- ---------------------------------------------------------------------------
-- affirmations
--
-- Distinct from bible_plan.weekly_affirmation, which is one field on the
-- reading plan. This is the standalone weekly card the homepage used to show.
-- ---------------------------------------------------------------------------
create table if not exists public."affirmations" (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid,
  week text,
  theme text,
  scripture text,
  affirmation text,
  prayer_focus text,
  action text,
  status text default 'draft',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table public."affirmations" add column if not exists workspace_id uuid;
alter table public."affirmations" add column if not exists week text;
alter table public."affirmations" add column if not exists theme text;
alter table public."affirmations" add column if not exists scripture text;
alter table public."affirmations" add column if not exists affirmation text;
alter table public."affirmations" add column if not exists prayer_focus text;
alter table public."affirmations" add column if not exists action text;
alter table public."affirmations" add column if not exists status text default 'draft';
alter table public."affirmations" add column if not exists created_at timestamptz default now();
alter table public."affirmations" add column if not exists updated_at timestamptz default now();

alter table public."affirmations" drop constraint if exists affirmations_status_check;
alter table public."affirmations"
  add constraint affirmations_status_check
  check (status = any (array['draft', 'published', 'hidden']));

create index if not exists affirmations_workspace_status_idx
  on public."affirmations" (workspace_id, status, week desc);

-- ---------------------------------------------------------------------------
-- businesses
--
-- Member business directory. public_consent is separate from status on purpose:
-- an approved listing must still not appear publicly unless its owner agreed.
-- ---------------------------------------------------------------------------
create table if not exists public."businesses" (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid,
  name text,
  owner text,
  category text,
  contact text,
  description text,
  status text default 'pending',
  public_consent boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table public."businesses" add column if not exists workspace_id uuid;
alter table public."businesses" add column if not exists name text;
alter table public."businesses" add column if not exists owner text;
alter table public."businesses" add column if not exists category text;
alter table public."businesses" add column if not exists contact text;
alter table public."businesses" add column if not exists description text;
alter table public."businesses" add column if not exists status text default 'pending';
alter table public."businesses" add column if not exists public_consent boolean default false;
alter table public."businesses" add column if not exists created_at timestamptz default now();
alter table public."businesses" add column if not exists updated_at timestamptz default now();

alter table public."businesses" drop constraint if exists businesses_status_check;
alter table public."businesses"
  add constraint businesses_status_check
  check (status = any (array['pending', 'approved', 'rejected']));

create index if not exists businesses_workspace_status_idx
  on public."businesses" (workspace_id, status, name);

-- ---------------------------------------------------------------------------
-- messages
--
-- Outbound broadcast drafts. Mosaic Live does not send anything itself -- see
-- lib/ai.ts, which is instructed never to claim something was sent -- so
-- 'sent' here records that a human sent it elsewhere.
-- ---------------------------------------------------------------------------
create table if not exists public."messages" (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid,
  channel text default 'telegram',
  title text,
  body text,
  status text default 'draft',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table public."messages" add column if not exists workspace_id uuid;
alter table public."messages" add column if not exists channel text default 'telegram';
alter table public."messages" add column if not exists title text;
alter table public."messages" add column if not exists body text;
alter table public."messages" add column if not exists status text default 'draft';
alter table public."messages" add column if not exists created_at timestamptz default now();
alter table public."messages" add column if not exists updated_at timestamptz default now();

alter table public."messages" drop constraint if exists messages_channel_check;
alter table public."messages"
  add constraint messages_channel_check
  check (channel = any (array['telegram', 'whatsapp', 'email']));

alter table public."messages" drop constraint if exists messages_status_check;
alter table public."messages"
  add constraint messages_status_check
  check (status = any (array['draft', 'prepared', 'sent']));

create index if not exists messages_workspace_status_idx
  on public."messages" (workspace_id, status, created_at desc);

-- ---------------------------------------------------------------------------
-- Backfill the tenant and lock the tables down.
-- ---------------------------------------------------------------------------
do $$
declare
  mosaic_workspace constant uuid := '44444444-4444-4444-8444-444444444444';
  t text;
begin
  foreach t in array array['announcements', 'affirmations', 'businesses', 'messages']
  loop
    execute format('update public.%I set workspace_id = %L where workspace_id is null', t, mosaic_workspace);
    execute format('alter table public.%I alter column workspace_id set default %L', t, mosaic_workspace);
    -- Deny by default. The service-role client bypasses this; nothing else
    -- should reach these tables at all.
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

comment on table public."announcements" is
  'Church announcements. Had no table until 2026-08-18 despite being writable through /api/records, so saves were silently discarded.';
comment on table public."affirmations" is
  'Standalone weekly affirmation cards. Distinct from bible_plan.weekly_affirmation, which is one field on the reading plan.';
comment on table public."businesses" is
  'Member business directory. public_consent gates public display independently of approval status.';
comment on table public."messages" is
  'Outbound broadcast drafts. Mosaic Live never sends; ''sent'' records that a human sent it elsewhere.';
