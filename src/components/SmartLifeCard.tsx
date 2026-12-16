"use client";

import { useEffect, useState } from "react";
import { Home, RefreshCw, Power, Thermometer } from "lucide-react";
import type { TuyaDevice } from "@/lib/tuya";

function getSwitchState(device: TuyaDevice): { code: string; isOn: boolean } | null {
  const switchEntry = device.status?.find(
    (s) =>
      typeof s.value === "boolean" &&
      (s.code === "switch" ||
        s.code === "switch_1" ||
        s.code === "switch_led" ||
        s.code === "power_go")
  );
  if (!switchEntry) return null;
  return { code: switchEntry.code, isOn: Boolean(switchEntry.value) };
}

function getTempReading(device: TuyaDevice): string | null {
  const tempEntry = device.status?.find(
    (s) => s.code === "temp_current" || s.code === "va_temperature"
  );
  if (!tempEntry || typeof tempEntry.value !== "number") return null;
  // Tuya thermostats typically report temperature in tenths of a degree (e.g. 205 = 20.5°C)
  const val = tempEntry.value > 60 ? tempEntry.value / 10 : tempEntry.value;
  return `${val.toFixed(1)}°C`;
}

export default function SmartLifeCard() {
  const [devices, setDevices] = useState<TuyaDevice[]>([]);
  const [loading, setLoading] = useState(true);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadDevices() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/smartlife", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to fetch Smart Life devices");
      }
      setDevices(data.devices || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load devices");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDevices();
  }, []);

  async function toggleDevice(device: TuyaDevice) {
    const sw = getSwitchState(device);
    if (!sw) return;

    setTogglingId(device.id);
    try {
      const nextVal = !sw.isOn;
      const res = await fetch("/api/smartlife", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deviceId: device.id,
          code: sw.code,
          value: nextVal,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Toggle failed");
      }

      setDevices((prev) =>
        prev.map((d) =>
          d.id === device.id
            ? {
                ...d,
                status: d.status.map((s) =>
                  s.code === sw.code ? { ...s, value: nextVal } : s
                ),
              }
            : d
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Toggle failed");
    } finally {
      setTogglingId(null);
    }
  }

  return (
    <section className="rounded-2xl border border-stone-800 bg-stone-900/60 p-6">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5 text-emerald-500">
          <Home className="h-5 w-5" />
          <h2 className="font-medium text-stone-100">Smart Life Controls</h2>
        </div>
        <button
          type="button"
          onClick={loadDevices}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-stone-800 bg-stone-950 px-2.5 py-1.5 text-xs text-stone-300 transition hover:bg-stone-800 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {error && (
        <p className="mb-3 rounded-lg bg-red-950/60 px-3 py-2 text-xs text-red-300">
          {error}
        </p>
      )}

      {!error && loading && devices.length === 0 && (
        <p className="text-sm text-stone-400">Loading Smart Life devices...</p>
      )}

      {!loading && !error && devices.length === 0 && (
        <p className="text-sm text-stone-400">
          No devices found. Check that your Smart Life app is linked in Tuya IoT.
        </p>
      )}

      {devices.length > 0 && (
        <ul className="space-y-2.5">
          {devices.map((device) => {
            const sw = getSwitchState(device);
            const temp = getTempReading(device);

            return (
              <li
                key={device.id}
                className="flex items-center justify-between rounded-xl border border-stone-800/80 bg-stone-950/70 px-4 py-3"
              >
                <div className="min-w-0 pr-3">
                  <p className="truncate text-sm font-medium text-stone-100">
                    {device.name}
                  </p>
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-stone-400">
                    <span
                      className={`inline-block h-2 w-2 rounded-full ${
                        device.online ? "bg-emerald-500" : "bg-stone-600"
                      }`}
                    />
                    <span>{device.online ? "Online" : "Offline"}</span>
                    {temp && (
                      <span className="inline-flex items-center gap-1 text-amber-400">
                        <Thermometer className="h-3 w-3" />
                        {temp}
                      </span>
                    )}
                  </div>
                </div>

                {sw && (
                  <button
                    type="button"
                    disabled={!device.online || togglingId === device.id}
                    onClick={() => toggleDevice(device)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition disabled:opacity-40 ${
                      sw.isOn
                        ? "bg-emerald-600 text-white hover:bg-emerald-500"
                        : "border border-stone-700 bg-stone-900 text-stone-300 hover:bg-stone-800"
                    }`}
                  >
                    <Power className="h-3.5 w-3.5" />
                    {sw.isOn ? "On" : "Off"}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
