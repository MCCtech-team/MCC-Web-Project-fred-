import { BookOpen, Flame, Heart, ListChecks } from "lucide-react";
import { ContentCard, PageHero, PublicShell } from "@/components/PublicLayout";
import { publicSnapshot, readPublicDb } from "@/lib/store";
import { ComingSoon } from "@/components/ComingSoon";

export const dynamic = "force-dynamic";

export default async function BiblePlanPage() {
  const data = publicSnapshot(await readPublicDb());
  return (
    <PublicShell>
      <PageHero eyebrow="Bible Plan" title="Read together, grow together." text="A daily reading, a word to hold onto, something to pray for, and one step to take &mdash; the whole church, in step." />
      <section className="px-4 py-16 md:px-6">
        <div className="mx-auto grid max-w-7xl gap-4 lg:grid-cols-[0.85fr_1.15fr]">
          <div className="grid gap-4">
            <ContentCard><Flame className="text-brass" /><h2 className="mt-4 text-2xl font-black">Monthly theme</h2><p className="font-sans-ui mt-2 text-stone">{data.bibleReadings[0]?.monthlyTheme || "Theme pending."}</p></ContentCard>
            <ContentCard><Heart className="text-brass" /><h2 className="mt-4 text-2xl font-black">Prayer focus</h2><p className="font-sans-ui mt-2 text-stone">{data.bibleReadings[0]?.prayerFocus || "Prayer focus pending."}</p></ContentCard>
            <ContentCard><ListChecks className="text-brass" /><h2 className="mt-4 text-2xl font-black">Action step</h2><p className="font-sans-ui mt-2 text-stone">{data.bibleReadings[0]?.actionStep || "Action step pending."}</p></ContentCard>
          </div>
          <div className="grid gap-4">
            {data.bibleReadings.length ? data.bibleReadings.map((reading) => {
              // The church's rows are titled "Day 1", "Day 2". Showing the day
              // in the eyebrow and again as the heading read as a duplicate.
              const titleIsDayLabel = /^day\s*\d+$/i.test(reading.title.trim());
              return (
                <ContentCard key={reading.id}>
                  <p className="font-sans-ui text-xs font-black uppercase tracking-[0.16em] text-cedar">Day {reading.day}</p>
                  {!titleIsDayLabel && <h2 className="mt-2 text-2xl font-black">{reading.title}</h2>}
                  <p className="font-sans-ui mt-3 leading-7 text-stone"><BookOpen className="mr-2 inline text-brass" size={18} />{reading.readings}</p>
                  <p className="font-sans-ui mt-3 text-sm font-semibold text-ink/70">{reading.weeklyAffirmation}</p>
                </ContentCard>
              );
            }) : <ComingSoon title="Bible plan" text="The next reading plan will be published here." />}
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
