# Mosaic Live

Mosaic Live is a web-based church operations and engagement platform built from the CreaQ Technologies proposal.

## Run Locally

```bash
npm install
npm run dev -- -p 3000
```

Open `http://localhost:3000`.

## Admin Access

Authorized church administrators only. Configure access through environment variables before using the admin portal:

```bash
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
SESSION_SECRET=
OPENAI_API_KEY=
```

Run the Supabase schema in `docs/ADMIN_SYSTEM_SETUP.md`, then set `BOOTSTRAP_ADMIN_PASSWORD` before the first sign-in to create the bootstrap super admin account. There is no default password, and the first sign-in forces a password change.

## Current MVP

- Public church site with the AI assistant centered on the homepage
- Supabase-backed admin login, password change, and protected operations dashboard
- Events, departments, site content, resources, giving items, announcements, visitors, message templates, and Bible plan records
- Visitor contact form captured to Supabase when configured
- Supabase Storage media library for images, QR assets, and resource files
- AI chat logs and admin-managed knowledge responses
- Admin AI drafting endpoint and public church assistant endpoint
- OpenAI integration when `OPENAI_API_KEY` is present
- Local JSON-backed runtime fallback for development only when Supabase env vars are missing

## Deployment Notes

This project is shaped for Vercel as a Next.js app. Supabase is the primary persistence layer when `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are set. Local JSON is retained only as an emergency local-development fallback when Supabase env vars are missing.
