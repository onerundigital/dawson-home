"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Home,
  Lightbulb,
  Shield,
  Thermometer,
  Zap,
  Bell,
  RefreshCw,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Wifi,
  Lock,
  Bot,
  Sliders,
  Camera,
  Flame,
} from "lucide-react";
import type { TuyaDevice } from "@/lib/tuya";

type NavSection =
  | "home"
  | "areas"
  | "cameras"
  | "climate"
  | "energy"
  | "timeline";

function getSwitchState(
  device: TuyaDevice
): { code: string; isOn: boolean } | null {
  const entry = device.status?.find(
    (s) =>
      typeof s.value === "boolean" &&
      (s.code === "switch" ||
        s.code === "switch_1" ||
        s.code === "switch_led" ||
        s.code === "power_go")
  );
  if (!entry) return null;
  return { code: entry.code, isOn: Boolean(entry.value) };
}

function getThermostatInfo(device: TuyaDevice) {
  const currentEntry = device.status?.find(
    (s) => s.code === "temp_current" || s.code === "va_temperature"
  );
  const targetEntry = device.status?.find(
    (s) => s.code === "temp_set" || s.code === "temp_set_f"
  );
  const modeEntry = device.status?.find((s) => s.code === "mode");

  if (!currentEntry && !targetEntry) return null;

  const rawCurrent =
    typeof currentEntry?.value === "number" ? currentEntry.value : null;
  const rawTarget =
    typeof targetEntry?.value === "number" ? targetEntry.value : null;

  // Tuya thermostats often scale values by 10 (e.g. 205 -> 20.5)
  const scale =
    (rawCurrent !== null && rawCurrent > 60) ||
    (rawTarget !== null && rawTarget > 60)
      ? 10
      : 1;

  return {
    current: rawCurrent !== null ? rawCurrent / scale : null,
    target: rawTarget !== null ? rawTarget / scale : null,
    targetCode: targetEntry?.code ?? "temp_set",
    scale,
    mode: typeof modeEntry?.value === "string" ? modeEntry.value : "Heat",
  };
}

export default function CommandCenter({ userEmail }: { userEmail: string }) {
  const [activeNav, setActiveNav] = useState<NavSection>("home");
  const [devices, setDevices] = useState<TuyaDevice[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastSynced, setLastSynced] = useState<string | null>(null);

  async function loadDevices() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/smartlife", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Smart Life not connected yet");
      }
      setDevices(data.devices || []);
      setLastSynced(new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load devices");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDevices();
  }, []);

  async function sendCommand(deviceId: string, code: string, value: unknown) {
    setBusyId(deviceId);
    setError(null);
    try {
      const res = await fetch("/api/smartlife", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceId, code, value }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Command failed");
      }
      setDevices((prev) =>
        prev.map((d) =>
          d.id === deviceId
            ? {
                ...d,
                status: d.status.map((s) =>
                  s.code === code ? { ...s, value } : s
                ),
              }
            : d
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Command failed");
    } finally {
      setBusyId(null);
    }
  }

  const switchDevices = useMemo(
    () => devices.filter((d) => getSwitchState(d) !== null),
    [devices]
  );

  const activeSwitchesCount = useMemo(
    () => switchDevices.filter((d) => getSwitchState(d)?.isOn).length,
    [switchDevices]
  );

  const thermostatDevice = useMemo(
    () => devices.find((d) => getThermostatInfo(d) !== null) ?? null,
    [devices]
  );

  const thermo = thermostatDevice
    ? getThermostatInfo(thermostatDevice)
    : null;

  const alarmDevice = useMemo(
    () =>
      devices.find(
        (d) =>
          d.category === "mal" ||
          d.name.toLowerCase().includes("alarm")
      ) ?? null,
    [devices]
  );

  const vacuumDevice = useMemo(
    () =>
      devices.find(
        (d) =>
          d.category === "sd" ||
          d.name.toLowerCase().includes("vac") ||
          d.name.toLowerCase().includes("ewbank")
      ) ?? null,
    [devices]
  );

  async function turnAllOff() {
    const onDevices = switchDevices.filter((d) => getSwitchState(d)?.isOn);
    for (const d of onDevices) {
      const sw = getSwitchState(d);
      if (sw) {
        await sendCommand(d.id, sw.code, false);
      }
    }
  }

  const navItems: Array<{
    id: NavSection;
    label: string;
    subtitle: string;
    icon: React.ReactNode;
  }> = [
    {
      id: "home",
      label: "Home",
      subtitle: error
        ? "Setup needed"
        : `${devices.filter((d) => d.online).length} of ${devices.length} online`,
      icon: <Home className="h-4 w-4 text-zinc-300" />,
    },
    {
      id: "areas",
      label: "Areas",
      subtitle:
        switchDevices.length > 0
          ? `${activeSwitchesCount} switches on`
          : "Lights & plugs",
      icon: <Lightbulb className="h-4 w-4 text-amber-400" />,
    },
    {
      id: "cameras",
      label: "Doors & Cameras",
      subtitle: "3 Imou · Ring doorbell",
      icon: <Shield className="h-4 w-4 text-emerald-400" />,
    },
    {
      id: "climate",
      label: "Climate",
      subtitle:
        thermo?.current !== null && thermo?.current !== undefined
          ? `${thermo.current.toFixed(1)}° inside · Target ${thermo.target ?? "—"}°`
          : "Heating & thermostat",
      icon: <Thermometer className="h-4 w-4 text-sky-400" />,
    },
    {
      id: "energy",
      label: "Energy",
      subtitle: "British Gas · Gas & electric",
      icon: <Zap className="h-4 w-4 text-yellow-400" />,
    },
    {
      id: "timeline",
      label: "Timeline",
      subtitle: lastSynced ? `Synced at ${lastSynced}` : "Activity feed",
      icon: <Bell className="h-4 w-4 text-purple-400" />,
    },
  ];

  return (
    <div className="flex min-h-screen bg-[#111215] text-zinc-100">
      {/* Persistent Left Sidebar */}
      <aside className="flex w-72 shrink-0 flex-col justify-between border-r border-white/[0.06] bg-[#15161a] p-4">
        <div>
          {/* Top Brand & Hero Temp */}
          <div className="mb-6 px-2 pt-1">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold tracking-wider text-white">
                  DAWSON HOME
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/15 px-2 py-0.5 text-[11px] font-medium text-indigo-300">
                  ST7
                </span>
              </div>
              <button
                type="button"
                onClick={loadDevices}
                title="Refresh devices"
                className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/[0.06] hover:text-white"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                />
              </button>
            </div>

            <div className="mt-3 flex items-baseline gap-3">
              <span className="text-4xl font-light tracking-tight text-white">
                {thermo?.current !== null && thermo?.current !== undefined
                  ? `${Math.round(thermo.current)}°`
                  : "20°"}
              </span>
              <div className="text-xs leading-snug text-zinc-400">
                <p>Talke, Stoke-on-Trent</p>
                <p>
                  {new Date().toLocaleDateString("en-GB", {
                    weekday: "long",
                    day: "numeric",
                    month: "short",
                  })}
                </p>
              </div>
            </div>
          </div>

          {/* Navigation List */}
          <nav className="space-y-1">
            {navItems.map((item) => {
              const active = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveNav(item.id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                    active
                      ? "bg-white/[0.09] shadow-sm"
                      : "hover:bg-white/[0.04]"
                  }`}
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/[0.05]">
                    {item.icon}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-zinc-100">
                      {item.label}
                    </p>
                    <p className="truncate text-xs text-zinc-400">
                      {item.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Status & Sign Out */}
        <div className="border-t border-white/[0.06] pt-3">
          <div className="flex items-center justify-between px-2">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              <span className="truncate text-xs text-zinc-400">{userEmail}</span>
            </div>
            <form action="/auth/signout" method="post">
              <button
                type="submit"
                title="Sign out"
                className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/[0.06] hover:text-white"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </aside>

      {/* Main Content Stage */}
      <main className="flex-1 overflow-y-auto bg-gradient-to-br from-[#17191e] via-[#121317] to-[#0e0f12] p-8">
        {error && (
          <div className="mb-6 flex items-center justify-between rounded-xl border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
            <span>
              <strong>Smart Life API:</strong> {error} (Add{" "}
              <code className="text-amber-100">TUYA_ACCESS_ID</code> and{" "}
              <code className="text-amber-100">TUYA_ACCESS_SECRET</code> in
              Vercel once your Tuya IoT project is linked).
            </span>
            <button
              type="button"
              onClick={loadDevices}
              className="ml-4 shrink-0 rounded-lg bg-amber-500/20 px-2.5 py-1 font-medium text-amber-100 hover:bg-amber-500/30"
            >
              Retry
            </button>
          </div>
        )}

        {/* VIEW 1: HOME OVERVIEW */}
        {activeNav === "home" && (
          <div className="flex h-full flex-col justify-between">
            <div>
              <div className="mb-8 flex items-center justify-between">
                <div>
                  <h1 className="text-2xl font-semibold tracking-tight text-white">
                    Home
                  </h1>
                  <p className="text-sm text-zinc-400">
                    {error
                      ? "Waiting for Smart Life credentials"
                      : `${devices.length} Smart Life devices connected`}
                  </p>
                </div>
              </div>

              {/* Telemetry Callout Grid */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-white/[0.06] bg-white/[0.03] p-5 backdrop-blur-md">
                  <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-zinc-400">
                    <Wifi className="h-3.5 w-3.5 text-emerald-400" />
                    Smart Life Hub
                  </div>
                  <p className="mt-3 text-3xl font-semibold text-emerald-400">
                    {devices.filter((d) => d.online).length}/{devices.length}
                  </p>
                  <p className="mt-1 text-xs text-zinc-500">DEVICES ONLINE</p>
                </div>

                <div className="rounded-2xl border border-white/[0.06] bg-white/[0.03] p-5 backdrop-blur-md">
                  <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-zinc-400">
                    <Thermometer className="h-3.5 w-3.5 text-sky-400" />
                    Climate
                  </div>
                  <p className="mt-3 text-3xl font-semibold text-white">
                    {thermo?.current !== null && thermo?.current !== undefined
                      ? `${thermo.current.toFixed(1)}°C`
                      : "—"}
                  </p>
                  <p className="mt-1 text-xs text-zinc-500">
                    TARGET {thermo?.target ? `${thermo.target}°C` : "HEATING"}
                  </p>
                </div>

                <div className="rounded-2xl border border-white/[0.06] bg-white/[0.03] p-5 backdrop-blur-md">
                  <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-zinc-400">
                    <Lightbulb className="h-3.5 w-3.5 text-amber-400" />
                    Lights & Plugs
                  </div>
                  <p className="mt-3 text-3xl font-semibold text-white">
                    {activeSwitchesCount}
                  </p>
                  <p className="mt-1 text-xs text-zinc-500">
                    OF {switchDevices.length} CURRENTLY ON
                  </p>
                </div>

                <div className="rounded-2xl border border-white/[0.06] bg-white/[0.03] p-5 backdrop-blur-md">
                  <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-zinc-400">
                    <Lock className="h-3.5 w-3.5 text-emerald-400" />
                    Security
                  </div>
                  <p className="mt-3 text-3xl font-semibold text-emerald-400">
                    {alarmDevice
                      ? alarmDevice.online
                        ? "ARMED"
                        : "OFFLINE"
                      : "READY"}
                  </p>
                  <p className="mt-1 text-xs text-zinc-500">
                    3 IMOU · RING DOORBELL
                  </p>
                </div>
              </div>

              {/* Quick Device List Preview */}
              <div className="mt-8">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-medium text-zinc-300">
                    Quick Controls
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveNav("areas")}
                    className="text-xs text-zinc-400 hover:text-white"
                  >
                    View all devices →
                  </button>
                </div>

                {devices.length === 0 ? (
                  <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-6 text-sm text-zinc-400">
                    No Smart Life devices loaded yet. Link your Smart Life app
                    in <span className="text-zinc-200">iot.tuya.com</span> and
                    add your Tuya keys in Vercel, then hit refresh.
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {devices.slice(0, 6).map((device) => {
                      const sw = getSwitchState(device);
                      return (
                        <div
                          key={device.id}
                          className="flex items-center justify-between rounded-2xl border border-white/[0.06] bg-white/[0.03] px-4 py-3.5"
                        >
                          <div className="min-w-0 pr-3">
                            <p className="truncate text-sm font-medium text-zinc-100">
                              {device.name}
                            </p>
                            <p className="mt-0.5 text-xs text-zinc-500">
                              {device.online ? "Online" : "Offline"}
                            </p>
                          </div>
                          {sw && (
                            <button
                              type="button"
                              disabled={!device.online || busyId === device.id}
                              onClick={() =>
                                sendCommand(device.id, sw.code, !sw.isOn)
                              }
                              className={`relative h-7 w-12 shrink-0 rounded-full transition ${
                                sw.isOn ? "bg-emerald-500" : "bg-zinc-700"
                              } disabled:opacity-40`}
                            >
                              <span
                                className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${
                                  sw.isOn ? "left-6" : "left-1"
                                }`}
                              />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Quick-Action Dock */}
            <div className="mt-10 flex flex-wrap items-center justify-center gap-6 border-t border-white/[0.06] pt-6">
              <button
                type="button"
                onClick={() => setActiveNav("cameras")}
                className="flex flex-col items-center gap-2 text-xs text-zinc-400 transition hover:text-white"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.04]">
                  <Camera className="h-5 w-5 text-zinc-200" />
                </span>
                Cameras
              </button>

              <button
                type="button"
                onClick={() => setActiveNav("climate")}
                className="flex flex-col items-center gap-2 text-xs text-zinc-400 transition hover:text-white"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.04]">
                  <Thermometer className="h-5 w-5 text-sky-400" />
                </span>
                Heating
              </button>

              <button
                type="button"
                onClick={turnAllOff}
                className="flex flex-col items-center gap-2 text-xs text-zinc-400 transition hover:text-white"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-amber-400/30 bg-amber-400/10">
                  <Lightbulb className="h-5 w-5 text-amber-400" />
                </span>
                {activeSwitchesCount} Lights On
              </button>

              {vacuumDevice && (
                <button
                  type="button"
                  onClick={() => {
                    const sw = getSwitchState(vacuumDevice);
                    if (sw) sendCommand(vacuumDevice.id, sw.code, !sw.isOn);
                  }}
                  className="flex flex-col items-center gap-2 text-xs text-zinc-400 transition hover:text-white"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.04]">
                    <Bot className="h-5 w-5 text-emerald-400" />
                  </span>
                  Robot Vac
                </button>
              )}
            </div>
          </div>
        )}

        {/* VIEW 2: AREAS & DEVICES (SMART LIFE) */}
        {activeNav === "areas" && (
          <div>
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-semibold text-white">Areas</h1>
                <p className="text-sm text-zinc-400">
                  {activeSwitchesCount} switches on across {devices.length}{" "}
                  Smart Life devices
                </p>
              </div>
              {activeSwitchesCount > 0 && (
                <button
                  type="button"
                  onClick={turnAllOff}
                  className="rounded-xl border border-white/[0.08] bg-white/[0.05] px-4 py-2 text-xs font-medium text-zinc-200 transition hover:bg-white/[0.1]"
                >
                  All Off
                </button>
              )}
            </div>

            <div className="space-y-2.5">
              {devices.map((device) => {
                const sw = getSwitchState(device);
                const tInfo = getThermostatInfo(device);

                return (
                  <div
                    key={device.id}
                    className="flex items-center justify-between rounded-2xl border border-white/[0.06] bg-white/[0.03] px-5 py-4"
                  >
                    <div className="flex items-center gap-4">
                      <div
                        className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                          sw?.isOn
                            ? "bg-amber-400/15 text-amber-400"
                            : "bg-white/[0.05] text-zinc-400"
                        }`}
                      >
                        {tInfo ? (
                          <Thermometer className="h-5 w-5 text-sky-400" />
                        ) : (
                          <Lightbulb className="h-5 w-5" />
                        )}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-zinc-100">
                          {device.name}
                        </p>
                        <p className="mt-0.5 text-xs text-zinc-500">
                          {device.online ? "Online" : "Offline"} · Category{" "}
                          {device.category}
                          {tInfo?.current !== null &&
                            tInfo?.current !== undefined &&
                            ` · ${tInfo.current.toFixed(1)}°C`}
                        </p>
                      </div>
                    </div>

                    {sw ? (
                      <button
                        type="button"
                        disabled={!device.online || busyId === device.id}
                        onClick={() =>
                          sendCommand(device.id, sw.code, !sw.isOn)
                        }
                        className={`relative h-7 w-12 rounded-full transition ${
                          sw.isOn ? "bg-emerald-500" : "bg-zinc-700"
                        } disabled:opacity-40`}
                      >
                        <span
                          className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${
                            sw.isOn ? "left-6" : "left-1"
                          }`}
                        />
                      </button>
                    ) : (
                      <span className="rounded-lg bg-white/[0.04] px-2.5 py-1 text-xs text-zinc-400">
                        {device.online ? "Connected" : "Offline"}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* VIEW 3: CLIMATE (THERMOSTAT DIAL) */}
        {activeNav === "climate" && (
          <div>
            <div className="mb-6">
              <h1 className="text-2xl font-semibold text-white">Climate</h1>
              <p className="text-sm text-zinc-400">
                Smart Life thermostat & heating controls
              </p>
            </div>

            {thermostatDevice && thermo ? (
              <div className="max-w-md rounded-3xl border border-white/[0.07] bg-white/[0.03] p-7 backdrop-blur-md">
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span>{thermostatDevice.name}</span>
                  <span className="font-medium text-amber-400">
                    {thermo.mode}
                  </span>
                </div>

                {/* Big Dial Readout */}
                <div className="my-8 flex items-center justify-center gap-6">
                  <button
                    type="button"
                    disabled={
                      busyId === thermostatDevice.id || thermo.target === null
                    }
                    onClick={() => {
                      if (thermo.target === null) return;
                      const next = Math.max(10, thermo.target - 0.5);
                      sendCommand(
                        thermostatDevice.id,
                        thermo.targetCode,
                        Math.round(next * thermo.scale)
                      );
                    }}
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.05] text-zinc-200 hover:bg-white/[0.1] disabled:opacity-40"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>

                  <div className="text-center">
                    <p className="text-6xl font-light tracking-tight text-white">
                      {thermo.target !== null ? `${thermo.target}°` : "—"}
                    </p>
                    <p className="mt-2 text-xs text-zinc-400">
                      Inside{" "}
                      {thermo.current !== null
                        ? `${thermo.current.toFixed(1)}°C`
                        : "—"}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={
                      busyId === thermostatDevice.id || thermo.target === null
                    }
                    onClick={() => {
                      if (thermo.target === null) return;
                      const next = Math.min(28, thermo.target + 0.5);
                      sendCommand(
                        thermostatDevice.id,
                        thermo.targetCode,
                        Math.round(next * thermo.scale)
                      );
                    }}
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.05] text-zinc-200 hover:bg-white/[0.1] disabled:opacity-40"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </div>

                {/* Preset Temperature Pills */}
                <div className="grid grid-cols-4 gap-2">
                  {[18, 19.5, 20.5, 21.5].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      disabled={busyId === thermostatDevice.id}
                      onClick={() =>
                        sendCommand(
                          thermostatDevice.id,
                          thermo.targetCode,
                          Math.round(preset * thermo.scale)
                        )
                      }
                      className={`rounded-xl py-2 text-xs font-medium transition ${
                        thermo.target === preset
                          ? "bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/40"
                          : "bg-white/[0.04] text-zinc-300 hover:bg-white/[0.08]"
                      }`}
                    >
                      {preset}°
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-white/[0.06] bg-white/[0.03] p-6 text-sm text-zinc-400">
                No thermostat detected yet in Smart Life. Once your Smart Life
                account is linked, your wall thermostat will appear here with
                the interactive temperature dial.
              </div>
            )}
          </div>
        )}

        {/* VIEW 4: DOORS & CAMERAS (READY FOR IMOU + RING) */}
        {activeNav === "cameras" && (
          <div>
            <div className="mb-6">
              <h1 className="text-2xl font-semibold text-white">
                Doors & Cameras
              </h1>
              <p className="text-sm text-zinc-400">
                Next step: Wire up your 3 Imou cameras and Ring doorbell here
              </p>
            </div>
            <div className="rounded-2xl border border-white/[0.06] bg-white/[0.03] p-8 text-sm text-zinc-400">
              <div className="flex items-center gap-3 text-zinc-200">
                <Sliders className="h-5 w-5 text-emerald-400" />
                <span>
                  Ready to connect <strong>Imou Open Platform</strong> (3
                  cameras) and <strong>Ring</strong> as soon as Smart Life is
                  confirmed.
                </span>
              </div>
            </div>
          </div>
        )}

        {/* VIEW 5: ENERGY (SAVED FOR LAST) */}
        {activeNav === "energy" && (
          <div>
            <div className="mb-6">
              <h1 className="text-2xl font-semibold text-white">Energy</h1>
              <p className="text-sm text-zinc-400">
                British Gas SMETS2 meters via Bright / Glowmarkt
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-white/[0.06] bg-white/[0.03] p-6">
                <div className="flex items-center gap-2 text-xs text-amber-400">
                  <Zap className="h-4 w-4" />
                  Electricity
                </div>
                <p className="mt-3 text-2xl font-semibold text-white">
                  Queued for final step
                </p>
              </div>
              <div className="rounded-2xl border border-white/[0.06] bg-white/[0.03] p-6">
                <div className="flex items-center gap-2 text-xs text-orange-400">
                  <Flame className="h-4 w-4" />
                  Gas
                </div>
                <p className="mt-3 text-2xl font-semibold text-white">
                  Queued for final step
                </p>
              </div>
            </div>
          </div>
        )}

        {/* VIEW 6: TIMELINE */}
        {activeNav === "timeline" && (
          <div>
            <div className="mb-6">
              <h1 className="text-2xl font-semibold text-white">Timeline</h1>
              <p className="text-sm text-zinc-400">
                Recent smart home & camera activity
              </p>
            </div>
            <div className="rounded-2xl border border-white/[0.06] bg-white/[0.03] p-6 text-sm text-zinc-400">
              Activity events from Smart Life, Imou motion alerts, and Ring
              doorbell presses will stream into this timeline.
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
