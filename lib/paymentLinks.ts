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
 * Open WeChat. Nothing more, because nothing more works.
 *
 * Three things were tried here, in order, and the first two failed on a real
 * phone:
 *
 * 1. `wxp://f2f0...`, the QR's own payload. Inert -- that string is what
 *    WeChat's scanner expects to READ, not a URL any phone registers a handler
 *    for. Alipay worked first time only because its payload happens to be a
 *    genuine `https://qr.alipay.com/...` link.
 * 2. `weixin://dl/scan`, widely cited as opening the scanner. WeChat opens and
 *    then shows its own "Sorry, this page is not available" error, which reads
 *    to the giver as the church's code being broken -- worse than no button.
 * 3. Bare `weixin://`. No path to fail to resolve, so the app simply opens.
 *
 * There is no external deep link to a personal WeChat receive code. Tencent
 * restricts payment links originating outside WeChat on purpose, and no scheme
 * gets around it. The long press on the code is what actually completes a
 * payment; this button only saves the giver from finding WeChat themselves.
 */
const WECHAT_APP = "weixin://";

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
      href: WECHAT_APP,
      cta: "Open WeChat",
      // Ordered the way it has to be done: save the code FIRST, because the
      // album is where WeChat's scanner will look for it. Kept short -- the
      // fully spelled-out version ran to five lines in a card 166px wide and
      // buried the button underneath it.
      note: "Press and hold the code to save it, then use Scan › Album in WeChat."
    };
  }

  return { href: "", cta: "", note: "" };
}
