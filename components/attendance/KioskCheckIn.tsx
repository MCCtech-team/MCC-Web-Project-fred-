"use client";

import { FormEvent, KeyboardEvent, useCallback, useEffect, useId, useRef, useState } from "react";
import { CheckCircle2, Loader2, Search, X } from "lucide-react";
import type { MaskedPerson } from "@/lib/mask";
import { paymentAction, paymentMethodLabel } from "@/lib/paymentLinks";
import type { PaymentQrSetting } from "@/lib/types";

/** Just the two links the offering codes need, not the whole settings blob. */
export type PaymentSettings = { alipayPaymentUrl?: string; wechatPaymentUrl?: string };

/**
 * The check-in kiosk.
 *
 * Someone scans the code on the wall, types two letters of any part of their
 * name, taps their masked row, confirms, and is recorded. There is no account
 * and no personal code -- the whole interaction has to work for a person who
 * has never seen the page before, standing up, holding a bag, in under ten
 * seconds.
 *
 * Everything on screen is masked. See lib/mask.ts for why: this page is
 * reachable by anyone who can photograph a poster.
 */

type Phase = "search" | "confirming" | "saving" | "done";

export function KioskCheckIn({ token, payment }: { token: string; payment: PaymentSettings }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<MaskedPerson[]>([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [chosen, setChosen] = useState<MaskedPerson | null>(null);
  const [phase, setPhase] = useState<Phase>("search");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [duplicate, setDuplicate] = useState(false);
  const [offering, setOffering] = useState<PaymentQrSetting[]>([]);
  const [showFallback, setShowFallback] = useState(false);

  const listboxId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const term = query.trim();
    if (chosen || term.length < 2) {
      setResults([]);
      setSearched(false);
      setSearching(false);
      return;
    }

    // Debounced, and every in-flight request is abandoned when the next
    // keystroke arrives -- otherwise a slow response for "Fr" can land after
    // the one for "Fred" and replace the better list.
    const controller = new AbortController();
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/public/attendance/search?k=${encodeURIComponent(token)}&q=${encodeURIComponent(term)}`,
          { signal: controller.signal }
        );
        const data = await response.json().catch(() => ({}));
        setResults(Array.isArray(data.suggestions) ? data.suggestions : []);
        setSearched(true);
      } catch {
        // An aborted request is the normal case here, not an error worth showing.
        if (!controller.signal.aborted) {
          setResults([]);
          setSearched(true);
        }
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 220);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, token, chosen]);

  useEffect(() => setActiveIndex(-1), [results]);

  // Focus moves to the confirm button when the dialog opens, so a keyboard or
  // screen-reader user is not left behind in the search box under an overlay.
  useEffect(() => {
    if (phase === "confirming") confirmRef.current?.focus();
  }, [phase]);

  const cancel = useCallback(() => {
    setChosen(null);
    setPhase("search");
    setError("");
    inputRef.current?.focus();
  }, []);

  // Escape closes it, and the page behind it does not scroll. Both are the
  // house pattern for an overlay here (AdminSidebar, members/Modal, HeroMenu):
  // without the lock a touch that misses the dialog scrolls the document
  // underneath, which reads as the dialog having drifted.
  //
  // ONLY while the dialog is actually on screen. This used to run for every
  // phase except "search", which included "done" -- so the moment someone
  // checked in, the page froze with the offering codes below it unreachable and
  // no dialog left to explain why. A scroll lock has to be tied to the thing
  // being locked behind, not to "not the first screen".
  useEffect(() => {
    if (phase !== "confirming" && phase !== "saving") return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") cancel();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [phase, cancel]);

  function pick(person: MaskedPerson) {
    setChosen(person);
    setPhase("confirming");
    setError("");
  }

  async function confirm() {
    if (!chosen) return;
    setPhase("saving");
    setError("");
    try {
      const response = await fetch("/api/public/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          qrToken: token,
          mode: "kiosk",
          checkInType: "member",
          personType: "member",
          // The signed handle is the only identifier sent. The masked name on
          // screen is there to be read, never to identify anybody.
          memberHandle: chosen.handle
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setPhase("confirming");
        setError(data.error || "We could not record your attendance. Please try again.");
        return;
      }
      setDuplicate(Boolean(data.duplicate));
      setMessage(data.message || "Attendance recorded. Thank you!");
      setOffering(Array.isArray(data.paymentQrSettings) ? data.paymentQrSettings : []);
      setPhase("done");
    } catch {
      // Without this the dialog stays in "saving" after any dropped connection
      // and the person cannot try again without reloading.
      setPhase("confirming");
      setError("We could not reach the church system. Please check your connection and try again.");
    }
  }

  /** Resets to a blank search. Currently only reachable by restoring the
   *  parked "Check someone else in" button on the done screen. */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  function startOver() {
    setChosen(null);
    setQuery("");
    setResults([]);
    setSearched(false);
    setMessage("");
    setError("");
    setDuplicate(false);
    setOffering([]);
    setPhase("search");
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (!results.length) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % results.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => (index <= 0 ? results.length - 1 : index - 1));
    } else if (event.key === "Enter" && activeIndex >= 0) {
      event.preventDefault();
      pick(results[activeIndex]);
    } else if (event.key === "Escape") {
      setResults([]);
    }
  }

  if (phase === "done") {
    return (
      <div className="grid gap-4">
        <div className="glass-panel grid gap-3 rounded-3xl p-6 text-center">
          <CheckCircle2 className="mx-auto h-14 w-14 text-moss" aria-hidden />
          <h2 className="text-2xl font-black text-ink">{duplicate ? "Already checked in" : "You're checked in"}</h2>
          <p className="font-sans-ui text-sm font-semibold text-ink/70" role="status">{message}</p>
          {/* "Check someone else in" is parked, not deleted -- the church asked
              for it off the screen for now. startOver() below is what it called;
              restore this block to bring it back.

              <button
                type="button"
                onClick={startOver}
                className="focus-ring mx-auto mt-2 inline-flex min-h-12 items-center justify-center rounded-full bg-ink px-6 font-sans-ui text-sm font-black text-white transition-[background-color,transform] duration-200 hover:bg-moss active:scale-[0.97]"
              >
                Check someone else in
              </button>
          */}
        </div>
        {offering.length > 0 && <OfferingCodes settings={offering} payment={payment} />}
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      <div className="glass-panel grid gap-3 rounded-3xl p-5">
        <label htmlFor={`${listboxId}-input`} className="font-sans-ui text-sm font-black uppercase tracking-[0.16em] text-moss">
          Find your name
        </label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink/35" aria-hidden />
          <input
            id={`${listboxId}-input`}
            ref={inputRef}
            className="focus-ring w-full rounded-2xl border border-moss/15 bg-white py-4 pl-12 pr-4 text-lg text-ink"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type two letters of any of your names"
            autoComplete="off"
            autoCapitalize="words"
            autoFocus
            enterKeyHint="search"
            role="combobox"
            aria-expanded={results.length > 0}
            aria-controls={listboxId}
            aria-autocomplete="list"
          />
        </div>

        {results.length > 0 && (
          <ul id={listboxId} role="listbox" className="grid gap-1 rounded-2xl border border-moss/15 bg-white p-1">
            {results.map((person, index) => (
              <li key={person.handle} role="option" aria-selected={index === activeIndex}>
                <button
                  type="button"
                  onClick={() => pick(person)}
                  className={`focus-ring flex min-h-14 w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-left transition-colors duration-150 ${index === activeIndex ? "bg-ink text-white" : "text-ink hover:bg-cloud"}`}
                >
                  <span className="font-semibold tracking-wide">{person.maskedName}</span>
                  {person.phoneTail && (
                    <span className={`tabular-nums text-sm ${index === activeIndex ? "text-white/70" : "text-ink/55"}`}>
                      &bull;&bull;&bull;&bull; {person.phoneTail}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}

        <p className="font-sans-ui text-sm font-semibold text-ink/60" aria-live="polite">
          {query.trim().length < 2
            ? "Type at least two letters. Any part of your name works."
            : searching
              ? "Looking…"
              : searched && !results.length
                ? "No match yet. Keep typing, or use the button below."
                : "Tap your name. Names are partly hidden to keep the list private."}
        </p>
      </div>

      <div className="text-center">
        <button
          type="button"
          onClick={() => setShowFallback((value) => !value)}
          aria-expanded={showFallback}
          className="focus-ring font-sans-ui inline-flex min-h-11 items-center text-sm font-bold text-moss underline underline-offset-4"
        >
          I cannot find my name
        </button>
      </div>

      {showFallback && <FirstTimerFallback token={token} onDone={(text, codes) => {
        setMessage(text);
        setOffering(codes);
        setDuplicate(false);
        setPhase("done");
      }} />}

      {phase !== "search" && chosen && (
        <ConfirmDialog
          person={chosen}
          saving={phase === "saving"}
          error={error}
          onCancel={cancel}
          onConfirm={confirm}
          confirmRef={confirmRef}
        />
      )}
    </div>
  );
}

/**
 * The confirmation step.
 *
 * Deliberately a stop rather than a one-tap check-in. Masked rows can look
 * alike -- "Fred**** John***" is a far easier collision than a full name was --
 * and marking the wrong person present is a mistake neither of them will ever
 * notice. The last four digits are the tie-breaker, so they are large here.
 */
function ConfirmDialog({
  person,
  saving,
  error,
  onCancel,
  onConfirm,
  confirmRef
}: {
  person: MaskedPerson;
  saving: boolean;
  error: string;
  onCancel: () => void;
  onConfirm: () => void;
  confirmRef: React.RefObject<HTMLButtonElement | null>;
}) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);

  // Keep Tab inside the dialog while it is open. Without this, tabbing past the
  // last button lands on the search page behind the overlay, which is visible
  // only as the focus ring apparently disappearing.
  useEffect(() => {
    function onKey(event: globalThis.KeyboardEvent) {
      if (event.key !== "Tab" || !dialogRef.current) return;
      const items = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')
      );
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-ink/45 p-3 backdrop-blur-sm sm:place-items-center" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <div ref={dialogRef} className="w-full max-w-md rounded-3xl bg-white p-6 shadow-soft">
        <div className="flex items-start justify-between gap-3">
          <h2 id={titleId} className="text-xl font-black text-ink">Is this you?</h2>
          {/* min-h-11/min-w-11: an icon-only control still has to be a 44px
              target, and this one sits close to the heading. */}
          <button type="button" onClick={onCancel} aria-label="Cancel check-in" title="Cancel check-in" className="focus-ring grid min-h-11 min-w-11 place-items-center rounded-full text-ink/50 hover:bg-cloud">
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>

        <div className="mt-4 rounded-2xl bg-cloud px-4 py-5 text-center">
          <p className="text-2xl font-black tracking-wide text-ink">{person.maskedName}</p>
          {person.phoneTail ? (
            <p className="mt-2 font-sans-ui text-base font-bold tabular-nums text-ink/70">
              Phone ending {person.phoneTail}
            </p>
          ) : (
            <p className="mt-2 font-sans-ui text-sm font-semibold text-ink/55">No phone number on file</p>
          )}
        </div>

        <p className="mt-3 font-sans-ui text-sm font-semibold text-ink/60">
          Part of the name is hidden on purpose. Check the last four digits before you confirm.
        </p>

        {error && <p className="mt-3 font-sans-ui text-sm font-bold text-clay" role="alert">{error}</p>}

        <div className="mt-5 grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="focus-ring min-h-12 rounded-2xl border border-moss/20 bg-white font-sans-ui text-sm font-black text-ink disabled:opacity-60"
          >
            Not me
          </button>
          <button
            type="button"
            ref={confirmRef}
            onClick={onConfirm}
            disabled={saving}
            className="focus-ring inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-moss font-sans-ui text-sm font-black text-white transition-[background-color,transform] duration-200 hover:bg-cedar active:scale-[0.97] disabled:opacity-70"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {saving ? "Checking in…" : "Yes, check me in"}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * For anyone the roster does not know yet.
 *
 * Kept because it is the church's only first-timer capture point at the door.
 * Removing it would end that quietly -- the follow-up team would simply stop
 * receiving new names and have no way to tell that from a quiet Sunday.
 */
function FirstTimerFallback({ token, onDone }: { token: string; onDone: (message: string, codes: PaymentQrSetting[]) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/public/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          qrToken: token,
          mode: "kiosk",
          checkInType: "first_timer",
          personType: "first_timer",
          fullName: String(data.get("fullName") || ""),
          phone: String(data.get("phone") || ""),
          email: String(data.get("email") || ""),
          mosaic_check: String(data.get("mosaic_check") || "")
        })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(result.error || "We could not record your attendance. Please try again.");
        return;
      }
      onDone(result.message || "Welcome! Your attendance has been recorded.", Array.isArray(result.paymentQrSettings) ? result.paymentQrSettings : []);
    } catch {
      setError("We could not reach the church system. Please check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="glass-panel grid gap-3 rounded-3xl p-5">
      <h2 className="text-lg font-black text-ink">First time with us?</h2>
      <p className="font-sans-ui text-sm font-semibold text-ink/65">
        Leave your name and we will say hello properly.
      </p>
      <input name="fullName" required minLength={2} placeholder="Full name" aria-label="Full name" autoComplete="name" className="focus-ring min-h-12 rounded-2xl border border-moss/15 px-4 text-ink" />
      <input name="phone" placeholder="Phone or WeChat (optional)" aria-label="Phone or WeChat, optional" autoComplete="tel" className="focus-ring min-h-12 rounded-2xl border border-moss/15 px-4 text-ink" />
      <input name="email" type="email" placeholder="Email (optional)" aria-label="Email, optional" autoComplete="email" className="focus-ring min-h-12 rounded-2xl border border-moss/15 px-4 text-ink" />
      <div className="hidden" aria-hidden="true">
        <label>
          Website
          <input name="mosaic_check" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      {error && <p className="font-sans-ui text-sm font-bold text-clay" role="alert">{error}</p>}
      <button
        type="submit"
        disabled={busy}
        className="focus-ring inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-ink font-sans-ui text-sm font-black text-white transition-[background-color,transform] duration-200 hover:bg-moss active:scale-[0.97] disabled:opacity-70"
      >
        {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        {busy ? "Saving…" : "Check me in"}
      </button>
    </form>
  );
}

function OfferingCodes({ settings, payment }: { settings: PaymentQrSetting[]; payment: PaymentSettings }) {
  const [method, setMethod] = useState(settings[0]?.paymentMethod || "alipay");
  const selected = settings.find((item) => item.paymentMethod === method) || settings[0];
  const action = selected ? paymentAction(selected.paymentMethod, payment) : { href: "", cta: "", note: "" };
  const name = selected ? paymentMethodLabel(selected.paymentMethod) : "";

  return (
    <section className="glass-panel rounded-3xl p-5">
      <h2 className="text-lg font-black text-ink">Would you like to give?</h2>
      <p className="mt-1 font-sans-ui text-sm font-semibold text-ink/65">No payment is processed here &mdash; these are the church&rsquo;s own codes.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {settings.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setMethod(item.paymentMethod)}
            aria-pressed={item.paymentMethod === method}
            className={`focus-ring min-h-11 rounded-full px-4 font-sans-ui text-sm font-bold ${item.paymentMethod === method ? "bg-ink text-white" : "bg-cloud text-ink"}`}
          >
            {/* Both rows are labelled "Offering" in the database, so using
                `label` here produced two identical buttons. */}
            {paymentMethodLabel(item.paymentMethod)}
          </button>
        ))}
      </div>

      {selected?.qrImageUrl && (
        <div className="mt-4 grid place-items-center rounded-2xl bg-cloud p-4">
          {/* The image stays a plain image so a long press offers "Save" or
              "Extract QR code". Wrapping it in a link stole that gesture, which
              on WeChat is the only route that actually completes a payment. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={selected.qrImageUrl} alt={`${name} offering code`} className="max-h-64 rounded-2xl" />

          {action.note && (
            <p className="font-sans-ui mt-3 text-center text-xs font-semibold text-ink/60">{action.note}</p>
          )}

          {action.href && (
            /* rel="noreferrer" and no target -- a scheme handoff should replace
               the page, not open a tab the person is left staring at. */
            <a
              href={action.href}
              rel="noreferrer"
              className="focus-ring mt-3 inline-flex min-h-11 items-center justify-center rounded-full bg-ink px-5 font-sans-ui text-sm font-black text-white transition-[background-color,transform] duration-200 hover:bg-moss active:scale-[0.97]"
            >
              {action.cta}
            </a>
          )}

          {selected.instructions && <p className="mt-3 text-center font-sans-ui text-sm text-ink/70">{selected.instructions}</p>}
        </div>
      )}
    </section>
  );
}
