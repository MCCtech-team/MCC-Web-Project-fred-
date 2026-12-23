import { Flame, Heart } from "lucide-react";
import { BiblePlanCalendar } from "@/components/BiblePlanCalendar";
import { ContentCard, PageHero, PublicShell } from "@/components/PublicLayout";
import { publicSnapshot, readPublicDb } from "@/lib/store";
import { churchDate } from "@/lib/churchTime";

export const dynamic = "force-dynamic";

export default async function BiblePlanPage() {
  const data = publicSnapshot(await readPublicDb());
  const today = churchDate();
  return (
    <PublicShell>
      <PageHero eyebrow="Bible Plan" title="Read together, grow together." text="A daily reading, a word to hold onto, and something to pray for &mdash; the whole church, in step." />
      <section className="px-4 pt-12 md:px-6 md:pt-16">
        <div className="mx-auto max-w-4xl">
          <BiblePlanCalendar today={today} />
        </div>
      </section>
      <section className="px-4 pb-16 pt-10 md:px-6">
        <div className="mx-auto grid max-w-4xl gap-4 md:grid-cols-2">
          <ContentCard><Flame className="text-brass" /><h2 className="mt-4 text-2xl font-black">Monthly theme</h2><p className="font-sans-ui mt-2 text-stone">{data.bibleReadings[0]?.monthlyTheme || "Theme pending."}</p></ContentCard>
          <ContentCard><Heart className="text-brass" /><h2 className="mt-4 text-2xl font-black">Prayer focus</h2><p className="font-sans-ui mt-2 text-stone">{data.bibleReadings[0]?.prayerFocus || "Prayer focus pending."}</p></ContentCard>
        </div>
      </section>
    </PublicShell>
  );
}
