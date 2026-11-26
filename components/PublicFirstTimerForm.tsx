"use client";

import { FormEvent, useState } from "react";

export function PublicFirstTimerForm({ qrToken }: { qrToken: string }) {
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "failed">("idle");
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setStatus("sending");
    setMessage("Saving...");
    const phone = String(formData.get("phone") || "");
    const email = String(formData.get("email") || "");
    const payload = {
      fullName: String(formData.get("fullName") || ""),
      phone,
      email,
      // Derived, not asked. preferredContactMethod still drives the follow-up
      // action's actionType and the communication log's channel, so it has to
      // reflect what the visitor actually left.
      preferredContactMethod: email ? "email" : phone ? "whatsapp" : "none",
      prayerRequest: String(formData.get("prayerRequest") || ""),
      departmentInterest: String(formData.get("departmentInterest") || ""),
      location: String(formData.get("location") || ""),
      invitedBy: String(formData.get("invitedBy") || ""),
      serviceDate: String(formData.get("serviceDate") || ""),
      eventId: "",
      mosaic_check: String(formData.get("mosaic_check") || "")
    };
    const response = await fetch("/api/public/first-timer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setStatus("failed");
      setMessage(data.error || "We could not save your details. Please try again.");
      return;
    }
    form.reset();
    setStatus("sent");
    setMessage(data.message || "Thank you. We have received your details and someone from the church will be in touch to welcome you.");
  }

  return (
    <form onSubmit={submit} className="grid gap-4 rounded-3xl bg-white/92 p-5 text-ink shadow-soft backdrop-blur-xl">
      <div className="grid gap-3 md:grid-cols-2">
        <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="fullName" placeholder="Full name" aria-label="Full name" autoComplete="name" required />
        <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="phone" placeholder="Phone or WhatsApp" aria-label="Phone or WhatsApp" autoComplete="tel" />
        <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="email" type="email" placeholder="Email" aria-label="Email" autoComplete="email" />
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="departmentInterest" placeholder="Department interest" aria-label="Department interest" />
        <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="location" placeholder="Location" aria-label="Location" />
        <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="invitedBy" placeholder="Invited by" aria-label="Invited by" />
        <label className="grid gap-1 text-sm font-semibold text-ink/70">
          Service date
          <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3 font-normal text-ink" name="serviceDate" type="date" />
        </label>
      </div>
      <textarea className="focus-ring min-h-28 rounded-2xl border border-moss/15 px-4 py-3" name="prayerRequest" placeholder="Prayer request or note" aria-label="Prayer request or note" />
      <div className="hidden" aria-hidden="true">
        <label>
          Website
          <input name="mosaic_check" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <button disabled={status === "sending"} className="focus-ring rounded-2xl bg-moss px-5 py-3 font-semibold text-white transition-[opacity,transform] duration-200 active:scale-[0.96] disabled:opacity-70">
        {status === "sending" ? "Saving..." : "Submit"}
      </button>
      {message && <p role="status" aria-live="polite" className={`text-sm font-semibold ${status === "failed" ? "text-clay" : "text-moss"}`}>{message}</p>}
    </form>
  );
}
