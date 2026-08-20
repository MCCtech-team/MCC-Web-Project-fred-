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
          {/* A tester asked for a brief introduction before being handed a form:
              "people always like to know what they're getting into before
              involving." The hero says who we are; this says why we are asking
              and what it gets you. */}
          <div className="mb-8">
            <h2 className="text-3xl font-black leading-tight text-ink md:text-4xl">Why sign up as a member</h2>
            <p className="font-sans-ui mt-4 text-lg leading-8 text-stone">
              Becoming a member is how we know who is part of this family, so nobody is missed. It lets us reach you
              about services, gatherings and changes, check in when you have been away, and pray with you when you need
              it.
            </p>
            <p className="font-sans-ui mt-4 text-lg leading-8 text-stone">
              It also helps us care for the church as a whole — knowing our members well enough to connect you with a
              growth group, a ministry that fits you, and people who will walk alongside you. Your details stay with the
              church team and are never shown on this website.
            </p>
          </div>
          <PublicMemberProfileForm />
        </div>
      </section>
    </PublicShell>
  );
}
