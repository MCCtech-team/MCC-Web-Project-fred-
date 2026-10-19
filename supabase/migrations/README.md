# Database migrations

Supabase SQL migrations for Mosaic Live. There is no migration runner in this
repo: each file is pasted into the Supabase SQL editor for the Mosaic project,
in filename order, and the result is checked before moving on.

## Rules

- **One change per file, dated.** `YYYYMMDD_what_it_does.sql`. Never edit a file
  that has already been applied; add a new one.
- **Idempotent where possible.** `if not exists`, `create or replace`, and
  guarded `drop … if exists` so a re-run is harmless.
- **A rollback in the footer.** Every file ends with the statements that undo
  it. If a rollback would lose data, say so in the comment.
- **The app must survive the file not being applied**, unless the file says
  otherwise at the top. `lib/audit.ts` fails open; `lib/auth.ts` skips the
  `token_version` increment when the column is missing.

## Dry run

Migrations are plain SQL and the app has no local Postgres. Before applying to
the production project:

1. **Read the whole file.** Confirm every `drop` is guarded and every `create`
   is `if not exists` or `or replace`.
2. **Check what exists first**, in the SQL editor:

   ```sql
   -- functions and columns the file expects
   select proname, pg_get_function_identity_arguments(oid)
   from pg_proc where proname in ('search_members_for_checkin');

   select column_name from information_schema.columns
   where table_schema = 'public' and table_name = 'admin_users';

   select to_regclass('public.audit_events') as audit_events;
   ```

3. **Run inside a transaction where the statement allows it** (DDL is
   transactional in Postgres). Copy the file, wrap it, and roll back instead of
   committing:

   ```sql
   begin;
   -- paste migration body
   rollback;  -- or commit, once the output is correct
   ```

   `create extension` and concurrent index creation cannot run inside certain
   transaction blocks; `20260909_attendance_kiosk.sql` documents its own
   extension requirement.
4. **Take a backup first** (Supabase dashboard → Database → Backups) for any
   file that alters or drops an existing table or column.
5. Apply, then run the verification statement in the file's footer.

## Current files

| File | What it does | Backward compatible |
| --- | --- | --- |
| `20260602_mosaic_core_workflows.sql` | Core church tables | — |
| `20260602_mosaic_workspace_audit.sql` | Tenant-isolation audit queries | read-only |
| `20260602_mosaic_workspace_isolation.sql` | Workspace scoping and RLS | — |
| `20260808_members_soft_delete.sql` | `members.deleted_at` | yes |
| `20260808_restore_view_security_invoker.sql` | Views honour RLS | — |
| `20260813_remove_s3c_tenant.sql` | Remove the other tenant | — |
| `20260814_attendance_lifecycle.sql` | Session lifecycle | — |
| `20260814_attendance_status_values.sql` | Status check values | — |
| `20260814_drop_unused_public_policies.sql` | Remove dead policies | — |
| `20260818_content_collections.sql` | Public content tables | — |
| `20260909_attendance_kiosk.sql` | Trigram search, kiosk constraints | yes, falls back |
| `20261019_audit_events.sql` | Append-only audit table | yes, audit fails open |
| `20261019_admin_token_version.sql` | Session invalidation counter | yes, skipped when absent |
| `20261019_revoke_search_rpc.sql` | EXECUTE only for service_role | yes |

## Verification after applying the security files

```sql
-- audit_events exists, RLS on, and nobody but the service role can write
select relname, relrowsecurity from pg_class where relname = 'audit_events';

-- token_version present
select token_version from public."admin_users" limit 1;

-- RPC grants
select grantee, privilege_type
from information_schema.routine_privileges
where routine_schema = 'public' and routine_name = 'search_members_for_checkin'
order by grantee;
```

A correctly applied set shows `relrowsecurity = true`, a `token_version`
column, and no `anon`/`authenticated` grant on the RPC.
