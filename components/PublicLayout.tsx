import type { ReactNode } from "react";
import { ExternalLink } from "lucide-react";
import { ScrollHeader } from "./ScrollHeader";

const navLinks = [
  ["Home", "/"],
  ["Events", "/events"],
  ["Departments", "/departments"],
  ["Bible Plan", "/bible-plan"],
  ["Resources", "/resources"],
  ["Giving", "/giving"],
  ["Visit", "/visit"]
] as const;

export function PublicShell({ children, footerText }: { children: ReactNode; footerText?: string }) {
  return (
    <main className="bg-ivory text-ink">
      <ScrollHeader>
        <a href="/" className="focus-ring flex min-h-12 items-center gap-3">
          <LogoPlate small />
          <span className="hidden border-l border-white/20 pl-3 text-sm font-semibold tracking-[0.18em] text-white/78 sm:inline">
            MOSAIC LIVE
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

export function PageHero({ eyebrow, title, text }: { eyebrow: string; title: string; text: string }) {
  return (
    <section className="cinematic-grain relative overflow-hidden bg-charcoal px-4 pb-16 pt-32 text-white md:px-6 md:pb-20 md:pt-36">
      <div className="absolute inset-0 scale-[1.04] bg-[url('/website-bg4.png')] bg-cover bg-center opacity-45 blur-[3px]" aria-hidden="true" />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(20,20,18,0.46),rgba(20,20,18,0.82))]" aria-hidden="true" />
      <div className="relative z-10 mx-auto max-w-7xl">
        <p className="font-sans-ui text-sm font-bold uppercase tracking-[0.22em] text-brass">{eyebrow}</p>
        <h1 className="mt-4 max-w-4xl text-5xl font-black leading-[0.95] md:text-7xl">{title}</h1>
        <p className="font-sans-ui mt-5 max-w-2xl text-lg leading-8 text-white/76">{text}</p>
      </div>
    </section>
  );
}

export function PublicFooter({ text }: { text?: string }) {
  return (
    <footer className="bg-charcoal px-4 py-12 text-white md:px-6">
      <div className="mx-auto grid max-w-7xl gap-8 md:grid-cols-[1.1fr_0.9fr_0.8fr]">
        <div>
          <LogoPlate footer />
          <p className="font-sans-ui mt-5 max-w-md leading-7 text-white/66">
            Mosaic Live is the digital layer for church communication, spiritual rhythm, visitor care, and admin operations.
          </p>
        </div>
        <div className="font-sans-ui">
          <h3 className="font-bold text-brass">Church links</h3>
          <div className="mt-4 grid gap-2 text-white/70">
            {navLinks.slice(1).map(([label, href]) => <a key={href} href={href}>{label}</a>)}
          </div>
        </div>
        <div className="font-sans-ui">
          <h3 className="font-bold text-brass">Platform</h3>
          <p className="mt-4 leading-7 text-white/68">{text || "Built and supported by CreaQ Technologies for Mosaic Live."}</p>
          <a className="mt-4 inline-flex items-center gap-2 font-semibold text-brass" href="/admin">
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
