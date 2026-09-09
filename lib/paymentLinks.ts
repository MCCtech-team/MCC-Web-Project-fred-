import type { PaymentQrSetting } from "./types";

/**
 * Turning an offering QR into something you can tap.
 *
 * A code on a screen is useless to the person holding that screen -- they
 * cannot scan it -- and roughly nine in ten of our visitors are on a phone. So
 * each code also carries the payload it encodes, and the payload is a link.
 *
 * The payloads are read out of the uploaded images once and stored in settings
 * (`alipayPaymentUrl`, `wechatPaymentUrl`) rather than decoded at render time:
 * decoding a PNG on every page view, to recover a string that changes about
 * once a year, is a lot of work to avoid one settings field. Replace the image
 * and you replace the link, in the same admin form.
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

/**
 * The link behind a code, or "" when the church has not supplied one.
 *
 * **These two are not equally reliable, and the UI has to say so.**
 *
 * Alipay's payload is an ordinary `https://qr.alipay.com/…` URL. Tapping it on
 * a phone with Alipay installed hands off to the app and lands on the payment
 * screen, exactly as scanning would. On a desktop it opens Alipay's own page,
 * which shows the code. Either way it behaves.
 *
 * WeChat's payload is a `wxp://` face-to-face code, and Tencent deliberately
 * restricts payment deep links that originate outside WeChat -- it is an
 * anti-fraud measure, not an oversight. It may open the app; it may do nothing
 * at all, depending on the phone and on whether the page was opened inside
 * WeChat's own browser. So the WeChat card keeps a visible fallback: long-press
 * the image and use "Extract QR code", or WeChat › Scan › Album. Never present
 * that tap as though it were guaranteed.
 */
export function paymentAppLink(
  method: PaymentQrSetting["paymentMethod"],
  settings: PaymentSettings | undefined
): string {
  if (!settings) return "";
  if (method === "alipay") return String(settings.alipayPaymentUrl || "");
  if (method === "wechat") return String(settings.wechatPaymentUrl || "");
  return "";
}

/** True where tapping is a best effort rather than a promise. See above. */
export function paymentLinkIsBestEffort(method: PaymentQrSetting["paymentMethod"]): boolean {
  return method === "wechat";
}
