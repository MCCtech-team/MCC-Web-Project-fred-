import { Church } from "lucide-react";
import { LoginForm } from "./LoginForm";

export default function LoginPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-cream px-5">
      <section className="w-full max-w-md rounded-[2rem] bg-white p-6 shadow-soft">
        <div className="mb-6 flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-moss text-white">
            <Church aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-clay">Mosaic Live</p>
            <h1 className="text-2xl font-black text-ink">Admin login</h1>
          </div>
        </div>
        <LoginForm />
        <div className="mt-5 rounded-2xl bg-cloud p-4 text-sm leading-6 text-ink/70">
          Authorized church administrators only. For access, contact CreaQ Technologies.
        </div>
      </section>
    </main>
  );
}
