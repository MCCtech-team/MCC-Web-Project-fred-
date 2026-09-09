import type { Metadata } from "next";
import { BackToHome } from "@/components/BackToHome";
import { KioskCheckIn } from "@/components/attendance/KioskCheckIn";
import { getCheckInToken, getOfferingPaymentLinks } from "@/lib/attendance";
import { CHURCH_SHORT_NAME } from "@/lib/churchLinks";

/**
 * The page behind the permanent QR code on the church wall.
 *
 * A short URL on purpose: it is printed, and it is read aloud. No token in the
 * address either -- the code changes nothing about which page you land on, so
 * putting it in the URL only made the printed link long and the poster
 * disposable. The kiosk token is fetched on the server and handed to the
 * client, which is the only place it is needed.
 *
 * Deliberately does NOT call readDb(): that is 29 selects, including the whole
 * members table, and this is the page a hundred phones open at once.
 */

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `Check in · ${CHURCH_SHORT_NAME}`,
  description: "Check in to today's gathering.",
  // A kiosk page has nothing to offer a search engine and should not be a way
  // to find the church's check-in flow from outside the building.
  robots: { index: false, follow: false }
};

export default async function CheckInPage() {
  let token = "";
  let payment: { alipayPaymentUrl?: string; wechatPaymentUrl?: string } = {};
  let failed = false;
  try {
    token = await getCheckInToken();
    // Same settings row, already cached by the call above -- no second trip.
    payment = await getOfferingPaymentLinks();
  } catch {
    // Honest failure. An empty search box that silently finds nobody would look
    // like "your name is not on the roster", which is a different problem and
    // sends people to the wrong person for help.
    failed = true;
  }

  return (
    <main className="min-h-dvh bg-ivory px-4 py-10 text-ink">
      <div className="mx-auto grid w-full max-w-md gap-6">
        <header className="text-center">
          <p className="font-sans-ui text-xs font-black uppercase tracking-[0.18em] text-cedar">{CHURCH_SHORT_NAME}</p>
          <h1 className="mt-2 text-3xl font-black leading-tight text-ink">Check in</h1>
          <p className="font-sans-ui mt-2 text-sm font-semibold text-ink/65">
            Welcome. Find your name below and we&rsquo;ll mark you present.
          </p>
        </header>

        {failed ? (
          <div className="glass-panel rounded-3xl p-5">
            <p className="font-sans-ui text-sm font-bold text-clay">
              Check-in is temporarily unavailable. Please let a member of the church team know, and they will record you by hand.
            </p>
          </div>
        ) : (
          <KioskCheckIn token={token} payment={payment} />
        )}

        {/* This page has no header and no nav, and the tab was usually opened by
            a camera, so there is no history to go back to either. */}
        <BackToHome className="pb-2" />
      </div>
    </main>
  );
}
