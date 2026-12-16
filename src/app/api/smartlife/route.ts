import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { listTuyaDevices, sendTuyaCommands } from "@/lib/tuya";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    }

    const devices = await listTuyaDevices();

    try {
      const supabase = await createClient();
      await supabase.from("integrations").upsert({
        id: "tuya",
        cached_data: { devices },
        updated_at: new Date().toISOString(),
      });
    } catch {
      // Cache write is optional
    }

    return NextResponse.json({ devices });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load Smart Life devices";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    }

    const body = await request.json();
    const { deviceId, code, value } = body as {
      deviceId?: string;
      code?: string;
      value?: unknown;
    };

    if (!deviceId || !code || value === undefined) {
      return NextResponse.json(
        { error: "deviceId, code, and value are required" },
        { status: 400 }
      );
    }

    await sendTuyaCommands(deviceId, [{ code, value }]);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Command failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
