import { PublicFirstTimerForm } from "@/components/PublicFirstTimerForm";
import { PageHero, PublicShell } from "@/components/PublicLayout";

export default function DefaultFirstTimerPage() {
  return (
    <PublicShell>
      <PageHero
        eyebrow="First timer"
        title="Welcome to Mosaic Live"
        text="Share your details with the church follow-up team so we can help you feel at home."
      />
      <section className="px-4 py-16 md:px-6">
        <div className="mx-auto max-w-3xl">
          <PublicFirstTimerForm qrToken="default" />
        </div>
      </section>
    </PublicShell>
  );
}
