# Admin Workflow

## Operations OS Updates

- Super admins see a **Church Operations** module launcher on the Overview page.
- Members submitted from the public site arrive with `membership_status=pending_review`; admins can edit and move them to `active`, `archived`, or another allowed status.
- First-timer QR forms are managed from **Forms** by creating a public active form with `formType=first_timer`.
- Attendance QR sessions are managed from **Attendance**. Active sessions can be exposed on the homepage through Settings.
- AI outputs are draft-only and must be reviewed by admins before use.
- Unknown public chatbot questions are saved in the AI Review Inbox with `needs_admin_review=true` and can be converted into knowledge-base entries.

## Access

Admins sign in through `/admin`. First login still requires password change when `must_change_password` is true.

## Existing Website Modules

The existing tabs remain:

- Overview
- Site Content
- Events
- Departments
- Bible Plan
- Resources
- Giving
- Visitors
- Message Templates
- Media Library
- AI Monitoring
- Admin Users
- Settings

## Church Operations Modules

The new operational tabs are role-gated:

- Members
- First-Timers
- Follow-Up
- Attendance
- Member Health
- Growth Groups
- Department Reports
- Secretariat Reports
- Meeting Minutes
- Tasks
- Forms
- Payment QR / Offering Flow
- AI Insights
- Role Permissions

Every save/delete action uses the protected `/api/records` route or a protected `/api/admin/*` route and must show loading, success, or failure feedback.

## Role Notes

- `super_admin`: everything
- `pastor`: most leadership workflows
- `technical_admin`: settings, admins, forms, AI visibility
- `follow_up_unit`: first-timers, follow-up, member health
- `secretariat`: reports, minutes, tasks
- `department_leader`: department reports and tasks
- `growth_group_leader`: group attendance and assigned member care
- `finance_admin`: payment QR settings
- `media_admin`: forms/media/public-content workflows
- `general_admin`: limited operational visibility

## Public QR Flows

- `/first-timer/[qrToken]`
- `/forms/first-timer/[qrToken]`
- `/attendance/[qrToken]`
- `/forms/[qrToken]`

Public submissions save through server API routes and do not expose private member data.
