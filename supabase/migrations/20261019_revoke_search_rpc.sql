-- Close EXECUTE on the check-in search RPC.
--
-- PostgreSQL grants EXECUTE on a new function to PUBLIC by default.
-- `search_members_for_checkin` is SECURITY DEFINER, accepts the workspace uuid
-- from the caller, and returns member names and phone numbers. It is safe today
-- only because the browser never holds a database key -- the app calls it with
-- the service-role client. The moment an anon or authenticated key exists (or
-- leaks), any holder could call it and read the register.
--
-- Revoking from PUBLIC, anon and authenticated leaves it callable by
-- service_role only, which is how the application uses it. The function is
-- still SECURITY DEFINER with a pinned search_path; that is required for the
-- service-role call in lib/store.ts and is not weakened by the grant change.
--
-- This file assumes 20260909_attendance_kiosk.sql has been applied. If the
-- function does not exist yet, every statement below is a no-op.
--
-- Idempotent: safe to run repeatedly.

revoke execute on function public.search_members_for_checkin(uuid, text, int)
  from public, anon, authenticated;

grant execute on function public.search_members_for_checkin(uuid, text, int)
  to service_role;

-- Verify after applying. Expect the anon/authenticated rows to show false (or
-- to be absent) and service_role to show true:
--
--   select grantee, privilege_type
--   from information_schema.routine_privileges
--   where routine_schema = 'public'
--     and routine_name = 'search_members_for_checkin'
--   order by grantee;
--
-- Rollback (restores the insecure default -- only for a deliberate rollback):
--   grant execute on function public.search_members_for_checkin(uuid, text, int)
--     to public;
