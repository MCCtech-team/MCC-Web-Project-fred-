import { PublicAttendanceForm } from "@/components/PublicAttendanceForm";
import { PageHero, PublicShell } from "@/components/PublicLayout";

export default async function AttendancePage({ params }: { params: Promise<{ qrToken: string }> }) {
  const { qrToken } = await params;
  return (
    <PublicShell>
      <PageHero
        eyebrow="Attendance"
        title="Record attendance"
        text="Confirm your presence for this Mosaic Live session. Offering QR flow appears only when enabled by church admin."
      />
      <section className="px-4 py-16 md:px-6">
        <div className="mx-auto max-w-3xl">
          <PublicAttendanceForm qrToken={qrToken} />
        </div>
      </section>
    </PublicShell>
  );
}
