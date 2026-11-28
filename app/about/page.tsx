import { PublicShell } from "@/components/PublicLayout";
import { ChurchAlbum } from "@/components/ChurchAlbum";
import { publicSnapshot, readPublicDb } from "@/lib/store";

export const dynamic = "force-dynamic";

/**
 * About, built around the people rather than a stack of cards.
 *
 * The opening is the worship photograph; the story is set for reading; beliefs
 * and leadership sit in plain type; the page closes on the album. The copy the
 * church supplies is presented as written, in Settings (Admin).
 */
export default async function AboutPage() {
  const data = publicSnapshot(await readPublicDb());
  const { aboutHistory, aboutBeliefs, aboutPastors, aboutMinistries, aboutPrograms, serviceTimes, location } = data.settings;

  return (
    <PublicShell>
      <section className="relative isolate overflow-hidden bg-charcoal text-white">
        <img
          src="/mcc-involved.jpg"
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-70"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-charcoal via-charcoal/70 to-charcoal/20" aria-hidden="true" />
        <div className="relative mx-auto flex min-h-[76vh] max-w-7xl flex-col justify-end px-4 pb-14 pt-28 md:px-6 md:pb-20">
          <a
            href="/"
            className="focus-ring mb-8 inline-flex min-h-11 w-fit items-center gap-2 rounded-full border border-white/30 bg-white/10 px-4 font-sans-ui text-sm font-semibold text-white transition-colors duration-200 hover:bg-white/20"
          >
            <span aria-hidden="true">←</span> Back to Home
          </a>
          <p className="font-sans-ui text-xs font-black uppercase tracking-[0.2em] text-brass">About MCC</p>
          <h1 className="mt-4 max-w-4xl text-5xl font-black leading-[0.98] tracking-[-0.03em] md:text-7xl">
            A church family in Changchun.
          </h1>
          <p className="font-sans-ui mt-5 max-w-2xl text-lg leading-8 text-white/85">
            We meet on Sundays and Saturdays. Visitors are welcome at any gathering.
          </p>
          {(serviceTimes || location) && (
            <dl className="mt-9 grid gap-5 border-t border-white/25 pt-5 sm:grid-cols-2">
              {serviceTimes && (
                <div>
                  <dt className="font-sans-ui text-[0.68rem] font-black uppercase tracking-[0.16em] text-white/55">Gatherings</dt>
                  <dd className="font-sans-ui mt-1 text-sm leading-6 text-white/85">{serviceTimes}</dd>
                </div>
              )}
              {location && (
                <div>
                  <dt className="font-sans-ui text-[0.68rem] font-black uppercase tracking-[0.16em] text-white/55">Where</dt>
                  <dd className="font-sans-ui mt-1 text-sm leading-6 text-white/85">{location}</dd>
                </div>
              )}
            </dl>
          )}
        </div>
      </section>

      <section className="px-4 py-16 md:px-6 md:py-24">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-3xl">
            <p className="font-sans-ui text-xs font-black uppercase tracking-[0.16em] text-cedar">Our story</p>
            <h2 className="mt-3 text-3xl font-black leading-tight text-ink md:text-4xl">From a foundation stone in 2008.</h2>
            {aboutHistory ? (
              <p className="mt-6 whitespace-pre-line font-serif text-[1.06rem] leading-8 text-ink/85">{aboutHistory}</p>
            ) : (
              <p className="mt-6 font-serif text-lg leading-8 text-stone">The church&rsquo;s history is being prepared.</p>
            )}
          </div>
        </div>
      </section>

      <section className="border-t border-moss/12 px-4 py-16 md:px-6 md:py-20">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-3xl">
            <p className="font-sans-ui text-xs font-black uppercase tracking-[0.16em] text-cedar">What we believe</p>
            <h2 className="mt-3 text-3xl font-black leading-tight text-ink md:text-4xl">The faith we share.</h2>
            {aboutBeliefs ? (
              <p className="mt-6 whitespace-pre-line font-serif text-[1.06rem] leading-8 text-ink/85">{aboutBeliefs}</p>
            ) : (
              <p className="mt-6 font-serif text-lg leading-8 text-stone">The church&rsquo;s statement of faith will be published here.</p>
            )}
          </div>
        </div>
      </section>

      <section className="border-t border-moss/12 px-4 py-16 md:px-6 md:py-20">
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[minmax(0,18rem)_1fr] lg:gap-16">
          <div>
            <p className="font-sans-ui text-xs font-black uppercase tracking-[0.16em] text-cedar">Who leads the church</p>
            <h2 className="mt-3 text-3xl font-black leading-tight text-ink md:text-4xl">Pastors and leadership.</h2>
            <p className="font-sans-ui mt-3 text-sm leading-6 text-stone">The servants who have led MCC since 2008.</p>
          </div>
          <div>
            {aboutPastors ? (
              <p className="whitespace-pre-line font-serif text-[1.02rem] leading-8 text-ink/85">{aboutPastors}</p>
            ) : (
              <p className="font-serif text-lg leading-8 text-stone">The leadership team will be listed here.</p>
            )}
          </div>
        </div>
      </section>

      <section className="border-t border-moss/12 px-4 py-16 md:px-6 md:py-20">
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[minmax(0,18rem)_1fr] lg:gap-16">
          <div>
            <p className="font-sans-ui text-xs font-black uppercase tracking-[0.16em] text-cedar">Ministries and groups</p>
            <h2 className="mt-3 text-3xl font-black leading-tight text-ink md:text-4xl">Find your place to serve.</h2>
          </div>
          <div>
            {aboutMinistries ? (
              <p className="whitespace-pre-line font-serif text-[1.02rem] leading-8 text-ink/85">{aboutMinistries}</p>
            ) : (
              <p className="font-serif text-lg leading-8 text-stone">The ministries and growth groups will be listed here.</p>
            )}
          </div>
        </div>
      </section>

      <section className="border-t border-moss/12 px-4 py-16 md:px-6 md:py-20">
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[minmax(0,18rem)_1fr] lg:gap-16">
          <div>
            <p className="font-sans-ui text-xs font-black uppercase tracking-[0.16em] text-cedar">Special programs</p>
            <h2 className="mt-3 text-3xl font-black leading-tight text-ink md:text-4xl">Through the year.</h2>
          </div>
          <div>
            {aboutPrograms ? (
              <p className="whitespace-pre-line font-serif text-[1.02rem] leading-8 text-ink/85">{aboutPrograms}</p>
            ) : (
              <p className="font-serif text-lg leading-8 text-stone">The church&rsquo;s special programs will be listed here.</p>
            )}
          </div>
        </div>
      </section>

      <ChurchAlbum />
    </PublicShell>
  );
}
