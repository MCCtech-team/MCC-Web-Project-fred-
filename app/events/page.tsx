import { CalendarDays, Clock, MapPin } from "lucide-react";
import { ContentCard, PageHero, PublicShell } from "@/components/PublicLayout";
import { publicSnapshot, readPublicDb } from "@/lib/store";
import { ComingSoon } from "@/components/ComingSoon";

export const dynamic = "force-dynamic";

export default async function EventsPage() {
  // Keep the raw result so a failed settings read can be told apart from a
  // genuinely empty programs field; publicSnapshot drops the error flags.
  const db = await readPublicDb();
  const data = publicSnapshot(db);
  const events = data.events;
  const programs = data.settings.aboutPrograms?.trim() || "";
  return (
    <PublicShell>
      <PageHero eyebrow="Events" title="What&rsquo;s coming up." text="Services, gatherings and special days &mdash; when they are, where they are, and who they are for. You are welcome at all of them." />
      <section className="px-4 py-16 md:px-6">
        <div className="mx-auto grid max-w-7xl gap-4">
          <ContentCard>
            <div className="grid gap-6 lg:grid-cols-[minmax(0,18rem)_1fr] lg:gap-12">
              <div>
                <p className="font-sans-ui text-xs font-black uppercase tracking-[0.16em] text-cedar">Special programs</p>
                <h2 className="mt-3 text-3xl font-black leading-tight text-ink md:text-4xl">Through the year.</h2>
              </div>
              <div>
                {db.dataError ? (
                  <p className="font-serif text-lg leading-8 text-stone">This section could not be loaded just now. Please check back shortly.</p>
                ) : programs ? (
                  <p className="whitespace-pre-line font-serif text-[1.02rem] leading-8 text-ink/85">{programs}</p>
                ) : (
                  <p className="font-serif text-lg leading-8 text-stone">The church&rsquo;s special programs for the year will be listed here.</p>
                )}
              </div>
            </div>
          </ContentCard>
          {events.length ? events.map((event) => (
            <ContentCard key={event.id}>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="font-sans-ui text-xs font-black uppercase tracking-[0.16em] text-cedar">{event.category}</p>
                  <h2 className="mt-2 text-3xl font-black">{event.title}</h2>
                  <p className="font-sans-ui mt-3 max-w-3xl leading-7 text-stone">{event.description}</p>
                </div>
                <span className="rounded-full bg-brass/15 px-3 py-1 text-sm font-bold text-cedar">{event.recurrence}</span>
              </div>
              <div className="font-sans-ui mt-5 flex flex-wrap gap-4 text-sm font-bold text-ink/70">
                <span className="inline-flex items-center gap-2"><CalendarDays size={16} /> {event.date}</span>
                <span className="inline-flex items-center gap-2"><Clock size={16} /> {event.time || "Time pending"}</span>
                <span className="inline-flex items-center gap-2"><MapPin size={16} /> {event.location || "Location pending"}</span>
              </div>
            </ContentCard>
          )) : (
            <ComingSoon title="Upcoming events" text="Special services and church-wide dates will appear here as they are confirmed." />
          )}
        </div>
      </section>
    </PublicShell>
  );
}
