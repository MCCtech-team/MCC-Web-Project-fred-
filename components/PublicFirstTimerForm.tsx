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
    const payload = {
      fullName: String(formData.get("fullName") || ""),
      phone: String(formData.get("phone") || ""),
      email: String(formData.get("email") || ""),
      preferredContactMethod: String(formData.get("preferredContactMethod") || "whatsapp"),
      prayerRequest: String(formData.get("prayerRequest") || ""),
      departmentInterest: String(formData.get("departmentInterest") || ""),
      location: String(formData.get("location") || ""),
      invitedBy: String(formData.get("invitedBy") || ""),
      serviceDate: String(formData.get("serviceDate") || ""),
      eventId: ""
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
        <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="fullName" placeholder="Full name" required />
        <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="phone" placeholder="Phone or WhatsApp" />
        <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="email" type="email" placeholder="Email" />
        <select className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="preferredContactMethod" defaultValue="whatsapp">
          <option value="whatsapp">WhatsApp</option>
          <option value="email">Email</option>
          <option value="phone">Phone</option>
          <option value="none">No follow-up</option>
        </select>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="departmentInterest" placeholder="Department interest" />
        <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="location" placeholder="Location" />
        <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="invitedBy" placeholder="Invited by" />
        <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="serviceDate" type="date" />
      </div>
      <textarea className="focus-ring min-h-28 rounded-2xl border border-moss/15 px-4 py-3" name="prayerRequest" placeholder="Prayer request or note" />
      <button disabled={status === "sending"} className="focus-ring rounded-2xl bg-moss px-5 py-3 font-semibold text-white transition-[opacity,transform] duration-200 active:scale-[0.96] disabled:opacity-70">
        {status === "sending" ? "Saving..." : "Submit"}
      </button>
      {message && <p className={`text-sm font-semibold ${status === "failed" ? "text-clay" : "text-moss"}`}>{message}</p>}
    </form>
  );
}
