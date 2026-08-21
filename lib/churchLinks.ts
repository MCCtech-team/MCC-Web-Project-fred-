/**
 * Where the church lives outside this site.
 *
 * Constants rather than settings rows: these are the congregation's own
 * identity, and the settings table currently answers "Mosaic Live" to
 * churchName, mission and vision, so reading from it would put the software's
 * name where the church's belongs.
 *
 * NOTHING CONFIDENTIAL BELONGS IN THIS FILE. In particular the Zoom **host
 * key** is deliberately absent and must never be added: it grants host control
 * of a meeting to whoever holds it, and anything in here is served to the
 * public web and indexed. The meeting passcode is a different matter -- it is
 * already embedded in the join URL Zoom itself generates, so publishing the
 * link publishes the passcode either way.
 */

export const CHURCH_NAME = "MOSAIC Christian Community";
export const CHURCH_SHORT_NAME = "MCC";
/** Full form, for the places that have room to introduce the church properly. */
export const CHURCH_FULL_NAME = `${CHURCH_NAME} (${CHURCH_SHORT_NAME})`;

export type ChurchLink = {
  key: string;
  label: string;
  href: string;
  /** Shown under the label where a visitor needs more than the name. */
  detail?: string;
};

export const socialLinks: ChurchLink[] = [
  {
    key: "youtube",
    label: "YouTube",
    href: "https://youtube.com/@MosaicChristianCommunity",
    detail: "Sermons and services"
  },
  {
    key: "instagram",
    label: "Instagram",
    href: "https://www.instagram.com/mosaicchristian",
    detail: "Church life in pictures"
  },
  {
    key: "facebook",
    label: "Facebook",
    href: "https://www.facebook.com/share/1DE7wtzX7g/",
    detail: "News and community"
  }
];

/**
 * The online service room.
 *
 * `meetingId` and `passcode` are listed for anyone joining from the Zoom app
 * rather than the link. The host key is not here and never should be.
 */
export const zoomMeeting = {
  href: "https://us06web.zoom.us/j/85667497618?pwd=kjLwAOP7jZkYb16aikeKAGryXaegAq.1",
  meetingId: "856 6749 7618",
  passcode: "mosaic"
};
