import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { currentAdmin } from "@/lib/auth";
import { createMediaAsset, readDb } from "@/lib/store";
import { supabaseAdmin } from "@/lib/supabase";
import { MOSAIC_WORKSPACE_ID } from "@/lib/tenant";

const bucketName = "mosaic-uploads";
const allowedTypes = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/csv",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "image/jpg",
  "image/jpeg",
  "image/png",
  "image/webp"
]);
const maxFileSize = 8 * 1024 * 1024;

function safeName(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9.\-_]+/g, "-").replace(/-+/g, "-").slice(0, 120) || "upload";
}

export async function GET() {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: "Admin login required." }, { status: 401 });
  if (admin.mustChangePassword) return NextResponse.json({ error: "Change your password first." }, { status: 403 });

  const db = await readDb();
  return NextResponse.json({ media: db.mediaAssets });
}

export async function POST(request: Request) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: "Admin login required." }, { status: 401 });
  if (admin.mustChangePassword) return NextResponse.json({ error: "Change your password first." }, { status: 403 });

  const client = supabaseAdmin();
  if (!client) return NextResponse.json({ error: "Supabase Storage is required for media uploads." }, { status: 503 });

  const formData = await request.formData();
  const file = formData.get("file");
  const visibility = String(formData.get("visibility") || "admin_only");
  const linkedTable = safeName(String(formData.get("linkedTable") || "media-library"));
  const linkedRecordId = safeName(String(formData.get("linkedRecordId") || "new"));
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose a file to upload." }, { status: 400 });
  if (!allowedTypes.has(file.type)) return NextResponse.json({ error: "Unsupported file type." }, { status: 400 });
  if (file.size > maxFileSize) return NextResponse.json({ error: "File is too large. Maximum size is 8MB." }, { status: 400 });

  const storagePath = `mosaic-live/${MOSAIC_WORKSPACE_ID}/${linkedTable}/${linkedRecordId}/${randomUUID()}-${safeName(file.name)}`;
  const bucket = await client.storage.getBucket(bucketName);
  if (bucket.error) {
    const created = await client.storage.createBucket(bucketName, { public: true });
    if (created.error) return NextResponse.json({ error: "Unable to prepare the Mosaic upload bucket." }, { status: 400 });
  }
  const upload = await client.storage.from(bucketName).upload(storagePath, Buffer.from(await file.arrayBuffer()), {
    contentType: file.type,
    upsert: false
  });

  if (upload.error) {
    return NextResponse.json({ error: "Unable to upload file. Confirm the Supabase Storage bucket exists." }, { status: 400 });
  }

  const { data } = client.storage.from(bucketName).getPublicUrl(storagePath);
  const asset = await createMediaAsset({
    name: file.name,
    url: data.publicUrl,
    path: storagePath,
    contentType: file.type,
    size: file.size,
    visibility: visibility === "public" || visibility === "private" ? visibility : "admin_only",
    linkedTable,
    linkedRecordId,
    uploadedBy: admin.id
  });

  return NextResponse.json({ asset });
}
