-- Session invalidation counter for admin users.
--
-- lib/auth.ts embeds `ver` in the signed cookie and rejects a token whose `ver`
-- no longer matches this column. Changing a password, or an owner forcing a
-- sign-out, increments the counter and every older token stops working
-- immediately -- without needing to rotate JWT_SECRET (which would sign out
-- every user and is owner-only).
--
-- The application tolerates the column's absence (it detects the "column does
-- not exist" error and skips the increment), so applying this is safe before or
-- after deploy. Without it, a password change does not revoke existing sessions.
--
-- Idempotent: safe to run repeatedly.

alter table public."admin_users"
  add column if not exists token_version bigint not null default 0;

comment on column public."admin_users".token_version is
  'Incremented on password change or forced sign-out; JWT `ver` must match.';

-- Rollback:
--   alter table public."admin_users" drop column if exists token_version;
--
-- Rolling back lets previously issued tokens become valid again until they
-- expire (8 hours). Do not roll back while responding to a suspected compromise.
