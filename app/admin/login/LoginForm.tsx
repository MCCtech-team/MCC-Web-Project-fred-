"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: form.get("email"),
        password: form.get("password")
      })
    });
    const data = await response.json();
    setLoading(false);
    if (!response.ok) {
      setError(data.error || "Login failed.");
      return;
    }
    router.push(data.user?.mustChangePassword ? "/admin/change-password" : "/admin");
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="grid gap-3">
      <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="email" type="email" placeholder="Email" aria-label="Email" autoComplete="username" required />
      <input className="focus-ring rounded-2xl border border-moss/15 px-4 py-3" name="password" type="password" placeholder="Password" aria-label="Password" autoComplete="current-password" required />
      <button className="focus-ring rounded-2xl bg-ink px-5 py-3 font-semibold text-white" disabled={loading}>
        {loading ? "Signing in..." : "Sign in"}
      </button>
      {error && <p role="alert" className="text-sm font-semibold text-clay">{error}</p>}
    </form>
  );
}
