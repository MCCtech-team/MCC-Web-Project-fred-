"use client";

import { ChangeEvent, useRef, useState } from "react";
import { Upload } from "lucide-react";

const acceptTypes = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/csv",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".pdf",
  ".doc",
  ".docx",
  ".csv",
  ".xls",
  ".xlsx"
].join(",");

export function UploadField({
  name,
  label,
  defaultValue = "",
  linkedTable,
  linkedRecordId,
  visibility = "admin_only"
}: {
  name: string;
  label: string;
  defaultValue?: string;
  linkedTable: string;
  linkedRecordId?: string;
  visibility?: "public" | "private" | "admin_only";
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(defaultValue);
  const [status, setStatus] = useState("");

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setStatus("Uploading...");
    const body = new FormData();
    body.set("file", file);
    body.set("visibility", visibility);
    body.set("linkedTable", linkedTable);
    if (linkedRecordId) body.set("linkedRecordId", linkedRecordId);

    const response = await fetch("/api/media", { method: "POST", body });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.asset?.url) {
      setStatus(data.error || "Upload failed.");
      return;
    }
    setValue(data.asset.url);
    setStatus("Uploaded. Save this record to attach it.");
  }

  return (
    <label className="mt-3 grid gap-1 text-sm font-semibold text-ink/70">
      {label}
      <input type="hidden" name={name} value={value} />
      <div className="grid gap-2 rounded-2xl border border-moss/15 bg-white p-3">
        {value ? (
          <a className="break-all text-xs font-semibold text-moss" href={value} target="_blank" rel="noreferrer">{value}</a>
        ) : (
          <p className="text-xs font-semibold text-ink/55">No file uploaded yet.</p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <input ref={inputRef} className="hidden" type="file" accept={acceptTypes} onChange={upload} />
          <button type="button" onClick={() => inputRef.current?.click()} className="focus-ring inline-flex min-h-10 items-center gap-2 rounded-2xl bg-ink px-4 py-2 text-sm font-bold text-white">
            <Upload size={15} aria-hidden="true" /> Upload file
          </button>
          {status && <span className="text-xs font-semibold text-ink/60">{status}</span>}
        </div>
      </div>
    </label>
  );
}
