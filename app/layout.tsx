import type { Metadata } from "next";
import { Inter } from "next/font/google";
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

export const metadata: Metadata = {
  title: "MOSAIC Christian Community (MCC)",
  description: "Church operations and engagement platform by CreaQ Technologies"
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
      <body>{children}</body>
    </html>
  );
}
