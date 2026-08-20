import { redirect } from "next/navigation";
import { ArrowLeft, KeyRound } from "lucide-react";
import { currentAdmin } from "@/lib/auth";
import { ChangePasswordForm } from "./ChangePasswordForm";

export default async function ChangePasswordPage() {
  const admin = await currentAdmin();
  if (!admin) redirect("/admin/login");

  return (
    <main className="grid min-h-screen place-items-center bg-cream px-5">
      <section className="w-full max-w-md rounded-[2rem] bg-white p-6 shadow-soft">
        <div className="mb-6 flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-moss text-white">
            <KeyRound aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-clay">Mosaic Live</p>
            <h1 className="text-2xl font-black text-ink">Change password</h1>
          </div>
        </div>
        <ChangePasswordForm forced={admin.mustChangePassword} />
        {/* Only offered when the change is optional. While mustChangePassword is
            set every admin route 403s anyway, so a link back to the dashboard
            would be a dead end. */}
        {!admin.mustChangePassword && (
          <a
            href="/admin"
            className="focus-ring font-sans-ui mt-5 inline-flex min-h-11 items-center gap-2 rounded-2xl border border-moss/20 px-4 text-sm font-bold text-ink transition-[background-color,border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-brass/45 hover:bg-cloud"
          >
            <ArrowLeft size={16} aria-hidden="true" /> Back to dashboard
          </a>
        )}
      </section>
    </main>
  );
}
