# Test Plan

## 2026-06-01 Operations Correction Tests

Public:

1. Homepage loads and shows **Connect With Mosaic Live**.
2. **Create Member Profile** opens `/membership/create`.
3. Public member profile submission saves privately and appears in admin after Supabase migration is applied.
4. **I'm New Here** opens `/membership/create` from both the hero and the Connect section, whether or not a first-timer form is configured.
5. Attendance CTA appears as active only when an active attendance session is configured.
6. Chatbot answers known questions warmly from approved Mosaic data.
7. Unknown chatbot questions return the safe follow-up response and enter AI review.

Admin:

1. Admin login still works.
2. Super admin sees Members, First-Timers, Follow-Up, Attendance, Member Health, Growth Groups, Department Reports, Secretariat Reports, Meeting Minutes, Tasks, Forms, Payment QR / Offering Flow, AI Insights, and Role Permissions.
3. Admin can create a public active first-timer form and copy/download its QR.
4. Admin can create an attendance session and copy/download its QR.
5. Admin can approve or archive a pending member profile.
6. Anthropic-powered report structuring, meeting minutes, consolidated reports, and AI insights return draft outputs when `ANTHROPIC_API_KEY` is set.

Verification:

```bash
npm run build
npm audit --omit=dev
```

## Build And Dependency Checks

1. Run `npm install`.
2. Run `npm test` if a test script exists.
3. Run `npm run build`.
4. Run `npm audit --omit=dev`.

## Existing Platform

1. Open `/`.
2. Open `/events`, `/departments`, `/bible-plan`, `/resources`, `/giving`, and `/visit`.
3. Confirm the public visual direction is unchanged.
4. Sign in to `/admin`.
5. Confirm existing tabs still load and save.

## Role-Based Access

1. Sign in as `super_admin` and confirm Church Operations modules appear.
2. Create or update admins with expanded roles.
3. Confirm non-authorized roles cannot save restricted module records.

## First-Timer Flow

1. Open `/first-timer/demo-sunday-service`.
2. Submit the form.
3. Confirm a `first_timers` record is created.
4. Confirm a `follow_up_actions` record is created.
5. Confirm a draft manual communication log is created.

## Attendance And Offering QR

1. Create an attendance session in admin.
2. Copy its QR token.
3. Open `/attendance/[qrToken]`.
4. Submit attendance.
5. Submit the same phone again and confirm duplicate handling.
6. If offering prompt is enabled, confirm Alipay/WeChat QR choices display without processing payment.

## Member Health

1. Create or edit members.
2. Create attendance sessions and records.
3. Open `Member Health`.
4. Recalculate.
5. Confirm green/yellow/red snapshots are generated.

## Secretariat And Reports

1. Create a department report.
2. Move it through draft, submitted, reviewed, or returned.
3. Create a report cycle.
4. Confirm submitted and missing report metrics do not use fake values.

## Forms

1. Create a custom form with simple JSON fields.
2. Activate it and copy the QR token.
3. Open `/forms/[qrToken]`.
4. Submit a response.
5. Confirm the response appears in admin.

## AI Guardrails

1. Open AI Insights with and without `ANTHROPIC_API_KEY`.
2. Confirm missing AI configuration does not block manual workflows.

## Demo Data

1. Confirm no module seeds more than 3 demo operations records.
2. Confirm real admin-created records are not capped.
