import { PublicFirstTimerForm } from "@/components/PublicFirstTimerForm";
import { PageHero, PublicShell } from "@/components/PublicLayout";

export default function DefaultFirstTimerPage() {
  return (
    <PublicShell>
      <PageHero
        eyebrow="First timer"
        title="Welcome to Mosaic Live"
        text="Tell us a little about yourself&mdash;we&rsquo;d love to welcome you and help you feel at home."
      />
      <section className="px-4 py-16 md:px-6">
        <div className="mx-auto max-w-3xl">
          <PublicFirstTimerForm qrToken="default" />
        </div>
      </section>
    </PublicShell>
  );
}
