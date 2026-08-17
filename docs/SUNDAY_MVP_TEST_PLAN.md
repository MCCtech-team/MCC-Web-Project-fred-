# Sunday MVP Test Plan

## Homepage Test

1. Open the Vercel URL.
2. Confirm the church background and MCC logo load.
3. Confirm the hero keeps the current Mosaic Live design.
4. Confirm the AI pill says: `Ask about services, departments, or visiting Mosaic Live.`
5. Confirm no demo credentials or fake public business listings appear.

## Login Test

1. Open `/admin/login`.
2. Confirm the page says: `Authorized church administrators only. For access, contact CreaQ Technologies.`
3. Confirm demo credentials are not displayed.
4. Sign in with the bootstrap account only after Supabase env vars and schema are configured:
   - `creaqtech@gmail.com`
   - `0000`

## Forced Password Change Test

1. After first bootstrap login, confirm the app redirects to `/admin/change-password`.
2. Try opening `/admin`; it should redirect back to password change until the password is updated.
3. Change the password to a strong value.
4. Confirm the dashboard opens after the password change.

## Admin Creation Test

1. Open the `Admin Users` tab as `super_admin`.
2. Create a new admin with role `admin`.
3. Sign out.
4. Sign in as the new admin.
5. Confirm the new admin must change their temporary password.
6. Confirm non-super admins cannot deactivate admins or assign roles.

## Content Edit Test

1. Open `Site Content`.
2. Edit the Home/Hero body, CTA labels, CTA actions, or AI pill copy.
3. Save.
4. Refresh the public homepage.
5. Confirm the content change appears.

## Event Edit Test

1. Open `Events`.
2. Create a draft event.
3. Publish it.
4. Refresh the public homepage.
5. Confirm the event appears without unconfirmed stream/location claims.
6. Set recurrence to weekly/monthly/yearly and confirm it remains saved in the dashboard.

## Visitor Form Test

1. Open the public homepage.
2. Submit the Visit/Contact form.
3. Open the admin dashboard.
4. Confirm the visitor appears in the `Visitors` tab.
5. Add follow-up notes and mark the visitor as `contacted`, `followed_up`, then `closed`.
6. Copy a response template and confirm it copies safely.

## Media Upload Test

1. Open `Media Library`.
2. Upload a PNG/JPG/WebP image under 8MB.
3. Confirm the media card appears.
4. Copy the media URL.
5. Paste the URL into a section, department, resource, giving QR, or event image field.

## AI Monitoring Test

1. Ask the public AI chat a question.
2. Open `AI Monitoring`.
3. Confirm the user message, bot response, source, confidence, and routed flag appear.
4. Mark a routed item as answered.
5. Add a knowledge base answer, publish it, then ask a matching public question again.

## Vercel Deploy Test

1. Run `npm run build` locally.
2. Run `npm audit --omit=dev`.
3. Confirm Vercel has these env vars:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `SESSION_SECRET`
   - `ANTHROPIC_API_KEY`, `AI_PROVIDER=anthropic`, and `ANTHROPIC_MODEL=claude-3-5-haiku-latest` if AI responses should use the active provider
   - Supabase Storage bucket `mosaic-live-media`
4. Deploy to Vercel.
5. Confirm the deployment status is `Ready`.
6. Confirm `/`, `/admin/login`, `/admin/change-password`, and `/api/contact` do not crash.

## Persistence And Multi-Page Test

1. Sign in to `/admin` and open `Overview`.
2. Confirm the System Status panel reports Supabase configured, connected, and no required missing tables.
3. Submit the public form on `/visit`, confirm the fields clear, then confirm the visitor appears in `Visitors`.
4. Save and delete one temporary event, department, resource, giving item, message template, and knowledge base entry.
5. Refresh the admin dashboard after each save/delete and confirm the change persists.
6. Ask a known knowledge-base question and confirm the public chatbot answers from the approved answer.
7. Ask `I want to speak to church admin` and confirm an unread item appears in `AI Chat Review Inbox`.
8. Open `/events`, `/departments`, `/bible-plan`, `/resources`, `/giving`, and `/visit` directly on desktop and mobile.
9. Confirm the homepage is a featured overview, not the full one-page content dump.
10. Confirm menu hover is stable, the background parallax is subtle, and the AI pill auto-collapses only when idle.

## Admin Template Cleanup Test

1. Open the admin dashboard with Supabase connected and confirm real records are not hidden or capped.
2. Temporarily test fallback behavior in local development if Supabase env vars are unavailable.
3. Confirm `Site Content` starts with at most 5 default/template blocks.
4. Confirm `Events` starts with at most 5 default/template events.
5. Confirm `Departments` starts with at most 5 default/template departments.
6. Confirm `Bible Plan` starts with at most 5 default/template entries.
7. Confirm `Resources` starts with at most 5 default/template resources.
8. Confirm `Giving` starts with at most 5 default/template giving items.
9. Confirm `Visitors` does not show fake visitor submissions as real messages.
10. Confirm `Message Templates` starts with at most 5 default/template messages.
11. Confirm `AI Monitoring` knowledge entries start with at most 5 default/template answers.
12. Add a 6th real record manually in one admin section and save it.
13. Refresh the dashboard and confirm the manually created record persists.
14. Delete a test record, refresh, and confirm it stays deleted.
