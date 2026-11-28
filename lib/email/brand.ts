/**
 * The look of a MOSAIC email, and the facts it has to state correctly.
 *
 * Pure constants: nothing here touches the network, so the template module can
 * be imported by a unit test without a database.
 *
 * Colours are the site's own tokens from tailwind.config.ts. The contrast
 * figures are measured against the ivory background, and brass is a rule
 * colour only: at 2.19:1 it is not legible as text and never carries meaning.
 */

import { socialLinks } from "../churchLinks";

export const palette = {
  ivory: "#f7f3ea",
  white: "#ffffff",
  moss: "#304b43", // 8.57:1 on ivory
  ink: "#171717", // 16.19:1 on ivory
  stone: "#6a665e", // 5.16:1 on ivory
  smoke: "#e8e3d8",
  brass: "#c6a15b" // hairlines only
} as const;

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.mosaiclive.org").replace(/\/+$/, "");

/**
 * The logo is served from the live site rather than attached. Absolute URL
 * because a relative one resolves against nothing in a mail client.
 */
export const LOGO_URL = `${SITE_URL}/mcc-logo.png`;

/**
 * One source for the church's social links: the website and the email both
 * read lib/churchLinks.ts. They used to be two hand-kept lists, which is how
 * the email ended up with an Instagram handle the site did not use.
 */
export const SOCIAL_LINKS = socialLinks.map(({ label, href, detail }) => ({
  label,
  href,
  detail: detail || ""
}));

export type ChurchDetails = {
  serviceTimes: string;
  location: string;
  address: string;
  addressZh: string;
};

/**
 * Used when the settings read fails. These are the strings the live site shows
 * today; a stale address in an email is worse than none, so they are kept
 * beside the site's own copy and updated together with it.
 */
export const FALLBACK_CHURCH: ChurchDetails = {
  serviceTimes: "Sunday Bible Study 11:30 AM, Sunday Service 12:00 PM, Saturday Morning Glory 8:00 AM",
  location: "Yunyou Road, Changchun, Jilin Province",
  address:
    "Yunyou Road Christian Church Living Water Hall — Northwest Gate, Yunyou Road, Caizhi Street, Changchun City, Jilin Province, China",
  addressZh: "吉林省长春市彩织街云游路 基督教活水堂（西北门）"
};
