-- Append-only audit trail.
--
-- lib/audit.ts has written to `audit_events` since the security review, but the
-- table did not exist, so every write failed with a logged "relation does not
-- exist" and the trail was silently empty. This creates it.
--
-- Design notes:
--
-- * No policies and RLS enabled. The app reaches this table only through the
--   service-role client, and the service role bypasses RLS. Anon and
--   authenticated keys therefore see nothing, even if one leaks. `revoke` below
--   makes that explicit rather than relying on RLS alone.
--
-- * Append-only is enforced by trigger, not convention. An audit row that an
--   attacker (or a future careless route) can update or delete is not evidence.
--   The trigger rejects UPDATE and DELETE for every role, including service_role.
--   Retention is handled by the owner deliberately dropping/recreating the
--   trigger or archiving rows, not by the application.
--
-- * `subject_id` is text, not uuid: some subjects are settings keys or
--   composite identifiers, and a failed cast would lose the audit row.
--
-- * `detail` must contain ids and counts only. Never names, phones, emails or
--   free text -- redaction is the caller's job (lib/audit.ts documents it).
--
-- Idempotent: safe to run repeatedly.

create table if not exists public.audit_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  actor_id uuid null,
  actor_role text null,
  action text not null,
  subject_type text not null,
  subject_id text null,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.audit_events enable row level security;

revoke all on table public.audit_events from anon, authenticated;
revoke update, delete, truncate on table public.audit_events from public;

-- "What happened recently in this workspace", the admin-facing query.
create index if not exists audit_events_workspace_created_idx
  on public.audit_events (workspace_id, created_at desc);

-- "What happened to this member / this report".
create index if not exists audit_events_subject_idx
  on public.audit_events (subject_type, subject_id, created_at desc);

-- "What did this admin do".
create index if not exists audit_events_actor_idx
  on public.audit_events (actor_id, created_at desc);

create or replace function public.audit_events_append_only()
returns trigger
language plpgsql
as $$
begin
  raise exception 'audit_events is append-only: % is not permitted', tg_op
    using errcode = 'insufficient_privilege';
end;
$$;

drop trigger if exists audit_events_no_mutation on public.audit_events;
create trigger audit_events_no_mutation
  before update or delete on public.audit_events
  for each row execute function public.audit_events_append_only();

-- Rollback:
--   drop trigger if exists audit_events_no_mutation on public.audit_events;
--   drop function if exists public.audit_events_append_only();
--   drop table if exists public.audit_events;
--
-- Dropping the table does not break the app: lib/audit.ts fails open and logs
-- to the platform log instead.
