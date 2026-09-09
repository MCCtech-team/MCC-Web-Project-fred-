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
 * WeChat gets NO button. This is settled, and here is the evidence, so nobody
 * spends another afternoon on it.
 *
 * Three schemes were tried against a real phone. All three failed:
 *
 * 1. `wxp://f2f0...`, the QR's own payload -- inert. That string is what
 *    WeChat's scanner expects to READ, not a URL any phone registers a handler
 *    for. Alipay works only because its payload happens to be a genuine
 *    `https://qr.alipay.com/...` link, which is a coincidence of format, not a
 *    thing the two apps have in common.
 * 2. `weixin://dl/scan` -- WeChat opens, then shows its own "Sorry, this page
 *    is not available".
 * 3. Bare `weixin://` -- WeChat opens on the Chats tab. No error, but no closer
 *    to paying either.
 *
 * There is no external deep link to a personal WeChat receive code. Tencent
 * restricts payment links that originate outside WeChat on purpose. A button
 * that dumps someone in their message list looks broken, so there is not one:
 * the long press on the code is the whole route, and the note says so.
 *
 * The ONE thing that would change this is a WeChat Pay MERCHANT account, whose
 * code carries a real URL. `paymentAction` already links straight to that if
 * `wechatPaymentUrl` is ever an http(s) address -- no code change needed.
 */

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
    // No href on purpose -- see above. The note is the whole instruction.
    return {
      href: "",
      cta: "",
      // Covers both cases in one line: inside WeChat's own browser a long press
      // offers "Extract QR code" and finishes outright; anywhere else it saves
      // the image, and Scan › Album picks it up.
      note: "Press and hold the code to extract it, or save it and use Scan › Album in WeChat."
    };
  }

  return { href: "", cta: "", note: "" };
}
