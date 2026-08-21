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

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body>{children}</body>
    </html>
  );
}
