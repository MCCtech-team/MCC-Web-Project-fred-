import { Facebook, Instagram, Video, Youtube } from "lucide-react";
import { socialLinks, zoomMeeting } from "@/lib/churchLinks";

const icons: Record<string, typeof Youtube> = {
  youtube: Youtube,
  instagram: Instagram,
  facebook: Facebook,
  zoom: Video
};

/**
 * Each platform's own brand colour, so the row is recognisable at a glance
 * rather than four identical brass discs.
 *
 * Instagram is a gradient rather than a flat colour because that is its mark --
 * the flat pink alone reads as the wrong brand. The glyphs are white on all
 * four, which clears WCAG AA against every one of these backgrounds.
 */
const brand: Record<string, string> = {
  youtube: "bg-[#FF0000] hover:bg-[#e60000]",
  instagram:
    "bg-[linear-gradient(45deg,#F58529,#DD2A7B_45%,#8134AF_70%,#515BD4)] hover:brightness-110",
  facebook: "bg-[#1877F2] hover:bg-[#1466d8]",
  zoom: "bg-[#0B5CFF] hover:bg-[#0a50e0]"
};

/**
 * Where to find the church between Sundays: a horizontal row of brand icons.
 *
 * Icon-only, so each one carries an aria-label and a title -- without them the
 * links would be unreadable to a screen reader and unlabelled on hover, since
 * there is no visible text to fall back on.
 *
 * Every link opens in a new tab with rel="noreferrer", which keeps the
 * referring URL out of a third party's analytics.
 */
export function ChurchSocials({ className = "" }: { className?: string }) {
  const links = [
    ...socialLinks,
    { key: "zoom", label: "Join a service on Zoom", href: zoomMeeting.href }
  ];

  return (
    <div className={`flex flex-row flex-wrap items-center gap-3 ${className}`}>
      {links.map((link) => {
        const Icon = icons[link.key] || Video;
        return (
          <a
            key={link.key}
            href={link.href}
            target="_blank"
            rel="noreferrer"
            aria-label={link.label}
            title={link.label}
            className={`focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-full text-white shadow-[0_6px_18px_rgba(0,0,0,0.28)] transition-[background-color,filter,transform,box-shadow] duration-200 ease-house hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(0,0,0,0.34)] active:translate-y-0 active:scale-[0.96] ${brand[link.key] || "bg-white/10"}`}
          >
            <Icon size={19} aria-hidden="true" />
          </a>
        );
      })}
    </div>
  );
}
