"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export function ChangePasswordForm({ forced = false }: { forced?: boolean }) {
  const router = useRouter();
  const [status, setStatus] = useState<"idle" | "saving" | "error">("idle");
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("saving");
    setMessage("");
    const form = new FormData(event.currentTarget);
    const newPassword = String(form.get("newPassword") || "");
    const confirmPassword = String(form.get("confirmPassword") || "");

    if (newPassword !== confirmPassword) {
      setStatus("error");
      setMessage("New passwords do not match.");
      return;
    }

    const response = await fetch("/api/admin/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        currentPassword: form.get("currentPassword"),
        newPassword
      })
    });

    const data = await response.json();
    if (!response.ok) {
      setStatus("error");
      setMessage(data.error || "Unable to update password.");
      return;
    }

    router.push("/admin");
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="grid gap-3">
      {forced && (
        <p className="rounded-2xl bg-brass/20 p-4 text-sm font-semibold leading-6 text-ink">
          You must change the default password before accessing the admin dashboard.
        </p>
      )}
      <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="currentPassword" type="password" placeholder="Current password" required />
      <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="newPassword" type="password" minLength={8} placeholder="New password" required />
      <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="confirmPassword" type="password" minLength={8} placeholder="Confirm new password" required />
      <button className="focus-ring rounded-2xl bg-ink px-5 py-3 font-semibold text-white" disabled={status === "saving"}>
        {status === "saving" ? "Updating..." : "Change password"}
      </button>
      {message && <p className="text-sm font-semibold text-clay">{message}</p>}
    </form>
  );
}
