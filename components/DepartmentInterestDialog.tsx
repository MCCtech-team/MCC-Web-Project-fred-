"use client";

import { FormEvent, useEffect, useId, useRef, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input, TextArea } from "@/components/ui/Input";

type Phase = "idle" | "sending" | "sent" | "error";

/**
 * The join form for one department.
 *
 * A native <dialog> does the work a hand-built overlay would have to repeat:
 * focus containment, the top layer, Escape, and returning focus to the button
 * that opened it. The two things it does not do are lock the page behind it and
 * light-dismiss on Safari, so this file adds exactly those two.
 */
export function DepartmentInterestDialog({
  departmentId,
  departmentName
}: {
  departmentId: string;
  departmentName: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const headingId = useId();
  const [phase, setPhase] = useState<Phase>("idle");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    // Esc and the mobile back gesture work without this. closedby="any" adds
    // light dismiss in Chromium and Firefox; Safari falls back below.
    dialog.setAttribute("closedby", "any");
    if ("closedBy" in HTMLDialogElement.prototype) return;

    function onClick(event: MouseEvent) {
      if (!dialog || event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) dialog.close();
    }

    dialog.addEventListener("click", onClick);
    return () => dialog.removeEventListener("click", onClick);
  }, []);

  function open() {
    const dialog = dialogRef.current;
    if (!dialog) return;
    formRef.current?.reset();
    setPhase("idle");
    setNotice("");
    dialog.showModal();
  }

  function close() {
    dialogRef.current?.close();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (phase === "sending") return;

    const form = new FormData(event.currentTarget);
    const phone = String(form.get("phone") || "").trim();
    const email = String(form.get("email") || "").trim();
    if (!phone && !email) {
      setPhase("error");
      setNotice("Please add a phone number or an email address so the team can reach you.");
      return;
    }

    setPhase("sending");
    setNotice("Sending...");

    try {
      const response = await fetch("/api/public/departments/interest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          departmentId,
          name: form.get("name"),
          phone,
          email,
          note: form.get("note"),
          mosaic_check: form.get("mosaic_check")
        })
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok && data.ok) {
        setPhase("sent");
        setNotice(
          data.message ||
            "Thank you. Your details are with the church team. Someone will be in touch."
        );
        return;
      }
      setPhase("error");
      setNotice(data.error || "Your details could not be sent. Please try again.");
    } catch {
      setPhase("error");
      setNotice("Your details could not be sent. Please try again.");
    }
  }

  return (
    <>
      <Button type="button" variant="secondary" className="mt-5 w-full" onClick={open}>
        Join this department
      </Button>

      <dialog
        ref={dialogRef}
        aria-labelledby={headingId}
        className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[90dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-[1.6rem] border-0 bg-white p-5 text-ink shadow-2xl backdrop:bg-ink/50 sm:inset-0 sm:m-auto sm:max-w-lg sm:rounded-[1.6rem] sm:p-7"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-sans-ui text-xs font-black uppercase tracking-[0.16em] text-cedar">
              {departmentName}
            </p>
            <h2 id={headingId} className="mt-2 text-2xl font-black leading-tight">
              Join the {departmentName} team
            </h2>
            <p className="font-sans-ui mt-2 text-sm leading-6 text-stone">
              Tell us how to reach you and a leader will follow up.
            </p>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Close"
            className="focus-ring grid h-11 w-11 flex-none place-items-center rounded-full text-ink/60 transition-colors duration-200 hover:bg-cloud hover:text-ink"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        {phase === "sent" ? (
          <div className="mt-6 grid gap-5">
            <p role="status" className="font-serif text-lg leading-8 text-ink/85">
              {notice}
            </p>
            <Button type="button" onClick={close}>
              Done
            </Button>
          </div>
        ) : (
          <form ref={formRef} onSubmit={submit} className="mt-6 grid gap-4">
            <Input
              name="name"
              label="Your name"
              autoComplete="name"
              maxLength={120}
              autoFocus
              required
            />
            <Input
              name="phone"
              label="Phone or WhatsApp"
              hint="Leave this blank if you would rather be reached by email."
              autoComplete="tel"
              inputMode="tel"
              maxLength={50}
            />
            <Input
              name="email"
              label="Email"
              type="email"
              autoComplete="email"
              maxLength={254}
            />
            <TextArea
              name="note"
              label="Anything you would like the team to know?"
              maxLength={2000}
            />
            {/* Honeypot: hidden from people and assistive technology, tempting to bots. */}
            <div className="hidden" aria-hidden="true">
              <label>
                Website
                <input name="mosaic_check" tabIndex={-1} autoComplete="off" />
              </label>
            </div>

            {phase === "error" && (
              <p role="alert" className="font-sans-ui text-sm font-semibold text-clay">
                {notice}
              </p>
            )}

            <div className="mt-1 grid gap-2 sm:grid-cols-2">
              <Button type="button" variant="ghost" onClick={close}>
                Cancel
              </Button>
              <Button type="submit" disabled={phase === "sending"}>
                {phase === "sending" ? "Sending..." : "Send my details"}
              </Button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
