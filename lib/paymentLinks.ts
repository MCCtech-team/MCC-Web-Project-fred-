import type { PaymentQrSetting } from "./types";

/**
 * Turning an offering QR into something you can tap.
 *
 * A code on a screen is useless to the person holding that screen -- they
 * cannot scan it -- and roughly nine in ten of our visitors are on a phone. So
 * each code also offers a way into the app.
 *
 * The two apps do NOT work the same way, and pretending otherwise is what broke
 * the first version of this file.
 */

/** What the church calls each method. `label` is "Offering" for both, which told nobody anything. */
export function paymentMethodLabel(method: PaymentQrSetting["paymentMethod"]): string {
  if (method === "alipay") return "Alipay";
  if (method === "wechat") return "WeChat";
  return "Giving";
}

type PaymentSettings = {
  alipayPaymentUrl?: string;
  wechatPaymentUrl?: string;
};

export type PaymentAction = {
  /** Where the tap goes. "" means do not render a link at all. */
  href: string;
  /** The words on the tap target. */
  cta: string;
  /**
   * The manual path, shown when the tap cannot be relied on to finish the job.
   * "" means the tap is the whole story.
   */
  note: string;
};

/**
 * WeChat's own scanner.
 *
 * `weixin://` is a scheme WeChat registers; `wxp://` is NOT. That distinction is
 * the entire bug in the first version of this: the QR's payload is a
 * `wxp://f2f0...` face-to-face code, which is the string WeChat's scanner
 * expects to READ. It is not a URL any phone knows how to open, so tapping it
 * did nothing at all while Alipay -- whose payload happens to be a genuine
 * `https://qr.alipay.com/...` URL -- worked first time.
 *
 * There is no external deep link to a personal WeChat receive code. Tencent
 * does not offer one; payment links that originate outside WeChat are
 * restricted on purpose. `dl/scan` opens the scanner, which is one tap from the
 * album, and that is the shortest honest route from this page to paying.
 */
const WECHAT_SCANNER = "weixin://dl/scan";

/**
 * How to hand one code off to its app.
 *
 * Alipay: the stored payload is an ordinary https URL, so the tap lands on the
 * payment screen exactly as scanning would, and there is nothing to explain.
 *
 * WeChat: the tap opens WeChat's scanner. Getting from there to paying needs
 * the code itself, which is why the note tells the giver to press and hold it
 * first -- inside WeChat's own browser that offers "Extract QR code" and
 * finishes the job outright; anywhere else it saves the image, and the album
 * button in the scanner picks it up.
 */
export function paymentAction(
  method: PaymentQrSetting["paymentMethod"],
  settings: PaymentSettings | undefined
): PaymentAction {
  if (method === "alipay") {
    const href = String(settings?.alipayPaymentUrl || "");
    return href ? { href, cta: "Tap to open Alipay", note: "" } : { href: "", cta: "", note: "" };
  }

  if (method === "wechat") {
    const stored = String(settings?.wechatPaymentUrl || "");
    // If the church ever swaps in a merchant code whose payload is a real URL,
    // link straight to it -- that WOULD hand off properly. A wxp:// payload
    // cannot, so it falls through to the scanner.
    if (/^https?:\/\//i.test(stored)) {
      return { href: stored, cta: "Tap to open WeChat", note: "" };
    }
    return {
      href: WECHAT_SCANNER,
      cta: "Open WeChat",
      // Deliberately short. The full instruction ("choose Extract QR code, or
      // save it and pick it from Album in the scanner") is accurate but ran to
      // five lines in a card 166px wide and buried the button under it. "Extract
      // or save" covers both cases -- inside WeChat's browser a long press
      // offers the first, everywhere else the second.
      note: "Press and hold the code to extract or save it."
    };
  }

  return { href: "", cta: "", note: "" };
}
