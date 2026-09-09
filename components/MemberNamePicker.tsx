"use client";

import { KeyboardEvent, useEffect, useId, useRef, useState } from "react";

export type MemberSuggestion = { handle: string; maskedName: string; phoneTail: string };

/**
 * Type-ahead over the membership roster.
 *
 * Members do not have logins, so this is how they say who they are: type two
 * letters, pick the name, done. The endpoint returns a signed handle rather
 * than an id, which is what the parent form submits.
 *
 * Names arrive masked ("Fred**** John***" plus a four-digit phone tail). The
 * page is reachable by anyone holding a live QR code, so an unmasked list would
 * be a membership directory; see lib/mask.ts.
 */
export function MemberNamePicker({
  qrToken,
  selected,
  onSelect
}: {
  qrToken: string;
  selected: MemberSuggestion | null;
  onSelect: (suggestion: MemberSuggestion | null) => void;
}) {
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<MemberSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const listboxId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const term = query.trim();
    if (selected || term.length < 2) {
      setSuggestions([]);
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
        const response = await fetch(`/api/public/attendance/lookup?token=${encodeURIComponent(qrToken)}&q=${encodeURIComponent(term)}`, { signal: controller.signal });
        const data = await response.json().catch(() => ({}));
        setSuggestions(response.ok && Array.isArray(data.suggestions) ? data.suggestions : []);
        setSearched(true);
      } catch {
        // An aborted request is the normal case here, not an error worth showing.
        if (!controller.signal.aborted) {
          setSuggestions([]);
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
  }, [query, qrToken, selected]);

  useEffect(() => setActiveIndex(-1), [suggestions]);

  function choose(suggestion: MemberSuggestion) {
    onSelect(suggestion);
    setQuery(suggestion.maskedName);
    setSuggestions([]);
    setSearched(false);
  }

  function clear() {
    onSelect(null);
    setQuery("");
    setSuggestions([]);
    setSearched(false);
    inputRef.current?.focus();
  }

  if (selected) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-moss/20 bg-cloud px-4 py-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-moss">Checking in as</p>
          <p className="text-lg font-bold text-ink">{selected.maskedName}</p>
          {selected.phoneTail && <p className="text-sm font-semibold tabular-nums text-ink/60">Phone ending {selected.phoneTail}</p>}
        </div>
        <button type="button" onClick={clear} className="focus-ring rounded-full border border-moss/25 px-4 py-2 text-sm font-semibold text-ink">
          Not me
        </button>
      </div>
    );
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (!suggestions.length) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % suggestions.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => (index <= 0 ? suggestions.length - 1 : index - 1));
    } else if (event.key === "Enter" && activeIndex >= 0) {
      event.preventDefault();
      choose(suggestions[activeIndex]);
    } else if (event.key === "Escape") {
      setSuggestions([]);
    }
  }

  return (
    <div className="grid gap-2">
      <label htmlFor={`${listboxId}-input`} className="text-sm font-bold uppercase tracking-[0.16em] text-moss">
        Your name
      </label>
      <input
        id={`${listboxId}-input`}
        ref={inputRef}
        className="focus-ring rounded-2xl border border-moss/15 px-4 py-3 text-lg"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Start typing your name"
        autoComplete="off"
        autoCapitalize="words"
        role="combobox"
        aria-expanded={suggestions.length > 0}
        aria-controls={listboxId}
        aria-autocomplete="list"
      />
      {suggestions.length > 0 && (
        <ul id={listboxId} role="listbox" className="grid gap-1 rounded-2xl border border-moss/15 bg-white p-1">
          {suggestions.map((suggestion, index) => (
            <li key={suggestion.handle} role="option" aria-selected={index === activeIndex}>
              <button
                type="button"
                onClick={() => choose(suggestion)}
                className={`focus-ring w-full rounded-xl px-4 py-3 text-left transition-colors duration-150 ${index === activeIndex ? "bg-ink text-white" : "text-ink hover:bg-cloud"}`}
              >
                <span className="block font-semibold tracking-wide">{suggestion.maskedName}</span>
                {suggestion.phoneTail && <span className={`block text-sm tabular-nums ${index === activeIndex ? "text-white/70" : "text-ink/60"}`}>&bull;&bull;&bull;&bull; {suggestion.phoneTail}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="text-sm font-semibold text-ink/60" aria-live="polite">
        {query.trim().length < 2
          ? "Type at least two letters of your name."
          : searching
            ? "Looking..."
            : searched && !suggestions.length
              ? "No match yet. Keep typing, or use \u201cI cannot find my name\u201d below."
              : "Tap your name to continue."}
      </p>
    </div>
  );
}
