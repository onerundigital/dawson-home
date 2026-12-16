import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Zap, Shield, Camera, Home } from "lucide-react";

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
          <p className="text-sm text-stone-400">
            Signed in as {user.email}
          </p>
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
        {/* Card 1: Energy */}
        <section className="rounded-2xl border border-stone-800 bg-stone-900/60 p-6">
          <div className="mb-4 flex items-center gap-2.5 text-amber-500">
            <Zap className="h-5 w-5" />
            <h2 className="font-medium text-stone-100">Smart Meters (British Gas)</h2>
          </div>
          <p className="text-sm text-stone-400">
            Ready for Step 2: Bright / Glowmarkt integration.
          </p>
        </section>

        {/* Card 2: Smart Life */}
        <section className="rounded-2xl border border-stone-800 bg-stone-900/60 p-6">
          <div className="mb-4 flex items-center gap-2.5 text-emerald-500">
            <Home className="h-5 w-5" />
            <h2 className="font-medium text-stone-100">Smart Life Controls</h2>
          </div>
          <p className="text-sm text-stone-400">
            Ready for Step 3: Heating, lights, robot vac & alarm.
          </p>
        </section>

        {/* Card 3: Imou Cameras */}
        <section className="rounded-2xl border border-stone-800 bg-stone-900/60 p-6">
          <div className="mb-4 flex items-center gap-2.5 text-sky-500">
            <Camera className="h-5 w-5" />
            <h2 className="font-medium text-stone-100">Imou CCTV (3 Cameras)</h2>
          </div>
          <p className="text-sm text-stone-400">
            Ready for Step 4: Live feeds & motion alerts.
          </p>
        </section>

        {/* Card 4: Ring Doorbell */}
        <section className="rounded-2xl border border-stone-800 bg-stone-900/60 p-6">
          <div className="mb-4 flex items-center gap-2.5 text-indigo-400">
            <Shield className="h-5 w-5" />
            <h2 className="font-medium text-stone-100">Ring Doorbell</h2>
          </div>
          <p className="text-sm text-stone-400">
            Ready for Step 5: Front door snapshot & events.
          </p>
        </section>
      </div>
    </main>
  );
}
