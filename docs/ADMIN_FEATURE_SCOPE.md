# Admin Feature Scope

## Included In This MVP

- Supabase-backed admin authentication with bcrypt-hashed passwords.
- Server-side bootstrap admin: `creaqtech@gmail.com` with temporary password `0000`.
- Forced first-login password change before dashboard access.
- Super admin tools for creating admins, assigning roles, and deactivating admins.
- Admin self-service password change.
- Protected admin pages and admin API routes.
- Editable public sections: hero, CTA buttons, service rhythm, church rhythm, events intro, departments intro, Bible Plan, Resources, Giving, Visit, footer, and AI chat copy.
- Events calendar management with create, edit, delete, publish/unpublish, date, time, location, category, recurrence, reminder notes, and image URL.
- Department management with create, edit, remove, leader, schedule, image URL, and publish/unpublish.
- Bible plan editing for title, reading text, monthly theme, weekly affirmation, prayer focus, action step, and publish/unpublish.
- Resource management with add, edit, delete, file/link URL, resource type, image URL, access level, and publish/unpublish.
- Giving management with add, edit, delete, QR image URL, external payment instructions, and no-payment-processing disclaimer.
- Visitor follow-up with persisted submissions, statuses, follow-up notes, and response template copy.
- Supabase Storage media library for images, QR assets, and resource files.
- AI chat monitoring with user message, bot response, confidence, source, routed flag, answered flag, and approved knowledge base entries.
- AI review workflow with unread/read/addressed/archived statuses, admin notes, admin response, and convert-to-knowledge-base action.
- Multi-page public structure for Events, Departments, Bible Plan, Resources, Giving, and Visit while keeping the homepage focused on featured content.
- Admin System Status panel for Supabase connectivity, storage bucket, AI key presence, missing tables, and recent save feedback.

## Out Of Scope For Sunday MVP

- Native payment processing.
- Automatic WhatsApp or Telegram sending.
- Email notification delivery for visitor follow-up.
- Full drag-and-drop page builder.
- Private member directory workflows.
- Recurrence expansion into generated future event instances.

## Production Risks To Review

- Supabase RLS policies should be reviewed before entering sensitive member data.
- `SUPABASE_SERVICE_ROLE_KEY` must remain server-only.
- Storage bucket visibility should be public only for assets intended for the website.
- AI responses should remain treated as assisted drafts and monitored by admins.
- Church leadership must confirm event dates, service location wording, giving instructions, and published resource content.
- If the health endpoint reports optional AI workflow columns missing, run the migration in `ADMIN_SYSTEM_SETUP.md` before relying on keyword/status/admin-response persistence.
- Email or SMS alerts are not included yet; the Sunday MVP surfaces alerts inside the admin dashboard.
