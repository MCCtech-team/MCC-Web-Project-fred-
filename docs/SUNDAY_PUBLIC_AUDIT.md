# Sunday Public Audit

Date: 2026-05-26

## Fixed Security Issues

- Removed public demo credential pairs from the admin login page.
- Removed demo admin credential pairs from `README.md`.
- Cleared demo admin values from `.env.example`.
- Replaced public demo credentials with Supabase-backed bootstrap admin authentication.
- Reduced public admin entry points to one footer link labeled `Admin Portal`.
- Removed the public top-nav Admin button and the hero menu Admin item.
- Removed the departments-section admin dashboard link from the public page.
- Kept the admin API routes protected by `currentAdmin()`.

## Removed Placeholder Content

- Removed the fake public member business listing `Faith Foods`.
- Removed all seeded public business listings from the Sunday public surface.
- Changed `June Bible Study Notes` to `Sample Bible Study Notes (Pending Approval)` and kept it in draft status so it does not appear as a real public resource.
- Replaced the public resources grid with a neutral `Resources pending approval` message when no approved resources exist.
- Removed public event location wording that claimed an online stream.
- Replaced technical Telegram/WhatsApp automation language with visitor-friendly church reminder wording.
- Replaced broad AI pill copy with: `Ask about services, departments, or visiting Mosaic Live.`

## Remaining Risks

- Visitor/contact submissions persist to Supabase when `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are configured.
- Admin dashboard edits require the Supabase schema and env vars before they should be treated as durable production data on Vercel.
- Media upload requires the `mosaic-live-media` Supabase Storage bucket.
- `ANTHROPIC_API_KEY` powers the active AI provider; without it, the AI assistant uses safe fallback/routing behavior.
- Event dates, service location names, QR/payment instructions, and ministry details still need final confirmation from Mosaic Christian Community leadership.
- No email notification pipeline is connected for visitor follow-up yet.
- The app still needs production access control review before real member/admin data is entered.

## Sunday Demo Checklist

- Confirm the public homepage loads on the Vercel review URL.
- Confirm the church background and MCC logo load.
- Confirm no demo credentials are visible on `/admin/login`.
- Confirm only one public admin entry point exists and it is labeled `Admin Portal`.
- Confirm the AI pill uses the safer services/departments/visiting copy.
- Confirm no fake business listing appears publicly.
- Confirm resources show pending approval unless real approved resources are added.
- Confirm event locations do not mention an online stream unless church leadership confirms streaming.
- Submit the visitor form once and confirm the visitor appears in the dashboard `Visitors` tab.
- Share the review URL with team members as a non-production Sunday preview.

## Deployment Env Vars Needed

Required for admin access and persistence:

```text
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
SESSION_SECRET=
```

Recommended for AI:

```text
ANTHROPIC_API_KEY=
AI_PROVIDER=anthropic
ANTHROPIC_MODEL=claude-3-5-haiku-latest
```

Run the SQL schema in `docs/ADMIN_SYSTEM_SETUP.md` and create the Storage bucket before using the bootstrap admin.
