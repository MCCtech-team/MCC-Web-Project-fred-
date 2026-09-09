import { PublicAttendanceForm } from "@/components/PublicAttendanceForm";
import { PageHero, PublicShell } from "@/components/PublicLayout";
import { readDb } from "@/lib/store";
import { ATTENDANCE_WINDOW_HOURS } from "@/lib/attendanceWindow";

export default async function AttendanceCheckInPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const db = await readDb();
  // isActive is derived from status + expiry, so a draft, a closed gathering
  // and an expired QR are all rejected by this single check.
  const session = db.attendanceSessions.find((item) => item.qrToken === token && item.isActive);

  // Three different reasons a scan can fail, and they need different wording:
  // a code we have never seen, a gathering that has not been opened yet, and
  // one that has finished or expired. Telling someone holding a draft code
  // that it "has closed" would send them looking for the wrong problem.
  const known = Boolean(token) && db.attendanceSessions.find((item) => item.qrToken === token);
  const reason = session ? "open" : !known ? "unknown" : known.status === "draft" ? "not-yet-open" : "finished";

  return (
    <PublicShell>
      <PageHero
        eyebrow="Attendance"
        title={session ? `Check in: ${session.title}` : "Attendance check-in"}
        text={session
          ? `${session.eventDate} ${session.startTime || ""} | ${session.location || "MCC"}`
          : reason === "finished"
            ? "Check-in for this gathering has closed."
            : reason === "not-yet-open"
              ? "Check-in for this gathering has not opened yet."
              : "This check-in code is not open."}
      />
      <section className="px-4 py-16 md:px-6">
        <div className="mx-auto max-w-3xl">
          {session ? (
            <PublicAttendanceForm qrToken={token} />
          ) : (
            <div className="rounded-3xl bg-white p-6 text-ink shadow-soft">
              <p className="font-sans-ui text-sm font-semibold text-stone">
                {reason === "finished"
                  ? "This gathering's check-in has closed, so attendance can no longer be recorded against it. If you are here for a service happening now, please scan the code currently displayed by the church."
                  : reason === "not-yet-open"
                    ? "This gathering has been prepared but check-in has not been opened yet. Please try again shortly, or ask a member of the church team."
                    : `This check-in code is not open. Codes expire within ${ATTENDANCE_WINDOW_HOURS} hours, so a code from a previous gathering will not work. Please scan the code currently displayed by the church.`}
              </p>
            </div>
          )}
        </div>
      </section>
    </PublicShell>
  );
}
