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
      email: String(formData.get("email") || ""),
      gender: String(formData.get("gender") || ""),
      address: String(formData.get("address") || ""),
      departmentInterest: String(formData.get("departmentInterest") || ""),
      growthGroupInterest: String(formData.get("growthGroupInterest") || ""),
      baptismStatus: String(formData.get("baptismStatus") || ""),
      notes: String(formData.get("notes") || "")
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
    setMessage(data.message || "Your profile has been submitted. The church team will review and follow up if needed.");
  }

  return (
    <form onSubmit={submit} className="grid gap-4 rounded-3xl bg-white/92 p-5 text-ink shadow-soft backdrop-blur-xl">
      <div className="grid gap-3 md:grid-cols-2">
        <select className="focus-ring rounded-2xl border border-moss/15 px-4 py-3 md:col-span-2" name="profileType" defaultValue="new_member">
          <option value="existing_member">I am an existing member</option>
          <option value="first_timer">I am a first-timer</option>
          <option value="visitor">I am a visitor</option>
          <option value="new_member">I am a new member / want to join</option>
        </select>
        <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="fullName" placeholder="Full name" required />
        <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="phone" placeholder="Phone or WhatsApp" />
        <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="email" type="email" placeholder="Email" />
        <select className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="gender" defaultValue="">
          <option value="">Gender</option>
          <option value="female">Female</option>
          <option value="male">Male</option>
          <option value="prefer_not_to_say">Prefer not to say</option>
        </select>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="address" placeholder="Address" />
        <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="departmentInterest" placeholder="Department interest (optional)" />
        <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="growthGroupInterest" placeholder="Growth group interest (optional)" />
        <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="baptismStatus" placeholder="Baptism status" />
      </div>
      <textarea className="focus-ring min-h-28 rounded-2xl border border-moss/15 px-4 py-3" name="notes" placeholder="Anything else the church team should know? (optional)" />
      <button disabled={status === "sending"} className="focus-ring rounded-2xl bg-moss px-5 py-3 font-semibold text-white transition-[opacity,transform] duration-200 active:scale-[0.96] disabled:opacity-70">
        {status === "sending" ? "Saving..." : "Submit profile"}
      </button>
      {message && <p className={`text-sm font-semibold ${status === "failed" ? "text-clay" : "text-moss"}`}>{message}</p>}
    </form>
  );
}
