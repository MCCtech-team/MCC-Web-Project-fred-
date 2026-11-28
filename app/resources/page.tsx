import { ExternalLink, FileText } from "lucide-react";
import { ContentCard, PageHero, PublicShell } from "@/components/PublicLayout";
import { publicSnapshot, readPublicDb } from "@/lib/store";
import { ComingSoon } from "@/components/ComingSoon";

export const dynamic = "force-dynamic";

export default async function ResourcesPage() {
  const data = publicSnapshot(await readPublicDb());
  return (
    <PublicShell>
      <PageHero eyebrow="Resources" title="Notes, links, and study materials." text="Study notes, readings, and materials shared by the church." />
      <section className="px-4 py-16 md:px-6">
        <div className="mx-auto grid max-w-7xl gap-4 md:grid-cols-2 lg:grid-cols-3">
          {data.resources.length ? data.resources.map((resource) => (
            <ContentCard key={resource.id}>
              <FileText className="text-brass" />
              <p className="font-sans-ui mt-5 text-xs font-black uppercase tracking-[0.16em] text-cedar">{resource.type} / {resource.accessType}</p>
              <h2 className="mt-2 text-2xl font-black">{resource.title}</h2>
              <p className="font-sans-ui mt-3 leading-7 text-stone">{resource.description}</p>
              {(resource.fileUrl || resource.url) && <a className="mt-5 inline-flex items-center gap-2 font-sans-ui font-bold text-cedar" href={resource.fileUrl || resource.url}>Open resource <ExternalLink size={15} /></a>}
            </ContentCard>
          )) : <ComingSoon title="Study resources" text="Notes, readings and study material will appear here as the church shares them." />}
        </div>
      </section>
    </PublicShell>
  );
}
