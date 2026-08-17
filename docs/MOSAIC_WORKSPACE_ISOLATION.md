# Mosaic Workspace Isolation

## Canonical IDs

- `MOSAIC_ORGANIZATION_ID`: `33333333-3333-4333-8333-333333333333`
- `MOSAIC_WORKSPACE_ID`: `44444444-4444-4444-8444-444444444444`
- `S3C_ORGANIZATION_ID`: `11111111-1111-4111-8111-111111111111`
- `S3C_WORKSPACE_ID`: `22222222-2222-4222-8222-222222222222`

## Boundary

Mosaic Live uses church tables only. S3CSystems uses `cf_` tables. Mosaic code must never query `cf_` tables, and S3C should not read Mosaic church tables.

## Migration Files

- `supabase/migrations/20260602_mosaic_workspace_isolation.sql`
- `supabase/migrations/20260602_mosaic_workspace_audit.sql`

## Code Boundary

Mosaic tenant constants live in `lib/tenant.ts`. Server-side store/auth code stamps writes and filters reads by `MOSAIC_WORKSPACE_ID`.

## Public Privacy Rule

Private member, first-timer, follow-up, attendance, AI logs, and form response records stay behind server-side API routes and admin auth. Public pages only render published Mosaic content.