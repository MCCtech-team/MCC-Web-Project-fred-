import { QrCode } from "lucide-react";
import { ContentCard, PageHero, PublicShell } from "@/components/PublicLayout";
import { publicSnapshot, readPublicDb } from "@/lib/store";
import { ComingSoon } from "@/components/ComingSoon";

export const dynamic = "force-dynamic";

export default async function GivingPage() {
  const data = publicSnapshot(await readPublicDb());
  const qrItems = [
    ...data.paymentQrSettings.map((item) => ({
      id: item.id,
      label: item.label,
      purpose: item.paymentMethod === "wechat" ? "WeChat" : item.paymentMethod === "alipay" ? "Alipay" : "Giving",
      qrUrl: item.qrImageUrl,
      instructions: item.instructions
    })),
    ...data.givingItems
  ];
  return (
    <PublicShell>
      <PageHero eyebrow="Giving" title="Give and partner with us." text="Scan a code below in WeChat or Alipay to give. Thank you for supporting the work of this church." />
      <section className="px-4 py-16 md:px-6">
        <div className="mx-auto grid max-w-7xl gap-4 md:grid-cols-2">
          {qrItems.map((item) => item.qrUrl ? (
            <ContentCard key={item.id}>
              <img src={item.qrUrl} alt="" className="mb-5 aspect-square max-h-52 rounded-2xl object-contain" />
              <h2 className="mt-4 text-3xl font-black">{item.label}</h2>
              <p className="font-sans-ui mt-2 text-sm font-bold text-cedar">{item.purpose}</p>
              <p className="font-sans-ui mt-4 leading-7 text-stone">{item.instructions}</p>
              <p className="font-sans-ui mt-5 rounded-2xl bg-cloud p-3 text-sm font-semibold text-ink/70">No payment is processed on this website.</p>
            </ContentCard>
          ) : (
            <ComingSoon key={item.id} title={item.label} text="This giving code is being prepared. Please speak to someone on the church team in the meantime." />
          ))}
          {qrItems.length === 0 && (
            <ComingSoon title="Giving codes" text="The giving QR codes will appear here soon. In the meantime, please speak to someone on the church team." />
          )}
        </div>
      </section>
    </PublicShell>
  );
}
