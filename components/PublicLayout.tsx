import type { ReactNode } from "react";
import { ExternalLink } from "lucide-react";
import { ScrollHeader } from "./ScrollHeader";
import { FloatingChat } from "./FloatingChat";
import { BackButton } from "./BackButton";

const navLinks = [
  ["Home", "/"],
  ["Events", "/events"],
  ["Departments", "/departments"],
  ["Bible Plan", "/bible-plan"],
  ["Resources", "/resources"],
  ["Giving", "/giving"],
  ["Visit", "/visit"]
] as const;

/**
 * The congregation's name, as distinct from "Mosaic Live", which is the software.
 *
 * A tester reported they could not tell the site belonged to a church. The cause
 * was that this name existed nowhere as text -- only inside the logo bitmap,
 * whose three-line wordmark renders at roughly 8px cap height in the header, and
 * in that image's alt attribute. The visible header text said "MOSAIC LIVE",
 * which reads as a product.
 *
 * Deliberately a constant rather than settings.churchName: that database field
 * currently holds "Mosaic Live" too, as do settings.mission and settings.vision,
 * so reading from it would reintroduce the same problem.
 */
const CHURCH_NAME = "Mosaic Christian Community";

export function PublicShell({ children, footerText }: { children: ReactNode; footerText?: string }) {
  return (
    <main className="bg-ivory text-ink">
      <ScrollHeader>
        <a href="/" className="focus-ring flex min-h-12 items-center gap-3">
          <LogoPlate small />
          {/* Was `hidden … sm:inline`, so on a phone the header carried no words
              at all -- only the logo plate, whose wordmark is too small to read.
              Now it always renders, wrapping to two lines on narrow screens
              instead of disappearing. */}
          <span className="border-l border-white/20 pl-3 text-[0.8rem] font-semibold leading-tight tracking-[0.1em] text-white/85 sm:text-sm sm:tracking-[0.14em]">
            {CHURCH_NAME}
          </span>
        </a>
        <nav className="hidden items-center gap-1 lg:flex">
          {navLinks.map(([label, href]) => (
            <a key={href} href={href} className="focus-ring min-h-10 rounded-full px-3 py-2 text-sm font-semibold text-white/74 transition-[background-color,color,transform,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:bg-white/10 hover:text-white active:scale-[0.96]">
              {label}
            </a>
          ))}
        </nav>
      </ScrollHeader>
      {children}
      <PublicFooter text={footerText} />
      {/* The assistant is a floating launcher rather than a block inside the
          homepage hero, so it is reachable from every public page instead of
          only the one. */}
      <FloatingChat />
      {/* Below lg the header nav is hidden, so without this a phone visitor had
          nothing to navigate with but the logo. */}
      <BackButton />
    </main>
  );
}

export function LogoPlate({ small = false, footer = false }: { small?: boolean; footer?: boolean }) {
  const sizeClass = footer ? "h-[58px] w-[156px]" : small ? "h-11 w-[118px]" : "h-[70px] w-[190px]";
  return (
    <span className={`relative isolate flex shrink-0 items-center justify-center overflow-hidden rounded-[1.4rem] bg-[linear-gradient(135deg,rgba(255,255,255,0.96),rgba(247,238,214,0.92),rgba(255,255,255,0.86))] p-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.78),0_22px_58px_rgba(0,0,0,0.22)] backdrop-blur-xl transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.82),0_28px_76px_rgba(0,0,0,0.28),0_0_42px_rgba(198,161,91,0.24)] active:scale-[0.96] ${sizeClass}`}>
      <span className="absolute inset-0 -z-10 rounded-[inherit] bg-white/42" />
      <img src="/mcc-logo.png" alt="Mosaic Christian Community logo" className="relative z-10 h-full w-full object-contain p-1" />
    </span>
  );
}

/**
 * Hero for every public page except the homepage.
 *
 * This used to render the building photo at `opacity-45 blur-[3px]` under a
 * scrim ramping from 46% to 82% black. Composited, the brightest sky pixel came
 * out around 27% grey at the top and 15% at the bottom, and mid-tone stone
 * around 10-14% -- so the building, the doves and the windows were crushed to
 * nothing and the only thing that survived was the saturated red of the crosses
 * on the gable and steeple. A tester described the page as "too dim (looks
 * moody)" with "the only visible thing there is the redcross", and separately
 * could not tell it was a church. Both were this one treatment.
 *
 * The layers below are the homepage's, from HeroBackdrop in HeroExperience.tsx,
 * which has always shown the same photograph legibly: full opacity, a warm gold
 * bloom, a lighter three-stop scrim that only goes dark at the very bottom to
 * seat the text, and a top light lift. The homepage affords that because its
 * title carries `.hero-title`'s text-shadow, so the <h1> here takes that class
 * too rather than needing the heavy scrim back.
 */
/** `text` is optional: some pages carry their explanation in the body instead. */
export function PageHero({ eyebrow, title, text }: { eyebrow: string; title: string; text?: string }) {
  return (
    <section className="cinematic-grain relative overflow-hidden bg-black px-4 pb-10 pt-28 text-white md:px-6 md:pb-20 md:pt-36">
      <div className="absolute inset-0 scale-[1.04] bg-[url('/website-bg4.png')] bg-cover bg-center" aria-hidden="true" />
      <div className="absolute inset-[-3%] bg-[radial-gradient(circle_at_50%_28%,rgba(214,163,61,0.24),transparent_38%)]" aria-hidden="true" />
      <div className="absolute inset-0 bg-black/28" aria-hidden="true" />
      <div
        className="absolute inset-0 bg-[linear-gradient(180deg,rgba(18,18,17,0.20)_0%,rgba(28,24,18,0.30)_45%,rgba(10,10,9,0.74)_100%),linear-gradient(90deg,rgba(8,10,10,0.32)_0%,rgba(214,163,61,0.08)_48%,rgba(8,10,10,0.32)_100%)]"
        aria-hidden="true"
      />
      <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-white/10 to-transparent" aria-hidden="true" />
      <div className="relative z-10 mx-auto max-w-7xl">
        {/* Says what this place is, on every page, above the page's own label. */}
        <p className="font-sans-ui text-xs font-black uppercase tracking-[0.24em] text-white/70 drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)]">
          {CHURCH_NAME}
        </p>
        <p className="font-sans-ui mt-3 text-sm font-bold uppercase tracking-[0.22em] text-brass drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)]">
          {eyebrow}
        </p>
        <h1 className="hero-title mt-4 max-w-4xl text-4xl font-black leading-[0.98] md:text-7xl md:leading-[0.95]">{title}</h1>
        {text && (
          <p className="font-sans-ui mt-4 max-w-2xl leading-7 text-white/85 drop-shadow-[0_2px_12px_rgba(0,0,0,0.75)] md:mt-5 md:text-lg md:leading-8">
            {text}
          </p>
        )}
      </div>
    </section>
  );
}

/**
 * Footer column labels.
 *
 * These were `font-bold text-brass` -- the same brass used for actual links in
 * this footer, including the Admin Portal anchor directly beneath one of them.
 * A tester reported "'Platform', from my side, it's not opening when I click":
 * nothing was broken, there is no /platform route and never was. It simply
 * looked like a link. Muted, spaced and small, these now read as labels, which
 * leaves brass meaning "link" and nothing else.
 */
const footerHeading = "text-xs font-black uppercase tracking-[0.18em] text-white/45";

export function PublicFooter({ text }: { text?: string }) {
  return (
    <footer className="bg-charcoal px-4 py-12 text-white md:px-6">
      <div className="mx-auto grid max-w-7xl gap-8 md:grid-cols-[1.1fr_0.9fr_0.8fr]">
        <div>
          <LogoPlate footer />
          {/* The church first, the software second. This column previously
              opened with the platform sentence, so the last thing a visitor
              read on the page was a description of admin tooling. */}
          <p className="font-sans-ui mt-5 text-lg font-bold text-white">{CHURCH_NAME}</p>
          <p className="font-sans-ui mt-2 max-w-md leading-7 text-white/66">
            Mosaic Live is the digital layer for church communication, spiritual rhythm, visitor care, and admin operations.
          </p>
        </div>
        <div className="font-sans-ui">
          <h3 className={footerHeading}>Church links</h3>
          {/* min-h-11 because these were 24px tall -- comfortably under the 44px
              touch target a thumb needs, and stacked close enough together to
              mis-tap. */}
          <div className="mt-3 grid grid-cols-2 text-white/70 md:grid-cols-1">
            {navLinks.slice(1).map(([label, href]) => (
              <a key={href} href={href} className="focus-ring flex min-h-11 items-center transition-colors duration-200 hover:text-white">
                {label}
              </a>
            ))}
          </div>
        </div>
        <div className="font-sans-ui">
          <h3 className={footerHeading}>Platform</h3>
          <p className="mt-4 leading-7 text-white/68">{text || "Built and supported by CreaQ Technologies for Mosaic Live."}</p>
          <a className="focus-ring mt-3 inline-flex min-h-11 items-center gap-2 font-semibold text-brass transition-colors duration-200 hover:text-white" href="/admin">
            Admin Portal <ExternalLink size={15} aria-hidden="true" />
          </a>
        </div>
      </div>
    </footer>
  );
}

export function SectionIntro({ eyebrow, title, text }: { eyebrow: string; title: string; text: string }) {
  return (
    <div className="max-w-2xl">
      <p className="font-sans-ui text-sm font-bold uppercase tracking-[0.22em] text-cedar">{eyebrow}</p>
      <h2 className="mt-3 text-4xl font-black leading-tight md:text-5xl">{title}</h2>
      <p className="font-sans-ui mt-4 text-lg leading-8 text-stone">{text}</p>
    </div>
  );
}

export function ContentCard({ children }: { children: ReactNode }) {
  return <article className="surface-panel rounded-[1.6rem] p-5 md:p-6">{children}</article>;
}
