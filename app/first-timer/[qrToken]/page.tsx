import { PublicFirstTimerForm } from "@/components/PublicFirstTimerForm";
import { PageHero, PublicShell } from "@/components/PublicLayout";
import { findPublicForm } from "@/lib/store";

/**
 * The token is now checked. Previously it was accepted and dropped, so
 * /first-timer/anything rendered a live form that really did create records --
 * and the church's edits to the actual first-timer form never reached here.
 * Someone who mistypes a code should be told, not quietly recorded.
 */
export default async function FirstTimerPage({ params }: { params: Promise<{ qrToken: string }> }) {
  const { qrToken } = await params;
  const form = await findPublicForm(qrToken, "first_timer");

  return (
    <PublicShell>
      <PageHero
        eyebrow="First timer"
        title={form ? form.title || "Welcome to Mosaic Live" : "This welcome code is not open"}
        text={form
          ? form.description || "Tell us a little about yourself&mdash;we&rsquo;d love to welcome you and help you feel at home."
          : "The code you scanned is not currently open. Please use the code shown by the church today, or the welcome link on the homepage."}
      />
      <section className="px-4 py-16 md:px-6">
        <div className="mx-auto max-w-3xl">
          {form ? (
            <PublicFirstTimerForm qrToken={qrToken} />
          ) : (
            <div className="rounded-3xl bg-white p-6 text-ink shadow-soft">
              <p className="font-sans-ui text-sm font-semibold text-stone">
                Nothing was recorded. If you are new here today, please ask a member of the welcome team, or use the
                {" "}<a className="font-bold text-moss underline" href="/first-timer">general welcome form</a>.
              </p>
            </div>
          )}
        </div>
      </section>
    </PublicShell>
  );
}
