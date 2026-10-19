import type { Metadata } from "next";
import { PageHero, PublicShell } from "@/components/PublicLayout";
import { CHURCH_FULL_NAME } from "@/lib/churchLinks";

export const metadata: Metadata = {
  title: "Accessibility · Mosaic Christian Community",
  description: "How this website aims to work for everyone, and how to tell us when it does not."
};

export default function AccessibilityPage() {
  return (
    <PublicShell>
      <PageHero
        eyebrow="Accessibility"
        title="A place for everyone online too"
        text={`How ${CHURCH_FULL_NAME} is working to make this website usable by everyone.`}
      />
      <section className="px-4 py-16 md:px-6">
        <div className="mx-auto grid max-w-3xl gap-8 text-ink">
          <div>
            <h2 className="text-2xl font-black">Our target</h2>
            <p className="mt-3 leading-8 text-ink/80">
              This site aims to meet the Web Content Accessibility Guidelines (WCAG) 2.2 at Level AA.
              That covers keyboard use, screen readers, zoom to 200%, colour contrast, clear labels,
              and touch targets large enough to use comfortably on a phone.
            </p>
          </div>

          <div>
            <h2 className="text-2xl font-black">What we have changed</h2>
            <ul className="mt-3 grid gap-2 leading-8 text-ink/80">
              <li>A skip link lets keyboard users reach the page content without tabbing through the header.</li>
              <li>Every form control has a programmatic label, and status messages are announced politely.</li>
              <li>Dialogs keep focus inside them while open and close with Escape.</li>
              <li>The back-to-top button leaves the tab order while it is hidden.</li>
              <li>Footer labels and body text use contrast levels that meet AA.</li>
              <li>Motion respects the operating system&rsquo;s reduced-motion setting.</li>
            </ul>
          </div>

          <div>
            <h2 className="text-2xl font-black">What we know is not perfect</h2>
            <p className="mt-3 leading-8 text-ink/80">
              Automated checks catch only part of the picture. A manual screen-reader and keyboard walk
              is still needed, and some content &mdash; photographs, uploaded flyers, and material written by
              church members &mdash; may not have complete alternative text. If something is hard to use,
              please tell us rather than working around it.
            </p>
          </div>

          <div>
            <h2 className="text-2xl font-black">Tell us about a barrier</h2>
            <p className="mt-3 leading-8 text-ink/80">
              Use the visitor follow-up form on the <a className="font-semibold text-moss underline" href="/visit">Visit page</a> and
              mention accessibility. Please say which page you were on, what you were trying to do, and
              what happened. We will reply and, where possible, fix it. If you need information from
              this site in another format, ask through the same form and we will arrange it.
            </p>
          </div>

          <p className="text-sm font-semibold text-ink/60">Last reviewed: 19 October 2026.</p>
        </div>
      </section>
    </PublicShell>
  );
}
