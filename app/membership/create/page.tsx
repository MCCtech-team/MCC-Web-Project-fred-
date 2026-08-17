import { PublicMemberProfileForm } from "@/components/PublicMemberProfileForm";
import { PageHero, PublicShell } from "@/components/PublicLayout";

export default function MembershipCreatePage() {
  return (
    <PublicShell>
      <PageHero
        eyebrow="Membership"
        title="Create your Mosaic Live member profile"
        text="Share your details privately with the church team so we can welcome you well and help you find your place."
      />
      <section className="px-4 py-16 md:px-6">
        <div className="mx-auto max-w-3xl">
          <PublicMemberProfileForm />
        </div>
      </section>
    </PublicShell>
  );
}
