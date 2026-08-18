import { QrCode } from "lucide-react";
import { ContentCard, PageHero, PublicShell } from "@/components/PublicLayout";
import { publicSnapshot, readPublicDb } from "@/lib/store";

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
      <PageHero eyebrow="Giving" title="Approved giving and partnership instructions." text="Mosaic Live displays external giving instructions only. No payment is processed inside this platform." />
      <section className="px-4 py-16 md:px-6">
        <div className="mx-auto grid max-w-7xl gap-4 md:grid-cols-2">
          {qrItems.map((item) => (
            <ContentCard key={item.id}>
              {item.qrUrl ? <img src={item.qrUrl} alt="" className="mb-5 aspect-square max-h-52 rounded-2xl object-contain" /> : <QrCode className="text-brass" size={32} />}
              <h2 className="mt-4 text-3xl font-black">{item.label}</h2>
              <p className="font-sans-ui mt-2 text-sm font-bold text-cedar">{item.purpose}</p>
              <p className="font-sans-ui mt-4 leading-7 text-stone">{item.instructions}</p>
              <p className="font-sans-ui mt-5 rounded-2xl bg-cloud p-3 text-sm font-semibold text-ink/70">No payment is processed inside Mosaic Live.</p>
            </ContentCard>
          ))}
          {qrItems.length === 0 && (
            <ContentCard>
              <QrCode className="text-brass" size={32} />
              <h2 className="mt-4 text-3xl font-black">Giving QR pending</h2>
              <p className="font-sans-ui mt-4 leading-7 text-stone">Approved WeChat and Alipay instructions will appear here after admin upload.</p>
            </ContentCard>
          )}
        </div>
      </section>
    </PublicShell>
  );
}
