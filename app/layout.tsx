import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { ConsentScripts } from "@/components/ConsentScripts";
import { CookieConsent } from "@/components/CookieConsent";
import "./globals.css";

// .font-sans-ui in globals.css has always named Inter first, but Inter was
// never loaded -- no next/font, no <link> -- so every "Inter" surface in the
// app silently fell back to system UI fonts. Loading it here as a CSS variable
// lets that class keep working while actually getting the font it asks for.
const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter"
});

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.mosaiclive.org";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "MOSAIC Christian Community (MCC)",
    template: "%s | MOSAIC",
  },
  description:
    "Membership, attendance, offerings and first-timer follow-up for MOSAIC Christian Community — in one place.",
  applicationName: "MOSAIC",
  openGraph: {
    type: "website",
    siteName: "MOSAIC Christian Community",
    locale: "en_US",
    url: "/",
    title: "MOSAIC Christian Community",
    description:
      "A church that knows its people. Membership, attendance, offerings and follow-up in one place.",
    images: [
      {
        url: "/og.png",
        width: 1200,
        height: 630,
        alt: "MOSAIC Christian Community — a church that knows its people",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "MOSAIC Christian Community",
    description:
      "A church that knows its people. Membership, attendance, offerings and follow-up in one place.",
    images: ["/og.png"],
  },
};

/**
 * Render every page per request.
 *
 * The CSP in middleware.ts carries a per-request nonce, and Next can only
 * stamp that nonce on a dynamically rendered page. A prerendered page ships
 * inline bootstrap scripts with no nonce; under `script-src 'nonce-…'
 * 'strict-dynamic'` those scripts are blocked and the page never hydrates.
 * Measured on the earlier build: /admin/login, /first-timer, /accessibility,
 * /membership/create and the not-found pages were all static and all broken.
 *
 * This app reads from Supabase per request anyway, so the static optimisation
 * bought little. Correctness of the security policy is worth more.
 */
export const dynamic = "force-dynamic";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body>
        {children}
        {/* Both are client components: the banner holds a per-browser choice,
            and the gate is the only thing allowed to load third-party code. */}
        <CookieConsent />
        <ConsentScripts />
      </body>
    </html>
  );
}
