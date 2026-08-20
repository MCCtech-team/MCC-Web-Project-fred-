"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type CopyFieldProps = {
  /** Text shown on screen. */
  value: string;
  /** Text placed on the clipboard. Defaults to `value`. Use it where the
   *  readable line is short but the useful paste is longer, e.g. showing the
   *  English address while copying English and Chinese together. */
  copyValue?: string;
  label?: string;
  /** Screen-reader wording for the button, e.g. "Copy the Chinese address". */
  copyLabel?: string;
  className?: string;
};

/**
 * Text plus a copy button, for anything a visitor needs to paste elsewhere --
 * today the church address, into a map app or a taxi request.
 *
 * navigator.clipboard needs a secure context and is missing or blocked in some
 * in-app browsers. WeChat's webview is the realistic case for this church, so
 * there is a selection-based fallback, and the button reports honestly when
 * neither path works rather than silently doing nothing.
 */
export function CopyField({ value, copyValue, label, copyLabel, className }: CopyFieldProps) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<number | null>(null);
  const textToCopy = copyValue ?? value;

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
  }, []);

  function flash(next: "copied" | "failed") {
    setState(next);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState("idle"), 2000);
  }

  function legacyCopy(text: string) {
    // execCommand is deprecated but is the only path in older in-app webviews.
    const holder = document.createElement("textarea");
    holder.value = text;
    holder.setAttribute("readonly", "");
    holder.style.position = "fixed";
    holder.style.top = "-1000px";
    holder.style.opacity = "0";
    document.body.appendChild(holder);
    holder.select();
    holder.setSelectionRange(0, text.length);
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    document.body.removeChild(holder);
    return ok;
  }

  async function copy() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(textToCopy);
        flash("copied");
        return;
      }
    } catch {
      // Fall through to the legacy path below.
    }
    flash(legacyCopy(textToCopy) ? "copied" : "failed");
  }

  return (
    <div className={className}>
      {label && <p className="font-sans-ui text-xs font-black uppercase tracking-[0.16em] text-cedar">{label}</p>}
      {/* Stacked below sm. The button is a fixed ~93px and the address column on
          a phone is about 123px wide once card padding is taken off, so side by
          side pushed it past the viewport edge and gave the whole page a
          horizontal scroll. */}
      <div className="mt-1 flex flex-col items-start gap-2 sm:flex-row sm:gap-3">
        <p className="font-sans-ui w-full min-w-0 leading-7 text-stone sm:flex-1">{value}</p>
        <button
          type="button"
          onClick={copy}
          aria-label={copyLabel || `Copy ${label || "text"}`}
          className="focus-ring inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-2 rounded-full border border-moss/20 bg-white px-4 text-sm font-bold text-ink transition-colors hover:bg-cloud active:scale-[0.97] sm:w-auto sm:justify-start"
        >
          {state === "copied" ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
          <span>{state === "copied" ? "Copied" : state === "failed" ? "Select and copy" : "Copy"}</span>
        </button>
      </div>
      {/* Announced to screen readers without moving the layout. */}
      <span aria-live="polite" className="sr-only">
        {state === "copied" ? "Address copied to clipboard" : state === "failed" ? "Copying was blocked. Please select the address and copy it manually." : ""}
      </span>
    </div>
  );
}
