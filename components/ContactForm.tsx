"use client";

import { FormEvent, useState } from "react";
import { CheckCircle2, Mail } from "lucide-react";

export function ContactForm() {
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [notice, setNotice] = useState("");
  const [coolingDown, setCoolingDown] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (coolingDown || status === "sending") return;
    setStatus("sending");
    setNotice("Saving...");
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.get("name"),
          email: form.get("email"),
          phone: form.get("phone"),
          inquiryType: form.get("inquiryType"),
          message: form.get("message"),
          mosaic_check: form.get("mosaic_check")
        })
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok && data.persistence === "stored") {
        setStatus("sent");
        setNotice("Thank you. Your message has been sent to the MCC admin team.");
        event.currentTarget.reset();
        setCoolingDown(true);
        window.setTimeout(() => setCoolingDown(false), 3000);
        return;
      }
      setNotice(data.error || "We could not save your message. Please try again or contact the church admin directly.");
    } catch {
      setNotice("We could not save your message. Please try again or contact the church admin directly.");
    }
    setStatus("error");
  }

  return (
    <form onSubmit={submit} className="grid gap-3 rounded-3xl bg-white p-5 shadow-soft">
      <div className="flex items-center gap-2 text-moss">
        <Mail size={18} aria-hidden="true" />
        <span className="font-semibold">Visitor follow-up</span>
      </div>
      <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="name" placeholder="Name" aria-label="Name" autoComplete="name" required />
      <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="email" type="email" placeholder="Email" aria-label="Email" autoComplete="email" required />
      <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="phone" placeholder="Phone or WhatsApp (optional)" aria-label="Phone or WhatsApp, optional" autoComplete="tel" />
      <select className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="inquiryType" aria-label="Reason for contact" defaultValue="visit">
        <option value="visit">I want to visit</option>
        <option value="prayer">I want prayer</option>
        <option value="general">General question</option>
      </select>
      <textarea className="focus-ring min-h-28 rounded-2xl border border-moss/15 px-4 py-3" name="message" placeholder="How can the church help?" aria-label="How can the church help?" required />
      {/* Honeypot: hidden from people and assistive technology, tempting to bots. */}
      <div className="hidden" aria-hidden="true">
        <label>
          Website
          <input name="mosaic_check" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <button className="focus-ring rounded-2xl bg-moss px-5 py-3 font-semibold text-white transition-[opacity,transform] duration-200 active:scale-[0.96] disabled:opacity-70" disabled={status === "sending" || coolingDown}>
        {status === "sending" ? "Saving..." : "Send to admins"}
      </button>
      {(status === "sent" || status === "error") && (
        <p role="status" aria-live="polite" className={`flex items-center gap-2 text-sm font-semibold ${status === "sent" ? "text-moss" : "text-clay"}`}>
          {status === "sent" && <CheckCircle2 size={16} aria-hidden="true" />} {notice}
        </p>
      )}
    </form>
  );
}
