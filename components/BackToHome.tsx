import { ArrowLeft } from "lucide-react";

/**
 * A way off the check-in pages.
 *
 * Both are arrived at by scanning a code, which means the browser often has no
 * history to go back to -- the tab was opened by the camera. `/checkin` in
 * particular is a bare page with no header and no nav at all, so without this
 * there was genuinely no route onward from it except typing an address.
 *
 * Distinct from the floating `BackButton` in PublicShell: that one is
 * `router.back()`, which after a QR arrival has nowhere to go. This one always
 * lands somewhere real.
 *
 * A plain `<a>`, not a router push -- it is one link on an otherwise static
 * page, and a client component here would ship JavaScript to do what an anchor
 * already does.
 */
export function BackToHome({ className = "" }: { className?: string }) {
  return (
    <div className={`text-center ${className}`}>
      <a
        href="/"
        className="focus-ring inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-moss/20 bg-white px-5 font-sans-ui text-sm font-bold text-ink transition-[background-color,transform,border-color] duration-200 hover:-translate-y-0.5 hover:border-moss/40 active:scale-[0.97]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Back to Home
      </a>
    </div>
  );
}
