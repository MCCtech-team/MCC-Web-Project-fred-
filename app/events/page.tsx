import { CalendarDays, Clock, MapPin } from "lucide-react";
import { ContentCard, PageHero, PublicShell } from "@/components/PublicLayout";
import { publicSnapshot, readPublicDb } from "@/lib/store";
import { ComingSoon } from "@/components/ComingSoon";

export const dynamic = "force-dynamic";

export default async function EventsPage() {
  const data = publicSnapshot(await readPublicDb());
  const events = data.events;
  const rhythms = [
    { title: "Sunday Bible Study", date: "Weekly Sunday", time: "11:30 AM", location: data.settings.location },
    { title: "Sunday Service", date: "Weekly Sunday", time: "12:00 PM", location: data.settings.location },
    { title: "Saturday Morning Glory", date: "Weekly Saturday", time: "8:00 AM", location: data.settings.location }
  ];
  return (
    <PublicShell>
      <PageHero eyebrow="Events" title="What&rsquo;s coming up." text="Services, gatherings and special days &mdash; when they are, where they are, and who they are for. You are welcome at all of them." />
      <section className="px-4 py-16 md:px-6">
        <div className="mx-auto grid max-w-7xl gap-4">
          <div className="grid gap-4 md:grid-cols-3">
            {rhythms.map((item) => (
              <ContentCard key={item.title}>
                <p className="font-sans-ui text-xs font-black uppercase tracking-[0.16em] text-cedar">Recurring rhythm</p>
                <h2 className="mt-2 text-2xl font-black">{item.title}</h2>
                <div className="font-sans-ui mt-4 grid gap-2 text-sm font-bold text-ink/70">
                  <span className="inline-flex items-center gap-2"><CalendarDays size={16} /> {item.date}</span>
                  <span className="inline-flex items-center gap-2"><Clock size={16} /> {item.time}</span>
                  <span className="inline-flex items-center gap-2"><MapPin size={16} /> {item.location}</span>
                </div>
              </ContentCard>
            ))}
          </div>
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
