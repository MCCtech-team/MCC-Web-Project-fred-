"use client";

import { FormEvent, useState } from "react";
import type { CustomForm } from "@/lib/types";

export function PublicCustomForm({ form }: { form: CustomForm }) {
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "failed">("idle");
  const [message, setMessage] = useState("");
  const fields = form.schemaJson.fields || [];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const currentForm = event.currentTarget;
    const formData = new FormData(currentForm);
    const responseJson: Record<string, string | string[]> = {};
    fields.forEach((field) => {
      const values = formData.getAll(field.field_key).map(String);
      responseJson[field.field_key] = field.field_type === "checkbox" ? values : values[0] || "";
    });
    setStatus("sending");
    setMessage("Saving...");
    const response = await fetch(`/api/public/forms/${form.qrToken}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        respondentName: String(formData.get("respondentName") || ""),
        respondentEmail: String(formData.get("respondentEmail") || ""),
        respondentPhone: String(formData.get("respondentPhone") || ""),
        responseJson,
        mosaic_check: String(formData.get("mosaic_check") || "")
      })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setStatus("failed");
      setMessage(data.error || "We could not submit the form. Please try again.");
      return;
    }
    currentForm.reset();
    setStatus("sent");
    setMessage(data.message || "Your response has been submitted.");
  }

  return (
    <form onSubmit={submit} className="grid gap-4 rounded-3xl bg-white/92 p-5 text-ink shadow-soft backdrop-blur-xl">
      <div className="grid gap-3 md:grid-cols-3">
        <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="respondentName" placeholder="Name" aria-label="Name" autoComplete="name" />
        <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="respondentEmail" type="email" placeholder="Email" aria-label="Email" autoComplete="email" />
        <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="respondentPhone" placeholder="Phone" aria-label="Phone" autoComplete="tel" />
      </div>
      {fields.map((field) => (
        <label key={field.field_key} className="grid gap-1 text-sm font-semibold text-ink/70">
          {field.label}
          {field.field_type === "textarea" ? (
            <textarea className="focus-ring min-h-24 rounded-2xl border border-moss/15 px-4 py-3 font-normal text-ink" name={field.field_key} required={field.required} />
          ) : field.field_type === "select" ? (
            <select className="focus-ring rounded-2xl border border-moss/15 px-4 py-3 font-normal text-ink" name={field.field_key} required={field.required}>
              <option value="">Select</option>
              {(field.options || []).map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
          ) : (
            <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3 font-normal text-ink" name={field.field_key} type={field.field_type === "phone" ? "tel" : field.field_type} required={field.required} />
          )}
        </label>
      ))}
      <div className="hidden" aria-hidden="true">
        <label>
          Website
          <input name="mosaic_check" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <button disabled={status === "sending"} className="focus-ring rounded-2xl bg-moss px-5 py-3 font-semibold text-white transition-[opacity,transform] duration-200 active:scale-[0.96] disabled:opacity-70">
        {status === "sending" ? "Saving..." : "Submit response"}
      </button>
      {message && <p role="status" aria-live="polite" className={`text-sm font-semibold ${status === "failed" ? "text-clay" : "text-moss"}`}>{message}</p>}
    </form>
  );
}
