# Permissions and tenancy

## 11 roles

`super_admin, admin, pastor, technical_admin, secretariat, follow_up_unit,
department_leader, growth_group_leader, finance_admin, media_admin, general_admin`

`role` is a free-text column — the CHECK constraint was dropped. Validity is
enforced only in TypeScript and zod. A bad role reaches the database.

## 30 permission keys

```
view_members  manage_members
view_first_timers  manage_first_timers
view_follow_up  manage_follow_up
view_attendance  manage_attendance
view_member_health
view_growth_groups  manage_growth_groups
view_department_reports  submit_department_reports  review_department_reports
manage_secretariat_reports
view_meeting_minutes  manage_meeting_minutes
view_church_tasks  manage_church_tasks
view_forms  manage_forms  view_form_responses
manage_payment_qr
view_ai_insights
manage_admin_users
manage_settings
view_public_content  manage_public_content
view_ai_knowledge  manage_ai_knowledge
```

## The gate

```ts
export function hasPermission(role: AdminRole, permission: PermissionKey) {
  return role === "super_admin" || rolePermissions[role]?.includes(permission) || false;
}
```

`super_admin` is listed with every permission **and** short-circuits
unconditionally — so a key added to the union but forgotten in `allPermissions`
still resolves true for super_admin.

## collectionAccess — deny by default

Maps each collection to `{ view, manage }` permission keys.
`canViewCollection` / `canManageCollection` return **false for any collection not
in the map**.

> This is load-bearing. The check once read `if (permission && …)`, so a
> collection missing from the map skipped the gate entirely — which was the case
> for eleven of them, including events, departments and the AI knowledge base.
> Separately, `announcements` was in the `/api/records` zod enum but absent from
> this map, so every announcement save 403'd. Both bugs were the same map.

Mapped collections include: members, firstTimers, followUpActions,
attendanceSessions/Records, memberHealthSnapshots, growthGroups,
departmentReports, secretariatReportCycles, consolidatedReports, meetingMinutes,
churchTasks, customForms, customFormResponses, paymentQrSettings, settings,
admins, siteSections, events, departments, resources, bibleReadings, givingItems,
mediaAssets, messageTemplates, visitors, aiChatLogs, aiKnowledgeBase,
announcements, affirmations, businesses, messages.

## Route gating

Every admin route: `currentAdmin()` → 401 · `mustChangePassword` → 403 ·
permission → 403. There is no `middleware.ts`; each route gates itself.

`canManageRole()` = `hasPermission(role, "manage_admin_users")` — gates the Admin
Users tab and admin creation.

`redactForRole()` strips collections a role may not view from whole-database
responses.

## Member-specific rules

Enforced at the **data layer**, not just the UI, so no route can bypass them:

- **No admin creation.** Members self-register through `/membership/create`.
- **No hard delete.** Soft delete → Trash → purge. Purge filters
  `deleted_at is not null`, so a UI bug cannot destroy a live member.
- Health snapshots are derived, so they are purged with the member. Attendance
  records are **kept** — they carry their own name/phone snapshots and form a
  historical ledger.

## Tenancy

Every read filters `workspace_id`; every write stamps it. A row without it is
invisible and unreachable. `site_sections` additionally excludes `s3c:%` keys,
which belong to another app sharing the table.

## Session

`mosaic_admin` cookie · jose HS256 · 8h · httpOnly · sameSite strict · secure in
production. Payload: `id, email, displayName, role, mustChangePassword, exp`.

`currentAdmin()` re-reads the row every call, so role changes and deactivation
apply immediately. `secretKey()` throws in production if no
`SESSION_SECRET`/`AUTH_SECRET`/`NEXTAUTH_SECRET` is set; a dev fallback exists
only off-Vercel.

Login is rate-limited (`lib/rateLimit.ts`), as are all public write endpoints.
Passwords: bcryptjs, **12 rounds**.

## Adding a permission — checklist

1. Add the key to the `PermissionKey` union.
2. Add it to `allPermissions`.
3. Grant it to the roles that should have it in `rolePermissions`.
4. If it guards a collection, add the entry to `collectionAccess` — **without
   this the collection is denied to everyone including super_admin's UI paths
   that call `canViewCollection`**.
5. Gate the route.
6. Update this file.
