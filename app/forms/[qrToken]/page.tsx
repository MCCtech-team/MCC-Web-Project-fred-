import { notFound } from "next/navigation";
import { PublicCustomForm } from "@/components/PublicCustomForm";
import { PageHero, PublicShell } from "@/components/PublicLayout";
import { readDb } from "@/lib/store";

export default async function CustomFormPage({ params }: { params: Promise<{ qrToken: string }> }) {
  const { qrToken } = await params;
  const db = await readDb();
  const form = db.customForms.find((item) => item.qrToken === qrToken && item.status === "active" && item.visibility === "public");
  if (!form) notFound();

  return (
    <PublicShell>
      <PageHero eyebrow="Church form" title={form.title} text={form.description || "Submit this Mosaic Live church form securely."} />
      <section className="px-4 py-16 md:px-6">
        <div className="mx-auto max-w-3xl">
          <PublicCustomForm form={form} />
        </div>
      </section>
    </PublicShell>
  );
}
