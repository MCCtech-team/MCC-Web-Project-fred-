import { HeartHandshake, Users } from "lucide-react";
import { ContentCard, PageHero, PublicShell } from "@/components/PublicLayout";
import { DepartmentInterestDialog } from "@/components/DepartmentInterestDialog";
import { publicSnapshot, readPublicDb } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function DepartmentsPage() {
  const data = publicSnapshot(await readPublicDb());
  return (
    <PublicShell>
      <PageHero eyebrow="Departments" title="Find your place to serve." text="Every team here is a way to use what God has given you, alongside people who will know you. See when each one meets and who to speak to." />
      <section className="px-4 py-16 md:px-6">
        <div className="mx-auto grid max-w-7xl gap-4 md:grid-cols-2 lg:grid-cols-3">
          {data.departments.map((department) => (
            <ContentCard key={department.id}>
              {department.imageUrl ? <img src={department.imageUrl} alt="" className="mb-5 aspect-video w-full rounded-2xl object-cover" /> : <div className="mb-5 grid aspect-video place-items-center rounded-2xl bg-charcoal text-brass"><Users size={32} /></div>}
              <h2 className="text-3xl font-black">{department.name}</h2>
              <p className="font-sans-ui mt-2 text-sm font-bold text-cedar">{/pending/i.test(department.leader) ? "Leader: Coming soon" : department.leader}</p>
              <p className="font-sans-ui mt-4 leading-7 text-stone">{department.purpose}</p>
              <p className="font-sans-ui mt-5 inline-flex items-center gap-2 text-sm font-bold text-ink/70"><HeartHandshake size={16} /> {department.meetingSchedule && !/pending/i.test(department.meetingSchedule) ? department.meetingSchedule : "Schedule: Coming soon"}</p>
              <DepartmentInterestDialog departmentId={department.id} departmentName={department.name} />
            </ContentCard>
          ))}
        </div>
      </section>
    </PublicShell>
  );
}
