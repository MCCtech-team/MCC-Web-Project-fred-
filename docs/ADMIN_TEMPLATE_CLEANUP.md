# Admin Template Cleanup

## What Changed

The admin dashboard fallback/template data has been reduced so no section starts with a long list of demo records.

Seed data lives in:

- `lib/seed.ts`
- `lib/store.ts`

`lib/seed.ts` now keeps the public fallback defaults intentionally small. `lib/store.ts` also trims and deduplicates default fallback records before they are shown in the admin dashboard.

## Default Record Limits

Each default/template/sample group is limited to at most 5 records:

- Site Content: max 5 default editable blocks
- Events: max 5 default events
- Departments: max 5 default departments
- Bible Plan: max 5 default readings
- Resources: max 5 default resources
- Giving: max 5 default giving items
- Visitors: 0 sample visitors by default
- Message Templates: max 5 default templates
- AI Knowledge Base: max 5 default knowledge entries
- Announcements or other seeded admin lists: max 5 defaults

## Admin-Created Records Are Not Capped

The 5-record limit applies only to default/template/sample records. It does not limit records created by church administrators.

Admins can still:

- add more than 5 records
- edit records
- delete records
- save records
- publish or unpublish records where supported

The fallback guard identifies built-in defaults by the local seed ID prefixes, such as `event-`, `dept-`, `resource-`, `qr-`, `read-`, `msg-`, and `kb-`. Custom records with normal UUIDs or other non-seed IDs remain available.

## Deduplication Rules

Local fallback data is deduplicated before display:

- Events: `id`, or `title + date + time`
- Departments: `id`, or `name`
- Resources: `id`, or `title`
- Giving: `id`, or `label`
- Bible Plan: `id`, or `title + readings`
- Knowledge Base: `id`, or `question`
- Message Templates: `id`, or `title`
- Site Content: `id`, or `section key`

This deduplication is for local/default fallback safety. Supabase data is not globally capped.

## Existing Supabase Demo Records

No Supabase records were deleted automatically. If the database already contains old demo/template rows, review them first and only remove records that are clearly not real church data.

Safe dry-run checks:

```sql
select id, section_key, title, updated_at
from site_sections
where section_key in (
  'church_rhythm',
  'bible_plan',
  'resources',
  'giving',
  'footer_platform',
  'ai_chat_intro'
)
order by section_key;

select id, name, email, message, created_at
from visitors
where email = 'friend@example.com'
   or name = 'New Friend';

select id, title, event_date, event_time, created_at
from events
order by created_at asc;

select id, name, leader, created_at
from departments
order by created_at asc;

select id, question, category, created_at
from ai_knowledge_base
order by created_at asc;
```

Optional cleanup pattern after manual review:

```sql
begin;

-- Example only. Replace IDs with reviewed demo/template row IDs.
-- delete from visitors where id in ('reviewed-demo-id');
-- delete from site_sections where id in ('reviewed-demo-id');

rollback;
```

Change `rollback` to `commit` only after confirming every selected row is definitely demo/template data.
