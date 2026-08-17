# Admin System Setup

## Environment Variables

Set these in Vercel and in `.env.local` for local Supabase testing:

```text
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
SESSION_SECRET=
ANTHROPIC_API_KEY=
AI_PROVIDER=anthropic
ANTHROPIC_MODEL=claude-3-5-haiku-latest
```

`SUPABASE_SERVICE_ROLE_KEY` is server-only. Never expose it to browser code.

`SESSION_SECRET` signs the admin session cookie. Use a long random value in production.

## Default Bootstrap Admin

The server creates this admin if it does not exist:

```text
email: creaqtech@gmail.com
password: 0000
role: super_admin
must_change_password: true
```

The login page must not show these credentials publicly. The password is hashed with bcrypt before it is stored.

After first login, the admin is redirected to `/admin/change-password` and cannot access `/admin` until the password is changed.

## Supabase Storage

Create a public bucket:

```text
mosaic-live-media
```

The dashboard uploads approved images, QR images, and resource files to this bucket. The bucket must be public if those files are used on the public website.

## Health Endpoint

The admin-only endpoint `/api/health/supabase` verifies Supabase configuration without exposing secrets. It reports configured/connected status, required missing tables, required missing columns for critical flows, optional missing workflow columns, AI key presence, and `mosaic-live-media` bucket availability.

Use the `Overview` tab System Status panel during Sunday demo prep. If the endpoint reports required missing tables or columns, fix Supabase before testing admin saves. If it reports optional AI workflow columns, run the migration in the next section so knowledge-base keywords/status and AI admin responses persist fully.

## Required SQL Schema

Run this SQL in Supabase:

```sql
create extension if not exists pgcrypto;

create table if not exists admin_users (
    id uuid primary key default gen_random_uuid(),
    email text unique not null,
    password_hash text not null,
    display_name text,
    role text not null default 'admin',
    is_active boolean not null default true,
    must_change_password boolean not null default false,
    created_at timestamptz default now(),
    updated_at timestamptz default now()
);

create table if not exists site_sections (
    id uuid primary key default gen_random_uuid(),
    section_key text unique not null,
    title text,
    subtitle text,
    body text,
    metadata jsonb default '{}'::jsonb,
    sort_order int default 0,
    is_public boolean default true,
    updated_at timestamptz default now()
);

create table if not exists events (
    id uuid primary key default gen_random_uuid(),
    title text not null,
    description text,
    event_date date not null,
    event_time text,
    location text,
    category text default 'general',
    recurrence text default 'none',
    image_url text,
    is_public boolean default true,
    created_at timestamptz default now(),
    updated_at timestamptz default now()
);

create table if not exists departments (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    leader text,
    description text,
    meeting_schedule text,
    image_url text,
    is_public boolean default true,
    created_at timestamptz default now(),
    updated_at timestamptz default now()
);

create table if not exists bible_plan (
    id uuid primary key default gen_random_uuid(),
    title text not null,
    reading text not null,
    theme text,
    affirmation text,
    prayer_focus text,
    action_step text,
    is_public boolean default true,
    created_at timestamptz default now(),
    updated_at timestamptz default now()
);

create table if not exists resources (
    id uuid primary key default gen_random_uuid(),
    title text not null,
    description text,
    resource_type text default 'document',
    url text,
    file_url text,
    image_url text,
    access_level text default 'public',
    is_public boolean default true,
    created_at timestamptz default now(),
    updated_at timestamptz default now()
);

create table if not exists giving_items (
    id uuid primary key default gen_random_uuid(),
    title text not null,
    description text,
    instruction text,
    qr_url text,
    is_public boolean default true,
    created_at timestamptz default now(),
    updated_at timestamptz default now()
);

create table if not exists visitors (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    email text,
    phone text,
    inquiry_type text default 'visit',
    message text,
    source text default 'website',
    status text default 'new',
    follow_up_notes text,
    admin_response text,
    created_at timestamptz default now(),
    updated_at timestamptz default now()
);

create table if not exists message_templates (
    id uuid primary key default gen_random_uuid(),
    title text not null,
    channel text default 'whatsapp',
    category text default 'general',
    body text not null,
    created_at timestamptz default now(),
    updated_at timestamptz default now()
);

create table if not exists media_assets (
    id uuid primary key default gen_random_uuid(),
    title text,
    file_url text not null,
    file_type text,
    uploaded_by uuid,
    created_at timestamptz default now()
);

create table if not exists ai_chat_logs (
    id uuid primary key default gen_random_uuid(),
    visitor_name text,
    visitor_contact text,
    user_message text not null,
    bot_response text,
    status text default 'answered',
    needs_admin_review boolean default false,
    admin_notes text,
    admin_response text,
    created_at timestamptz default now(),
    updated_at timestamptz default now()
);

create table if not exists ai_knowledge_base (
    id uuid primary key default gen_random_uuid(),
    question text not null,
    answer text not null,
    category text default 'general',
    keywords text,
    is_active boolean default true,
    status text default 'published',
    created_at timestamptz default now(),
    updated_at timestamptz default now()
);
```

## If An Older Schema Already Exists

If the Supabase project has older versions of these tables, run the missing `alter table ... add column if not exists ...` statements for any columns from the schema above before deploying. `create table if not exists` will not add columns to existing tables.

For the current AI admin workflow, run these migration statements if the health endpoint reports optional missing columns:

```sql
alter table ai_chat_logs
add column if not exists admin_response text;

alter table ai_chat_logs
add column if not exists updated_at timestamptz default now();

alter table ai_knowledge_base
add column if not exists keywords text;

alter table ai_knowledge_base
add column if not exists status text default 'published';

alter table message_templates
add column if not exists status text default 'prepared';
```

## First Login

1. Deploy with the env vars above.
2. Open `/admin/login`.
3. Sign in with `creaqtech@gmail.com` / `0000`.
4. Change the password immediately.
5. Create named admin accounts from the `Admin Users` tab.

## Deployment Steps

1. Create or confirm the Supabase project.
2. Run the SQL schema above.
3. Create the `mosaic-live-media` public Storage bucket.
4. Add `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SESSION_SECRET`, `ANTHROPIC_API_KEY`, `AI_PROVIDER=anthropic`, and `ANTHROPIC_MODEL=claude-3-5-haiku-latest` to Vercel.
5. Deploy the Next.js app to Vercel.
6. Complete first-login password change.
7. Confirm public forms, admin edits, uploads, and AI logs work on the live URL.
