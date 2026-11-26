"use client";

import { FormEvent, useState } from "react";
import { MemberNamePicker, type MemberSuggestion } from "./MemberNamePicker";
import type { PaymentQrSetting } from "@/lib/types";

export function PublicAttendanceForm({ qrToken }: { qrToken: string }) {
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "failed">("idle");
  const [message, setMessage] = useState("");
  const [checkInType, setCheckInType] = useState<"member" | "first_timer" | "pending_profile">("member");
  const [member, setMember] = useState<MemberSuggestion | null>(null);
  const [showOffering, setShowOffering] = useState(false);
  const [paymentQrSettings, setPaymentQrSettings] = useState<PaymentQrSetting[]>([]);
  const [selectedMethod, setSelectedMethod] = useState<PaymentQrSetting["paymentMethod"]>("alipay");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setStatus("sending");
    setMessage("Saving...");
    try {
      const response = await fetch("/api/public/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          qrToken,
          checkInType,
          // Members are identified by the signed handle from the picker, never
          // by the name on screen -- the name is only there to be read back.
          memberHandle: checkInType === "member" ? member?.handle || "" : "",
          fullName: checkInType === "member" ? "" : String(formData.get("fullName") || ""),
          phone: String(formData.get("phone") || ""),
          email: String(formData.get("email") || ""),
          prayerRequest: String(formData.get("prayerRequest") || ""),
          departmentInterest: String(formData.get("departmentInterest") || ""),
          location: String(formData.get("location") || ""),
          personType: checkInType === "first_timer" ? "first_timer" : checkInType === "pending_profile" ? "pending_profile" : "member",
          mosaic_check: String(formData.get("mosaic_check") || "")
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setStatus("failed");
        setMessage(data.error || "We could not record attendance. Please try again.");
        return;
      }
      form.reset();
      setMember(null);
      setStatus("sent");
      setMessage(data.message || "Attendance recorded successfully.");
      setShowOffering(Boolean(data.offeringPromptEnabled));
      setPaymentQrSettings(data.paymentQrSettings || []);
    } catch {
      // Without this the button stays disabled after any dropped connection and
      // the person cannot try again without reloading the page.
      setStatus("failed");
      setMessage("We could not reach the church system. Please check your connection and try again.");
    }
  }

  const selectedQr = paymentQrSettings.find((item) => item.paymentMethod === selectedMethod) || paymentQrSettings[0];
  const canSubmit = status !== "sending" && (checkInType !== "member" || Boolean(member));

  return (
    <div className="grid gap-4">
      <form onSubmit={submit} className="grid gap-4 rounded-3xl bg-white/92 p-5 text-ink shadow-soft backdrop-blur-xl">
        {checkInType === "member" ? (
          <MemberNamePicker qrToken={qrToken} selected={member} onSelect={setMember} />
        ) : (
          <>
            <fieldset className="grid gap-3">
              <legend className="text-sm font-bold uppercase tracking-[0.16em] text-moss">Choose check-in type</legend>
              <div className="grid gap-2 md:grid-cols-2">
                {[
                  ["first_timer", "I am a first-timer"],
                  ["pending_profile", "Create/update my profile"]
                ].map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setCheckInType(value as typeof checkInType)}
                    className={`focus-ring rounded-2xl px-4 py-3 text-sm font-bold transition-[background-color,color,transform] duration-200 active:scale-[0.98] ${checkInType === value ? "bg-ink text-white" : "bg-cloud text-ink"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </fieldset>
            <div className="grid gap-3 md:grid-cols-2">
              <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="fullName" placeholder="Full name" aria-label="Full name" autoComplete="name" required />
              <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="phone" placeholder="Phone or WhatsApp" aria-label="Phone or WhatsApp" autoComplete="tel" />
              <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="email" type="email" placeholder="Email" aria-label="Email" autoComplete="email" />
              <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="location" placeholder="Location" aria-label="Location" />
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="departmentInterest" placeholder="Department interest" aria-label="Department interest" />
              <textarea className="focus-ring min-h-24 rounded-2xl border border-moss/15 px-4 py-3 md:col-span-2" name="prayerRequest" placeholder="Prayer request or note" aria-label="Prayer request or note" />
            </div>
          </>
        )}
        <div className="hidden" aria-hidden="true">
          <label>
            Website
            <input name="mosaic_check" tabIndex={-1} autoComplete="off" />
          </label>
        </div>
        <button disabled={!canSubmit} className="focus-ring rounded-2xl bg-moss px-5 py-3 font-semibold text-white transition-[opacity,transform] duration-200 active:scale-[0.96] disabled:opacity-70">
          {status === "sending" ? "Saving..." : checkInType === "member" && member ? `Check in as ${member.maskedName}` : "Record attendance"}
        </button>
        {message && <p role="status" aria-live="polite" className={`text-sm font-semibold ${status === "failed" ? "text-clay" : "text-moss"}`}>{message}</p>}
        <div className="border-t border-moss/10 pt-3 text-sm">
          {checkInType === "member" ? (
            <button type="button" onClick={() => { setMember(null); setCheckInType("first_timer"); }} className="focus-ring font-semibold text-moss underline">
              I cannot find my name
            </button>
          ) : (
            <button type="button" onClick={() => setCheckInType("member")} className="focus-ring font-semibold text-moss underline">
              Back to finding my name
            </button>
          )}
        </div>
      </form>
      {showOffering && (
        <section className="rounded-3xl bg-white/92 p-5 text-ink shadow-soft backdrop-blur-xl">
          <h2 className="text-xl font-bold">Would you like to continue to offering?</h2>
          <p className="mt-2 text-sm text-ink/70">Please scan the code shown at the service. No payment is processed in this platform.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            {["alipay", "wechat"].map((method) => (
              <button key={method} type="button" onClick={() => setSelectedMethod(method as PaymentQrSetting["paymentMethod"])} className={`focus-ring rounded-full px-4 py-2 font-semibold ${selectedMethod === method ? "bg-ink text-white" : "bg-cloud text-ink"}`}>
                {method === "alipay" ? "Alipay" : "WeChat"}
              </button>
            ))}
            <button type="button" onClick={() => setShowOffering(false)} className="focus-ring rounded-full border border-moss/20 px-4 py-2 font-semibold text-ink">Close</button>
          </div>
          {selectedQr ? (
            <div className="mt-4 rounded-2xl bg-cloud p-4">
              <p className="font-bold">{selectedQr.label}</p>
              {selectedQr.qrImageUrl ? <img src={selectedQr.qrImageUrl} alt={selectedQr.label} className="mt-3 max-h-72 rounded-2xl" /> : <p className="mt-2 text-sm text-ink/60">QR image not configured yet.</p>}
              <p className="mt-3 text-sm text-ink/70">{selectedQr.instructions}</p>
            </div>
          ) : (
            <p className="mt-4 text-sm text-ink/65">Offering QR codes are not configured yet.</p>
          )}
        </section>
      )}
    </div>
  );
}
