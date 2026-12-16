import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import SmartLifeCard from "@/components/SmartLifeCard";
import { Shield, Camera, Zap } from "lucide-react";

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <header className="mb-8 flex items-center justify-between border-b border-stone-800 pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Home Hub</h1>
          <p className="text-sm text-stone-400">Signed in as {user.email}</p>
        </div>
        <form action="/auth/signout" method="post">
          <button
            type="submit"
            className="rounded-lg border border-stone-800 bg-stone-900 px-3.5 py-2 text-xs font-medium text-stone-300 transition hover:bg-stone-800"
          >
            Sign out
          </button>
        </form>
      </header>

      <div className="grid gap-6 md:grid-cols-2">
        <SmartLifeCard />

        <section className="rounded-2xl border border-stone-800 bg-stone-900/60 p-6">
          <div className="mb-4 flex items-center gap-2.5 text-sky-500">
            <Camera className="h-5 w-5" />
            <h2 className="font-medium text-stone-100">Imou CCTV (3 Cameras)</h2>
          </div>
          <p className="text-sm text-stone-400">
            Next up: Live snapshots & motion alerts.
          </p>
        </section>

        <section className="rounded-2xl border border-stone-800 bg-stone-900/60 p-6">
          <div className="mb-4 flex items-center gap-2.5 text-indigo-400">
            <Shield className="h-5 w-5" />
            <h2 className="font-medium text-stone-100">Ring Doorbell</h2>
          </div>
          <p className="text-sm text-stone-400">
            Up after Imou: Front door snapshot & events.
          </p>
        </section>

        <section className="rounded-2xl border border-stone-800 bg-stone-900/60 p-6">
          <div className="mb-4 flex items-center gap-2.5 text-amber-500">
            <Zap className="h-5 w-5" />
            <h2 className="font-medium text-stone-100">
              Smart Meters (British Gas)
            </h2>
          </div>
          <p className="text-sm text-stone-400">
            Saved for last: Bright / Glowmarkt gas & electric usage.
          </p>
        </section>
      </div>
    </main>
  );
}
