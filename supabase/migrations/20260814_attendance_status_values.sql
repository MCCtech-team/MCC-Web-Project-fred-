-- Widen two CHECK constraints on attendance_records to the values the
-- application has always used.
--
-- 1. attendance_status allowed only present/absent/late, but lib/types.ts
--    declares present/duplicate/pending_review/voided and the admin UI offers
--    them. Any save of one of the other three failed with a 23514 the staff
--    member would see as a generic error. Voiding a row -- the correction path
--    for the new register -- was impossible.
--
-- 2. person_type allowed only member/first_timer/visitor, but the public
--    check-in writes 'pending_profile' for the "create/update my profile"
--    option, so that whole path errored at the database.
--
-- Both changes are widening only: every existing row stays valid.

alter table public.attendance_records
  drop constraint if exists attendance_records_attendance_status_check;

alter table public.attendance_records
  add constraint attendance_records_attendance_status_check
  check (attendance_status = any (array['present', 'absent', 'late', 'duplicate', 'pending_review', 'voided']));

alter table public.attendance_records
  drop constraint if exists attendance_records_person_type_check;

alter table public.attendance_records
  add constraint attendance_records_person_type_check
  check (person_type = any (array['member', 'first_timer', 'visitor', 'pending_profile', 'manual']));
