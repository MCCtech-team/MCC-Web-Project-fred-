"use client";

import { useEffect, useState } from "react";
import { Navigation } from "lucide-react";

type Platform = "ios" | "android" | "other";

/**
 * Open an address in whatever map application the visitor actually has.
 *
 * Deliberately not a Google Maps link. This church is in Changchun and Google
 * Maps does not work in mainland China, so a Google-only link would fail for
 * most of the congregation.
 *
 *   iOS      maps:// -- Apple Maps, which does work in China (it runs on Amap
 *            data underneath). https://maps.apple.com is the fallback when the
 *            scheme is blocked, as it is inside some in-app browsers.
 *   Android  geo: -- lets the phone offer every installed map app rather than
 *            this component guessing. Amap, Baidu and Google all register for it.
 *   Desktop  Google Maps in a new tab; there is no app to hand off to.
 *
 * There are no stored coordinates, so every link is an address search. Prefer
 * the Chinese address: lib/types.ts describes locationAddressZh as "the string
 * that resolves in local map apps", and it is what Amap and Baidu match on.
 */
export function MapLink({
  address,
  addressZh,
  label = "Open in Maps",
  className = ""
}: {
  address?: string;
  addressZh?: string;
  label?: string;
  className?: string;
}) {
  // Resolved after mount. Branching during render would hydrate with the
  // server's guess and then flip, so the link starts as the neutral web URL.
  const [platform, setPlatform] = useState<Platform>("other");

  useEffect(() => {
    const ua = navigator.userAgent || "";
    const isIOS =
      /iPad|iPhone|iPod/.test(ua) ||
      // iPadOS 13+ reports itself as a Mac; the touch points give it away.
      (/Macintosh/.test(ua) && typeof document !== "undefined" && navigator.maxTouchPoints > 1);
    setPlatform(isIOS ? "ios" : /Android/i.test(ua) ? "android" : "other");
  }, []);

  const query = (addressZh || address || "").trim();
  if (!query) return null;
  const encoded = encodeURIComponent(query);

  const webHref =
    platform === "ios"
      ? `https://maps.apple.com/?q=${encoded}`
      : `https://www.google.com/maps/search/?api=1&query=${encoded}`;

  const appHref =
    platform === "ios" ? `maps://?q=${encoded}` : platform === "android" ? `geo:0,0?q=${encoded}` : null;

  return (
    <a
      href={appHref || webHref}
      target={appHref ? undefined : "_blank"}
      rel={appHref ? undefined : "noreferrer"}
      onClick={(event) => {
        if (!appHref) return;
        // Hand off to the app, then fall back to the web map if nothing claimed
        // the scheme. A blocked custom scheme fails silently, so the timer is
        // the only signal; it is cancelled when the tab is backgrounded, which
        // is what happens when the app does open.
        event.preventDefault();
        const timer = window.setTimeout(() => {
          window.open(webHref, "_blank", "noopener,noreferrer");
        }, 900);
        const cancel = () => {
          if (document.hidden) window.clearTimeout(timer);
        };
        document.addEventListener("visibilitychange", cancel, { once: true });
        window.location.href = appHref;
      }}
      className={`focus-ring font-sans-ui inline-flex min-h-11 items-center gap-2 rounded-2xl bg-charcoal px-4 text-sm font-bold text-white transition-[background-color,transform,box-shadow] duration-200 ease-house hover:-translate-y-0.5 hover:bg-ink hover:shadow-[0_12px_28px_rgba(33,29,22,0.28)] active:translate-y-0 active:scale-[0.97] ${className}`}
    >
      <Navigation size={16} aria-hidden="true" />
      {label}
    </a>
  );
}
