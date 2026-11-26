"use client";

import { FormEvent, useState } from "react";

export function PublicMemberProfileForm() {
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "failed">("idle");
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setStatus("sending");
    setMessage("Saving...");

    const payload = {
      profileType: String(formData.get("profileType") || "new_member"),
      fullName: String(formData.get("fullName") || ""),
      phone: String(formData.get("phone") || ""),
      whatsapp: String(formData.get("whatsapp") || ""),
      email: String(formData.get("email") || ""),
      gender: String(formData.get("gender") || ""),
      address: String(formData.get("address") || ""),
      departmentInterest: String(formData.get("departmentInterest") || ""),
      growthGroupInterest: String(formData.get("growthGroupInterest") || ""),
      baptismStatus: String(formData.get("baptismStatus") || ""),
      notes: String(formData.get("notes") || ""),
      mosaic_check: String(formData.get("mosaic_check") || "")
    };

    const response = await fetch("/api/public/membership", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setStatus("failed");
      setMessage(data.error || "We could not save your profile. Please try again.");
      return;
    }

    form.reset();
    setStatus("sent");
    setMessage(data.message || "Thank you. We have received your details and someone from the church will be in touch to welcome you.");
  }

  return (
    <form onSubmit={submit} className="grid gap-4 rounded-3xl bg-white/92 p-5 text-ink shadow-soft backdrop-blur-xl">
      <div className="grid gap-3 md:grid-cols-2">
        <select className="focus-ring rounded-2xl border border-moss/15 px-4 py-3 md:col-span-2" name="profileType" aria-label="Your connection to Mosaic" defaultValue="new_member">
          <option value="existing_member">I&rsquo;m already a member</option>
          <option value="first_timer">I&rsquo;m visiting for the first time</option>
          <option value="visitor">I&rsquo;ve visited Mosaic before</option>
          <option value="new_member">I&rsquo;d like to become a member</option>
        </select>
        <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="fullName" placeholder="Full name" aria-label="Full name" autoComplete="name" required />
        {/* Two fields, not one. They are often different numbers here, and a
            single "Phone or WhatsApp" box made the follow-up team guess which
            one they had been given. */}
        <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="Phone number" aria-label="Phone number" />
        <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="whatsapp" type="tel" inputMode="tel" placeholder="WhatsApp number" aria-label="WhatsApp number" />
        <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="email" type="email" placeholder="Email" aria-label="Email" autoComplete="email" />
        <select className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="gender" aria-label="Gender" defaultValue="">
          <option value="">Gender</option>
          <option value="female">Female</option>
          <option value="male">Male</option>
          <option value="prefer_not_to_say">Prefer not to answer</option>
        </select>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="address" placeholder="Address" aria-label="Address" autoComplete="street-address" />
        <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="departmentInterest" placeholder="Department interest (optional)" aria-label="Department interest, optional" />
        <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="growthGroupInterest" placeholder="Growth group interest (optional)" aria-label="Growth group interest, optional" />
        <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="baptismStatus" placeholder="Baptism status" aria-label="Baptism status" />
      </div>
      <textarea className="focus-ring min-h-28 rounded-2xl border border-moss/15 px-4 py-3" name="notes" placeholder="Anything else the church team should know? (optional)" aria-label="Anything else the church team should know, optional" />
      <div className="hidden" aria-hidden="true">
        <label>
          Website
          <input name="mosaic_check" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <button disabled={status === "sending"} className="focus-ring rounded-2xl bg-moss px-5 py-3 font-semibold text-white transition-[opacity,transform] duration-200 active:scale-[0.96] disabled:opacity-70">
        {status === "sending" ? "Sending..." : "Send My Information"}
      </button>
      {message && <p role="status" aria-live="polite" className={`text-sm font-semibold ${status === "failed" ? "text-clay" : "text-moss"}`}>{message}</p>}
    </form>
  );
}
