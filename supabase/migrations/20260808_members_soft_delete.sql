-- Soft delete for members: admin "delete" moves a row to Trash instead of
-- destroying it. Restore clears the flag; permanent delete is a separate,
-- explicitly-confirmed action that can only ever touch an already-trashed row.
--
-- Why a dedicated column rather than membership_status = 'archived': 'archived'
-- is a real business status (see the members_membership_status_check constraint),
-- and lib/memberHealth.ts already treats it as a red health signal. Overwriting
-- it would destroy the member's actual status and make restore lossy.
--
-- Idempotent: safe to run repeatedly.

alter table public."members" add column if not exists deleted_at timestamptz;

-- Hot path: the admin list and metrics are always workspace-scoped and live-only.
create index if not exists members_workspace_live_idx
  on public."members" (workspace_id, full_name)
  where deleted_at is null;

-- Trash view: workspace-scoped, most recently deleted first.
create index if not exists members_workspace_trashed_idx
  on public."members" (workspace_id, deleted_at)
  where deleted_at is not null;

comment on column public."members".deleted_at is
  'Soft-delete timestamp. NULL = live member. Non-NULL = in admin Trash; excluded from every read path.';

-- Keep the workspace-scoped view in step with the new semantics so a trashed
-- member cannot resurface through it.
create or replace view public."mosaic_members" with (security_invoker=true) as
  select *
  from public."members"
  where workspace_id = '44444444-4444-4444-8444-444444444444'::uuid
    and deleted_at is null;
