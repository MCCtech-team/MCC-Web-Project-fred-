import { redirect } from "next/navigation";
import { KeyRound } from "lucide-react";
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
      </section>
    </main>
  );
}
