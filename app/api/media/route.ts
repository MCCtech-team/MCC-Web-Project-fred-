import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { requireAdminAccess } from "@/lib/adminGuard";
import { auditAdmin } from "@/lib/audit";
import { createMediaAsset, readDb } from "@/lib/store";
import { supabaseAdmin } from "@/lib/supabase";
import { canUploadMediaLinkedTo, canViewMediaLinkedTo, hasPermission } from "@/lib/permissions";
import { applyDepartmentReportOwnership, isDepartmentReportLink } from "@/lib/reportAccess";
import { checkRateLimitKey, limits } from "@/lib/rateLimit";
import { MOSAIC_WORKSPACE_ID } from "@/lib/tenant";
import { detectUpload, stripImageMetadata } from "@/lib/uploads";

const publicBucket = "mosaic-uploads";
const privateBucket = "mosaic-private-uploads";
const maxFileSize = 8 * 1024 * 1024;

function safeName(name: string) {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9.\-_]+/g, "-")
    .replace(/-+/g, "-")
    // A segment of "." or ".." is a path traversal marker, not a name. The
    // storage path is built by joining segments with "/", so it must never be
    // able to climb out of the workspace prefix.
    .replace(/\.{2,}/g, ".")
    .replace(/^\.+|\.+$/g, "")
    .slice(0, 120);
  return cleaned || "upload";
}

/** A display name safe to store and render: no control characters, bounded. */
function displayName(name: string) {
  return name.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 200) || "upload";
}

/**
 * Read a multipart body with a hard byte ceiling.
 *
 * `request.formData()` buffers however much the client sends. The
 * Content-Length precheck rejects the honest case, but a chunked upload omits
 * that header, so the only real bound is one enforced while reading. Returns
 * null when the ceiling is crossed.
 */
async function readMultipartCapped(request: Request, cap: number): Promise<FormData | null> {
  const contentType = request.headers.get("content-type") || "";
  if (!request.body) return new FormData();
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > cap) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const body = Buffer.concat(chunks);
  return new Response(body, { headers: { "content-type": contentType } }).formData();
}

async function prepareBucket(client: NonNullable<ReturnType<typeof supabaseAdmin>>, name: string, isPublic: boolean) {
  const existing = await client.storage.getBucket(name);
  if (!existing.error) {
    // A private bucket that was previously created public would defeat the
    // whole point; correct it rather than silently storing private files there.
    if (!isPublic && existing.data?.public) {
      const updated = await client.storage.updateBucket(name, { public: false });
      if (updated.error) return updated.error;
    }
    return null;
  }
  const created = await client.storage.createBucket(name, { public: isPublic });
  return created.error || null;
}

export async function GET() {
  // Authentication, not `view_public_content`: a role that may read a module
  // must be able to list that module's attachments. The per-asset filter below
  // is the authorization decision. Requiring the public-content permission here
  // locked the secretariat and follow-up unit out of their own uploads.
  const gate = await requireAdminAccess(undefined, "view the media library");
  if (gate.error) return gate.error;

  const db = await readDb();
  // Listing is filtered by what the asset is attached to. Holding
  // view_public_content is not permission to see an admin-only attachment on a
  // member record or a meeting minute.
  const media = db.mediaAssets.filter((asset) => canViewMediaLinkedTo(gate.admin.role, asset.linkedTable));
  await auditAdmin(gate.admin, "media.viewed", "mediaAssets", "library", { count: media.length });
  return NextResponse.json({ media });
}

export async function POST(request: Request) {
  // Authentication first; the module the file belongs to arrives in the body,
  // and the permission depends on it. The per-module write check runs below.
  const gate = await requireAdminAccess(undefined, "upload media");
  if (gate.error) return gate.error;

  // Per-account ceiling. Uploads write bytes to storage and a row to the
  // database; without this an authenticated account can loop 8 MB files.
  const limit = checkRateLimitKey("media-upload", gate.admin.id, limits.upload);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many uploads. Please wait a moment and try again." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter) } }
    );
  }

  const client = supabaseAdmin();
  if (!client) return NextResponse.json({ error: "Supabase Storage is required for media uploads." }, { status: 503 });

  // Reject an oversized multipart body before parsing it. The per-file check
  // below runs after FormData has already buffered the whole request, so a
  // client could make the server hold an arbitrarily large body and only then
  // be told the file is too big. Content-Length is absent on chunked uploads;
  // those still reach the post-parse check.
  const declaredLength = Number(request.headers.get("content-length") || "");
  const multipartAllowance = 256 * 1024;
  if (Number.isFinite(declaredLength) && declaredLength > maxFileSize + multipartAllowance) {
    return NextResponse.json({ error: "File is too large. Maximum size is 8MB." }, { status: 413 });
  }

  const contentType = request.headers.get("content-type") || "";
  if (!/^multipart\/form-data/i.test(contentType)) {
    return NextResponse.json({ error: "Upload a multipart form with a file field." }, { status: 400 });
  }
  // `FormData` parsing throws on a boundary-less or malformed body. That is a
  // bad request, not a server fault.
  let formData: FormData | null = null;
  try {
    formData = await readMultipartCapped(request, maxFileSize + multipartAllowance);
  } catch {
    return NextResponse.json({ error: "That upload could not be read." }, { status: 400 });
  }
  if (!formData) {
    return NextResponse.json({ error: "File is too large. Maximum size is 8MB." }, { status: 413 });
  }
  const file = formData.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose a file to upload." }, { status: 400 });
  if (file.size > maxFileSize) return NextResponse.json({ error: "File is too large. Maximum size is 8MB." }, { status: 400 });
  if (file.size === 0) return NextResponse.json({ error: "That file is empty." }, { status: 400 });

  const requestedVisibility = String(formData.get("visibility") || "admin_only");
  const visibility = requestedVisibility === "public" || requestedVisibility === "private" ? requestedVisibility : "admin_only";
  const linkedTable = safeName(String(formData.get("linkedTable") || "media-library"));
  const linkedRecordId = safeName(String(formData.get("linkedRecordId") || "new"));
  if (!canUploadMediaLinkedTo(gate.admin.role, linkedTable)) {
    return NextResponse.json({ error: "You cannot attach files to that module." }, { status: 403 });
  }
  // Deciding a file belongs to a module you may write is not permission to
  // publish it to the internet. The public bucket and its durable URL are the
  // public-content owner's decision.
  if (visibility === "public" && !hasPermission(gate.admin.role, "manage_public_content")) {
    return NextResponse.json({ error: "Only a role that manages public content can publish a file." }, { status: 403 });
  }
  // A department report has a per-record owner, so attaching to somebody else's
  // report is refused even though the caller may submit reports. "new" is the
  // placeholder used when the record does not exist yet.
  if (isDepartmentReportLink(linkedTable) && linkedRecordId !== "new") {
    const ownershipError = await applyDepartmentReportOwnership(gate.admin, "update", linkedRecordId, {});
    if (ownershipError) return NextResponse.json({ error: ownershipError }, { status: 403 });
  }

  const original = Buffer.from(await file.arrayBuffer());

  // The declared MIME is a hint; the bytes decide. An SVG or HTML document
  // sent as image/png matches no permitted signature and is refused here.
  const detected = detectUpload(original, file.name, file.type);
  if (!detected) {
    return NextResponse.json({ error: "Unsupported file type." }, { status: 400 });
  }

  const isPublic = visibility === "public";
  const bucket = isPublic ? publicBucket : privateBucket;
  const bucketError = await prepareBucket(client, bucket, isPublic);
  if (bucketError) {
    console.error(`[media] bucket preparation failed: ${bucketError.message}`);
    return NextResponse.json({ error: "Unable to prepare the Mosaic upload bucket." }, { status: 400 });
  }

  const content = stripImageMetadata(original, detected.mime);
  // The stored name is ours: a UUID and a type-derived extension. The original
  // filename is kept only as a display label, never in the storage path.
  const storagePath = `mosaic-live/${MOSAIC_WORKSPACE_ID}/${linkedTable}/${linkedRecordId}/${randomUUID()}.${detected.ext}`;

  const upload = await client.storage.from(bucket).upload(storagePath, content, {
    contentType: detected.mime,
    upsert: false
  });
  if (upload.error) {
    console.error(`[media] upload failed: ${upload.error.message}`);
    return NextResponse.json({ error: "Unable to upload file. Confirm the Supabase Storage bucket exists." }, { status: 400 });
  }

  // Public assets are meant to be embedded in public pages, so they get a
  // durable public URL. Everything else lives in a private bucket and is
  // reached through an authenticated route that mints a short-lived signed URL
  // on demand -- a stored signed URL would simply expire.
  let url = "";
  if (isPublic) {
    const { data } = client.storage.from(bucket).getPublicUrl(storagePath);
    url = data.publicUrl;
  } else {
    url = `/api/media/file?path=${encodeURIComponent(storagePath)}`;
  }

  const asset = await createMediaAsset({
    name: displayName(file.name),
    url,
    path: storagePath,
    contentType: detected.mime,
    size: content.length,
    visibility,
    linkedTable,
    linkedRecordId,
    uploadedBy: gate.admin.id
  });

  await auditAdmin(gate.admin, "media.uploaded", "mediaAssets", asset.id, {
    contentType: detected.mime,
    size: content.length,
    visibility
  });

  return NextResponse.json({ asset });
}
