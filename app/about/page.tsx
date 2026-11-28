import { PageHero, PublicShell } from "@/components/PublicLayout";
import { ComingSoon } from "@/components/ComingSoon";
import { publicSnapshot, readPublicDb } from "@/lib/store";

export const dynamic = "force-dynamic";

/**
 * The About page the church asked for.
 *
 * The copy is edited in Admin, Settings (our story, what we believe, pastors),
 * so it can change without a deploy. Until a section is written it shows the
 * same "Coming soon" card as the rest of the site rather than an empty panel.
 */
export default async function AboutPage() {
  const data = publicSnapshot(await readPublicDb());
  const { aboutHistory, aboutBeliefs, aboutPastors, vision } = data.settings;

  return (
    <PublicShell>
      <PageHero
        eyebrow="About"
        title="A church that knows its people."
        text="Who we are, what we believe, and the people who serve this congregation."
      />

      <section className="px-4 py-16 md:px-6">
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
          <div>
            <p className="font-sans-ui text-xs font-black uppercase tracking-[0.16em] text-cedar">Our story</p>
            {aboutHistory ? (
              <p className="font-sans-ui mt-4 whitespace-pre-line text-lg leading-8 text-stone">{aboutHistory}</p>
            ) : (
              <div className="mt-4">
                <ComingSoon title="Our story" text="The church's history will be published here." />
              </div>
            )}
          </div>
          <div className="grid gap-4">
            <img
              src="/mcc-activity.jpg"
              alt="Members of the congregation in a church discussion with microphones"
              loading="lazy"
              className="aspect-video w-full rounded-[1.6rem] object-cover"
            />
            <img
              src="/mcc-involved.jpg"
              alt="Sunday worship service with the preacher at the pulpit and the band"
              loading="lazy"
              className="aspect-video w-full rounded-[1.6rem] object-cover"
            />
          </div>
        </div>
      </section>

      <section className="px-4 pb-20 md:px-6">
        <div className="mx-auto grid max-w-7xl gap-4 md:grid-cols-3">
          <div>
            {aboutBeliefs ? (
              <article className="surface-panel h-full rounded-[1.6rem] p-5 md:p-6">
                <p className="font-sans-ui text-xs font-black uppercase tracking-[0.16em] text-cedar">What we believe</p>
                <p className="font-sans-ui mt-4 whitespace-pre-line leading-7 text-stone">{aboutBeliefs}</p>
              </article>
            ) : (
              <ComingSoon title="What we believe" text="The church's statement of faith will be published here." />
            )}
          </div>
          <div>
            {vision ? (
              <article className="surface-panel h-full rounded-[1.6rem] p-5 md:p-6">
                <p className="font-sans-ui text-xs font-black uppercase tracking-[0.16em] text-cedar">Our vision</p>
                <p className="font-sans-ui mt-4 whitespace-pre-line leading-7 text-stone">{vision}</p>
              </article>
            ) : (
              <ComingSoon title="Our vision" text="The church's vision will be published here." />
            )}
          </div>
          <div>
            {aboutPastors ? (
              <article className="surface-panel h-full rounded-[1.6rem] p-5 md:p-6">
                <p className="font-sans-ui text-xs font-black uppercase tracking-[0.16em] text-cedar">Pastors and leadership</p>
                <p className="font-sans-ui mt-4 whitespace-pre-line leading-7 text-stone">{aboutPastors}</p>
              </article>
            ) : (
              <ComingSoon title="Pastors and leadership" text="The leadership team will be published here." />
            )}
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
