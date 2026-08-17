export const MOSAIC_ORGANIZATION_ID = "33333333-3333-4333-8333-333333333333";
export const MOSAIC_WORKSPACE_ID = "44444444-4444-4444-8444-444444444444";

// The S3CSystems tenant constants lived here while this database was shared with
// that app. Mosaic Live moved to its own Supabase project on 2026-08-08 and the
// S3C tables, views and tenant rows were removed on 2026-08-13
// (supabase/migrations/20260813_remove_s3c_tenant.sql), so they are gone.

export const MOSAIC_ORGANIZATION_SLUG = "mosaic-live";
export const MOSAIC_WORKSPACE_SLUG = "church-assistant";

export function withMosaicTenant<T extends Record<string, unknown>>(row: T) {
  return {
    ...row,
    organization_id: MOSAIC_ORGANIZATION_ID,
    workspace_id: MOSAIC_WORKSPACE_ID
  };
}
