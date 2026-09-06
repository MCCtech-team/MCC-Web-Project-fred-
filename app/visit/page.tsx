import { CalendarDays, MapPin, MessageCircle } from "lucide-react";
import { ContactForm } from "@/components/ContactForm";
import { ContentCard, PageHero, PublicShell } from "@/components/PublicLayout";
import { CopyField } from "@/components/CopyField";
import { MapLink } from "@/components/MapLink";
import { PublicChat } from "@/components/PublicChat";
import { publicSnapshot, readPublicDb } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function VisitPage() {
  const data = publicSnapshot(await readPublicDb());
  return (
    <PublicShell>
      <PageHero eyebrow="Visit" title="Plan your first visit to MCC." text="Send a visit note, prayer request, or general question to the church admin team." />
      <section className="px-4 py-16 md:px-6">
        <div className="mx-auto grid max-w-7xl gap-6 lg:grid-cols-[0.85fr_1.15fr]">
          <div className="grid gap-4">
            <ContentCard><CalendarDays className="text-brass" /><h2 className="mt-4 text-2xl font-black">Weekly Gatherings</h2><p className="font-sans-ui mt-2 text-stone">{data.settings.serviceTimes}</p></ContentCard>
            <ContentCard>
              <MapPin className="text-brass" />
              <h2 className="mt-4 text-2xl font-black">Location</h2>
              <p className="font-sans-ui mt-2 text-stone">{data.settings.location}</p>
              {/* Each line is copyable on its own: the Chinese address is what
                  resolves in local map apps and taxi requests. */}
              {data.settings.locationAddress && (
                <CopyField
                  className="mt-5 border-t border-smoke pt-4"
                  label="Address"
                  copyLabel="Copy the address in English"
                  value={data.settings.locationAddress}
                />
              )}
              {data.settings.locationAddressZh && (
                <CopyField
                  className="mt-4 border-t border-smoke pt-4"
                  label="地址"
                  copyLabel="Copy the address in Chinese"
                  value={data.settings.locationAddressZh}
                />
              )}
              {(data.settings.locationAddress || data.settings.locationAddressZh) && (
                <MapLink
                  className="mt-5"
                  address={data.settings.locationAddress}
                  addressZh={data.settings.locationAddressZh}
                />
              )}
            </ContentCard>
            <ContentCard><MessageCircle className="text-brass" /><h2 className="mt-4 text-2xl font-black">Ask MCC AI</h2><div className="mt-5"><PublicChat /></div></ContentCard>
          </div>
          <ContactForm />
        </div>
      </section>
    </PublicShell>
  );
}
