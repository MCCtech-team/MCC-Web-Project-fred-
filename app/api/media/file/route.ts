import { NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/adminGuard";
import { auditAdmin } from "@/lib/audit";
import { canViewMediaLinkedTo } from "@/lib/permissions";
import { storagePathFromUrl } from "@/lib/mediaPath";
import { readDb } from "@/lib/store";
import { supabaseAdmin } from "@/lib/supabase";

const privateBucket = "mosaic-private-uploads";

/**
 * Authenticated access to a non-public media asset.
 *
 * Non-public uploads live in a private bucket. Rather than storing a signed
 * URL (which expires) in the database, the asset's stored URL points here and
 * this route mints a short-lived signed URL per request, after checking both
 * the session and that the requested path is a real, non-public asset. Without
 * the lookup, any admin could turn this into a signed-URL oracle for arbitrary
 * paths in the bucket.
 */
export async function GET(request: Request) {
  // Authentication only. The authorization decision is the per-asset module
  // check below: a role that may read a module may fetch that module's
  // attachments, and no other.
  const gate = await requireAdminAccess(undefined, "view this file");
  if (gate.error) return gate.error;

  const path = new URL(request.url).searchParams.get("path") || "";
  if (!path || path.length > 500) {
    return NextResponse.json({ ok: false, error: "File not found." }, { status: 404 });
  }

  const db = await readDb();
  // Rows without a storage_path store their URL instead. Decode it before
  // comparing, or a private asset can never be matched to the requested path.
  const asset = db.mediaAssets.find((item) => {
    const stored = item.path === path ? item.path : storagePathFromUrl(item.path || item.url).path;
    return stored === path && item.visibility !== "public";
  });
  // Missing and forbidden look identical on purpose: the path alone must not
  // tell a caller that an attachment exists on a module they cannot read.
  if (!asset || !canViewMediaLinkedTo(gate.admin.role, asset.linkedTable)) {
    return NextResponse.json({ ok: false, error: "File not found." }, { status: 404 });
  }

  const client = supabaseAdmin();
  if (!client) return NextResponse.json({ ok: false, error: "Storage is not configured." }, { status: 503 });

  const signed = await client.storage.from(privateBucket).createSignedUrl(path, 300);
  if (signed.error || !signed.data?.signedUrl) {
    console.error(`[media] signed URL failed: ${signed.error?.message || "unknown"}`);
    return NextResponse.json({ ok: false, error: "File is unavailable." }, { status: 404 });
  }

  await auditAdmin(gate.admin, "media.viewed", "mediaAssets", asset.id, { visibility: asset.visibility || "unknown" });
  return NextResponse.redirect(signed.data.signedUrl);
}
