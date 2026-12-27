"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, YAxis } from "recharts";
import {
  Activity,
  Camera,
  AlertTriangle,
  BatteryLow,
  CheckCircle2,
  ChevronRight,
  Cpu,
  Droplets,
  Gauge,
  Loader2,
  Plus,
  Power,
  QrCode,
  RotateCcw,
  Router,
  ScanEye,
  Search,
  Thermometer,
  Trash2,
  Wifi,
  X,
  Zap,
} from "lucide-react";
import { Button, Kpi, Card, Page, PageHeader, StatusPill } from "@/components/ui";
import { DEVICE_PHOTOS } from "@/lib/device-photos";
import { devices as SEED, fmt, type Device } from "@/lib/data";

/* ------------------------------------------------------------------ */
/* Config                                                              */
/* ------------------------------------------------------------------ */

type DType = Device["type"];
type Proto = Device["protocol"];
type Settings = {
  dashboard: string;
  interval: string;
  alerts: boolean;
  threshold: string;
  extraA: string;
  extraB: string;
};
type Dev = Device & { settings: Settings; isNew?: boolean; address?: string; photo?: string };

const TYPE_META: Record<
  DType,
  {
    icon: React.ComponentType<{ className?: string }>;
    tone: string;
    blurb: string;
    protocols: Proto[];
    unit: string;
    dashboard: string;
    interval: string;
    threshold: string;
    extra: [string, string, string, string]; // labelA, defaultA, labelB, defaultB
    prefix: string;
  }
> = {
  "Energy meter": {
    icon: Zap,
    tone: "var(--s1)",
    blurb: "Measures electricity (kW, kWh) on a board or machine",
    protocols: ["Modbus RTU", "Modbus TCP", "Wi-Fi"],
    unit: "kW",
    dashboard: "Live monitor",
    interval: "3 s",
    threshold: "20% above normal",
    extra: ["CT ratio", "400/5 A", "Rated power", "180 kW"],
    prefix: "EM",
  },
  "Water meter": {
    icon: Droplets,
    tone: "var(--s3)",
    blurb: "Measures water flow on a riser or main",
    protocols: ["LoRaWAN", "Modbus RTU"],
    unit: "m³/h",
    dashboard: "Water",
    interval: "15 min",
    threshold: "Night flow > 0.3 m³/h",
    extra: ["Litres per pulse", "10 L", "Pipe size", "DN50"],
    prefix: "WM",
  },
  Occupancy: {
    icon: ScanEye,
    tone: "var(--s5)",
    blurb: "Motion / presence sensors in guest rooms",
    protocols: ["Zigbee", "Wi-Fi", "LoRaWAN"],
    unit: "occupied",
    dashboard: "Rooms & floors",
    interval: "1 min",
    threshold: "No motion 30 min",
    extra: ["Motion timeout", "30 min", "Sensitivity", "Medium"],
    prefix: "OC",
  },
  "Temp/Humidity": {
    icon: Thermometer,
    tone: "var(--s4)",
    blurb: "Room or lobby temperature and humidity",
    protocols: ["Zigbee", "LoRaWAN", "Wi-Fi"],
    unit: "°C",
    dashboard: "Rooms & floors",
    interval: "5 min",
    threshold: "Above 26 °C",
    extra: ["Comfort range", "22–25 °C", "Humidity limit", "65%"],
    prefix: "TH",
  },
  "Smart relay": {
    icon: Power,
    tone: "var(--s2)",
    blurb: "Switches lights, pumps or fans on and off",
    protocols: ["Wi-Fi", "Zigbee"],
    unit: "kW",
    dashboard: "Live monitor",
    interval: "1 min",
    threshold: "On outside schedule",
    extra: ["Default state", "OFF", "Schedule", "18:30–07:00"],
    prefix: "SR",
  },
  Pressure: {
    icon: Gauge,
    tone: "var(--s3)",
    blurb: "Water or air pressure on pumps and pipes",
    protocols: ["LoRaWAN", "Modbus RTU"],
    unit: "bar",
    dashboard: "Water",
    interval: "5 min",
    threshold: "Below 2.5 bar",
    extra: ["Range", "0–10 bar", "Mounting", "Pump outlet"],
    prefix: "PS",
  },
  Gateway: {
    icon: Router,
    tone: "var(--s1)",
    blurb: "Collects data from devices and sends it to the cloud",
    protocols: ["Ethernet", "Wi-Fi"],
    unit: "devices",
    dashboard: "Devices",
    interval: "30 s",
    threshold: "Offline 5 min",
    extra: ["Uplink", "Fibre + 4G", "Offline buffer", "72 h"],
    prefix: "GW",
  },
};

const DASHBOARDS = ["Overview", "Live monitor", "Rooms & floors", "Water", "Devices", "Not shown"];
const INTERVALS = ["3 s", "15 s", "30 s", "1 min", "5 min", "15 min", "1 h"];
const LOCATIONS = ["Basement 1", ...Array.from({ length: 10 }, (_, i) => `Level ${i + 1}`), "Roof"];

const hash = (s: string) => {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
};

const defaultSettings = (t: DType): Settings => {
  const m = TYPE_META[t];
  return { dashboard: m.dashboard, interval: m.interval, alerts: true, threshold: m.threshold, extraA: m.extra[1], extraB: m.extra[3] };
};

function connection(d: Dev) {
  const c = connectionDefault(d);
  if (!d.address) return c;
  const label = d.protocol === "LoRaWAN" ? "DevEUI " : d.protocol === "Zigbee" ? "IEEE " : d.protocol === "Wi-Fi" ? "MAC " : d.protocol === "Modbus RTU" ? "Slave ID " : "";
  return { ...c, address: `${label}${d.address}` };
}

function connectionDefault(d: Device) {
  const h = hash(d.id);
  const hex = (n: number, len: number) => (n >>> 0).toString(16).toUpperCase().padStart(len, "0").slice(0, len);
  switch (d.protocol) {
    case "Modbus RTU":
      return { address: `Slave ID ${(h % 200) + 1} · 9600 baud · RS-485 bus ${(h % 3) + 1}`, signal: "Wired" };
    case "Modbus TCP":
      return { address: `192.168.10.${(h % 200) + 20}:502`, signal: "Wired" };
    case "Ethernet":
      return { address: `192.168.10.${(h % 20) + 1}`, signal: "Wired" };
    case "Wi-Fi":
      return { address: `MAC A4:CF:12:${hex(h, 2)}:${hex(h >> 8, 2)}:${hex(h >> 16, 2)}`, signal: `${-48 - (h % 25)} dBm` };
    case "LoRaWAN":
      return { address: `DevEUI 70B3D5${hex(h, 10)}`, signal: `${-92 - (h % 20)} dBm · SF${7 + (h % 4)}` };
    case "Zigbee":
      return { address: `IEEE 00:12:4B:00:${hex(h, 2)}:${hex(h >> 8, 2)}:${hex(h >> 16, 2)}`, signal: `LQI ${140 + (h % 100)}` };
  }
}

function history(d: Device) {
  const h = hash(d.id);
  const base = parseFloat(d.reading) || 1;
  return Array.from({ length: 24 }, (_, i) => {
    if (d.status === "offline" && i > 21) return { h: `${String(i).padStart(2, "0")}:00`, v: null };
    const day = d.type === "Energy meter" || d.type === "Smart relay" ? 0.75 + 0.35 * Math.sin(((i - 8) / 24) * Math.PI * 2) : 1;
    const noise = ((Math.sin(i * 12.9898 + (h % 97)) * 43758.5453) % 1) * 0.08;
    return { h: `${String(i).padStart(2, "0")}:00`, v: +(base * (day + noise)).toFixed(2) };
  });
}

function events(d: Device) {
  const out: { t: string; text: string; tone: "good" | "warning" | "critical" | "info" }[] = [];
  if (d.status === "offline") out.push({ t: d.lastSeen, text: "Stopped reporting. Check power and the gateway connection.", tone: "critical" });
  if (d.status === "warning")
    out.push({
      t: "Today",
      text: d.battery !== null && d.battery < 20 ? `Battery low (${d.battery}%). Replace within 2 weeks.` : "Readings outside the normal range. Engineering has been told.",
      tone: "warning",
    });
  out.push({ t: d.lastSeen === "now" ? "Just now" : d.lastSeen, text: `Reading received: ${d.reading}`, tone: "info" });
  out.push({ t: "12 Nov 2026", text: `Firmware updated to ${d.firmware}`, tone: "good" });
  out.push({ t: `${(hash(d.id) % 27) + 1} Mar 2026`, text: "Installed and added by Engineering", tone: "good" });
  return out;
}

/** Turn "now" / "47 min ago" / "2 h ago" into an exact Singapore date-time. */
const sgFmt = new Intl.DateTimeFormat("en-SG", {
  timeZone: "Asia/Singapore",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});
function lastSeenAt(lastSeen: string, nowMs: number) {
  const m = lastSeen.match(/(\d+)\s*(min|h)/);
  const ago = lastSeen === "now" ? 0 : m ? Number(m[1]) * (m[2] === "h" ? 3600_000 : 60_000) : 0;
  const p = Object.fromEntries(sgFmt.formatToParts(new Date(nowMs - ago)).map((x) => [x.type, x.value]));
  return { date: `${p.day} ${p.month} ${p.year}`, time: `${p.hour}:${p.minute}:${p.second}`, rel: lastSeen === "now" ? "just now" : lastSeen };
}

const field =
  "w-full min-w-0 rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-[var(--brand)]";

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function DevicesPage() {
  const [list, setList] = useState<Dev[]>(() => SEED.map((d) => ({ ...d, settings: defaultSettings(d.type) })));
  const [q, setQ] = useState("");
  const [type, setType] = useState("All");
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const TYPES = ["All", ...Array.from(new Set(list.map((d) => d.type)))];
  const shown = list.filter(
    (d) => (type === "All" || d.type === type) && `${d.id} ${d.name} ${d.location}`.toLowerCase().includes(q.toLowerCase()),
  );
  const online = list.filter((d) => d.status === "online").length;
  const lowBatt = list.filter((d) => d.battery !== null && d.battery < 20).length;
  const open = list.find((d) => d.id === openId) ?? null;

  const update = (id: string, patch: Partial<Dev>) => setList((l) => l.map((d) => (d.id === id ? { ...d, ...patch } : d)));

  return (
    <>
      <Page>
        <PageHeader
          title="Devices"
          subtitle="Every meter, sensor, relay and gateway in the hotel. Click a device to see its properties and change its settings."
          actions={
            <Button variant="primary" onClick={() => setAdding(true)}>
              <Plus className="size-4" /> Add device
            </Button>
          }
        />

        <div className="grid shrink-0 grid-cols-2 gap-3 md:grid-cols-4">
          <Kpi label="Total devices" value={String(list.length)} icon={Cpu} tone="var(--s1)" />
          <Kpi label="Online" value={`${online}`} unit={`/ ${list.length}`} icon={Wifi} tone="var(--s3)" />
          <Kpi label="Need attention" value={String(list.length - online)} icon={AlertTriangle} tone="var(--s2)" />
          <Kpi label="Low battery" value={String(lowBatt)} icon={BatteryLow} tone="var(--s5)" />
        </div>

        <Card className="fit:min-h-0 fit:flex-1">
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <label className="flex flex-1 items-center gap-2 rounded-lg border border-line px-3 py-2 focus-within:border-brand">
              <Search className="size-4 text-ink-3" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search ID, name or location"
                className="min-w-0 flex-1 bg-transparent text-[16px] outline-none md:text-sm"
              />
            </label>
            <select value={type} onChange={(e) => setType(e.target.value)} className="rounded-lg border border-line bg-surface px-3 py-2 text-sm" aria-label="Device type">
              {TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </div>

          {/* Desktop table */}
          <div className="mt-4 hidden min-h-0 overflow-auto md:block fit:flex-1">
            <table className="w-full text-sm">
              <thead className="sticky top-0 z-10 bg-surface text-xs text-ink-2">
                <tr className="border-b border-line text-left">
                  {["Device", "Type", "Location", "Protocol", "Reading", "Battery", "Last seen", "Status", ""].map((h, i) => (
                    <th key={i} className={`py-2 pr-3 font-medium ${i === 0 ? "pl-2" : ""}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map((d) => {
                  const Icon = TYPE_META[d.type].icon;
                  return (
                    <tr
                      key={d.id}
                      tabIndex={0}
                      onClick={() => setOpenId(d.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setOpenId(d.id);
                        }
                      }}
                      aria-label={`Open ${d.name}`}
                      className={`group cursor-pointer border-b border-line outline-none last:border-0 hover:bg-surface-2 focus-visible:bg-surface-2 ${
                        d.isNew ? "bg-[color-mix(in_srgb,var(--good)_8%,transparent)]" : ""
                      } ${openId === d.id ? "bg-surface-2" : ""}`}
                    >
                      <td className="py-2.5 pl-2 pr-3">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="grid size-8 shrink-0 place-items-center rounded-lg"
                            style={{ background: `color-mix(in srgb, ${TYPE_META[d.type].tone} 14%, transparent)`, color: TYPE_META[d.type].tone }}
                          >
                            <Icon className="size-4" />
                          </span>
                          <div>
                            <div className="font-medium">
                              {d.name}
                              {d.isNew && <span className="ml-2 rounded-full bg-good/15 px-1.5 py-0.5 text-[11px] font-medium text-good-text">New</span>}
                            </div>
                            <div className="text-xs text-ink-3">
                              {d.id} · fw {d.firmware}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="pr-3 text-ink-2">{d.type}</td>
                      <td className="pr-3 text-ink-2">{d.location}</td>
                      <td className="pr-3 text-ink-2">{d.protocol}</td>
                      <td className="pr-3 tabular">{d.reading}</td>
                      <td className="pr-3 tabular">
                        {d.battery === null ? <span className="text-ink-3">Mains</span> : <span className={d.battery < 20 ? "font-medium text-critical" : ""}>{d.battery}%</span>}
                      </td>
                      <td className="pr-3 text-ink-2">{d.lastSeen}</td>
                      <td className="pr-3">
                        <StatusPill status={d.status} />
                      </td>
                      <td className="pr-2 text-ink-3">
                        <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <ul className="mt-4 flex flex-col gap-2 md:hidden">
            {shown.map((d) => (
              <li key={d.id}>
                <button onClick={() => setOpenId(d.id)} className="w-full rounded-xl border border-line p-3 text-left active:bg-surface-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">{d.name}</div>
                      <div className="text-xs text-ink-3">
                        {d.id} · {d.type} · {d.protocol}
                      </div>
                    </div>
                    <StatusPill status={d.status} />
                  </div>
                  <div className="mt-2 flex justify-between text-xs text-ink-2">
                    <span className="tabular">{d.reading}</span>
                    <span>
                      {d.battery !== null && <span className={d.battery < 20 ? "font-medium text-critical" : ""}>{d.battery}% · </span>}
                      {d.lastSeen}
                    </span>
                  </div>
                </button>
              </li>
            ))}
          </ul>
          {shown.length === 0 && <p className="py-8 text-center text-sm text-ink-2">No devices match.</p>}
        </Card>
      </Page>

      {open && (
        <DeviceDrawer
          key={open.id}
          d={open}
          onClose={() => setOpenId(null)}
          onSave={(patch) => update(open.id, patch)}
          onRemove={() => {
            setList((l) => l.filter((x) => x.id !== open.id));
            setOpenId(null);
          }}
        />
      )}

      {adding && (
        <AddDeviceWizard
          existing={list}
          onClose={() => setAdding(false)}
          onAdded={(d) => {
            setList((l) => [d, ...l.map((x) => ({ ...x, isNew: false }))]);
            setAdding(false);
            setType("All");
            setQ("");
            setOpenId(d.id);
          }}
        />
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Shared overlay                                                      */
/* ------------------------------------------------------------------ */

function useEscape(fn: () => void) {
  const ref = useRef(fn);
  useEffect(() => {
    ref.current = fn;
  });
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") ref.current();
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);
}

/* ------------------------------------------------------------------ */
/* Device properties drawer                                            */
/* ------------------------------------------------------------------ */

function DeviceDrawer({ d, onClose, onSave, onRemove }: { d: Dev; onClose: () => void; onSave: (p: Partial<Dev>) => void; onRemove: () => void }) {
  useEscape(onClose);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const meta = TYPE_META[d.type];
  const Icon = meta.icon;
  const conn = connection(d);
  const hist = history(d);
  const [name, setName] = useState(d.name);
  const [location, setLocation] = useState(d.location);
  const [s, setS] = useState<Settings>(d.settings);
  const [flash, setFlash] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [openedAt] = useState(() => Date.now());
  const seen = lastSeenAt(d.lastSeen, openedAt);
  const fileRef = useRef<HTMLInputElement>(null);
  const onPhoto = (f: File | undefined) => {
    if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      onSave({ photo: String(rd.result) });
      say("Photo updated");
    };
    rd.readAsDataURL(f);
  };
  const dirty = name !== d.name || location !== d.location || JSON.stringify(s) !== JSON.stringify(d.settings);

  const say = (msg: string) => {
    setFlash(msg);
    setTimeout(() => setFlash(null), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={`${d.name} properties`}>
      <button aria-label="Close" className="absolute inset-0 bg-black/40" onClick={onClose} />
      <aside className="relative flex h-full w-full max-w-xl flex-col bg-surface shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-start gap-3 border-b border-line p-5">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl" style={{ background: `color-mix(in srgb, ${meta.tone} 14%, transparent)`, color: meta.tone }}>
            <Icon className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-xs text-ink-2">
              {d.type} · {d.id}
            </div>
            <h2 className="truncate text-lg font-semibold">{d.name}</h2>
            <div className="mt-1">
              <StatusPill status={d.status} />
            </div>
          </div>
          <div className="group relative size-32 shrink-0 overflow-hidden rounded-xl border border-line bg-white sm:size-36">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={d.photo ?? DEVICE_PHOTOS[d.type].src}
              alt={d.photo ? `Photo of ${d.name}` : `Example ${d.type.toLowerCase()}`}
              className={`size-full ${d.photo ? "object-cover" : "object-contain p-1"}`}
            />
            {!d.photo && (
              <span className="absolute left-1.5 top-1.5 rounded bg-black/55 px-1.5 py-0.5 text-[10px] font-medium text-white group-hover:opacity-0">Example</span>
            )}
            <button
              onClick={() => fileRef.current?.click()}
              className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-black/55 py-1 text-[11px] font-medium text-white opacity-0 transition-opacity focus:opacity-100 group-hover:opacity-100"
            >
              <Camera className="size-3.5" /> {d.photo ? "Change photo" : "Add photo"}
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => onPhoto(e.target.files?.[0])} />
          </div>
          <button onClick={onClose} className="grid size-9 place-items-center rounded-lg hover:bg-surface-2" aria-label="Close">
            <X className="size-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
          {/* Live */}
          <section>
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-surface-2 p-3">
                <div className="text-xs text-ink-2">Reading now</div>
                <div className="mt-0.5 font-semibold tabular">{d.reading}</div>
              </div>
              <div className="rounded-xl bg-surface-2 p-3">
                <div className="text-xs text-ink-2">Last seen</div>
                <div className="mt-0.5 font-semibold tabular" suppressHydrationWarning>
                  {seen.time}
                </div>
                <div className="text-xs text-ink-2" suppressHydrationWarning>
                  {seen.date} · {seen.rel}
                </div>
              </div>
              <div className="rounded-xl bg-surface-2 p-3">
                <div className="text-xs text-ink-2">Power</div>
                <div className={`mt-0.5 font-semibold tabular ${d.battery !== null && d.battery < 20 ? "text-critical" : ""}`}>
                  {d.battery === null ? "Mains" : `Battery ${d.battery}%`}
                </div>
              </div>
            </div>
            <div className="mt-3 rounded-xl border border-line p-3">
              <div className="mb-1 flex justify-between text-xs text-ink-2">
                <span>Last 24 hours</span>
                <span>{meta.unit}</span>
              </div>
              <div className="h-24">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={hist} margin={{ top: 4, right: 2, bottom: 0, left: 2 }}>
                    <defs>
                      <linearGradient id={`dg-${uid}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={meta.tone} stopOpacity={0.35} />
                        <stop offset="100%" stopColor={meta.tone} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <YAxis hide domain={["dataMin", "dataMax"]} />
                    <Tooltip
                      cursor={{ stroke: "var(--text-3)", strokeDasharray: "3 3" }}
                      content={({ active, payload }) =>
                        active && payload?.length ? (
                          <div className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs shadow">
                            <div className="text-ink-2">{payload[0].payload.h}</div>
                            <div className="font-semibold text-ink tabular">
                              {payload[0].value == null ? "No data" : `${fmt(Number(payload[0].value), 2)} ${meta.unit}`}
                            </div>
                          </div>
                        ) : null
                      }
                    />
                    <Area dataKey="v" stroke={meta.tone} strokeWidth={2} fill={`url(#dg-${uid})`} isAnimationActive={false} connectNulls={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          {/* Settings */}
          <section>
            <h3 className="mb-2 text-sm font-semibold">Settings</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Name">
                <input className={field} value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
              <Field label="Location">
                <select className={field} value={location} onChange={(e) => setLocation(e.target.value)}>
                  {[...new Set([location, ...LOCATIONS])].map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
              </Field>
              <Field label="Show on dashboard">
                <select className={field} value={s.dashboard} onChange={(e) => setS({ ...s, dashboard: e.target.value })}>
                  {DASHBOARDS.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </Field>
              <Field label="Send a reading every">
                <select className={field} value={s.interval} onChange={(e) => setS({ ...s, interval: e.target.value })}>
                  {INTERVALS.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </Field>
              <Field label={meta.extra[0]}>
                <input className={field} value={s.extraA} onChange={(e) => setS({ ...s, extraA: e.target.value })} />
              </Field>
              <Field label={meta.extra[2]}>
                <input className={field} value={s.extraB} onChange={(e) => setS({ ...s, extraB: e.target.value })} />
              </Field>
              <div className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2.5 sm:col-span-2">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium">Alerts</div>
                  {s.alerts ? (
                    <input aria-label="Alert when" className={`${field} mt-1.5`} value={s.threshold} onChange={(e) => setS({ ...s, threshold: e.target.value })} />
                  ) : (
                    <div className="text-xs text-ink-2">No alerts for this device</div>
                  )}
                </div>
                <button
                  role="switch"
                  aria-checked={s.alerts}
                  aria-label="Alerts on or off"
                  onClick={() => setS({ ...s, alerts: !s.alerts })}
                  className={`relative h-6 w-10 shrink-0 rounded-full transition-colors ${s.alerts ? "bg-[var(--brand)]" : "bg-[var(--border)]"}`}
                >
                  <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-[left] ${s.alerts ? "left-[18px]" : "left-0.5"}`} />
                </button>
              </div>
            </div>
          </section>

          {/* Connection */}
          <section>
            <h3 className="mb-2 text-sm font-semibold">Connection & hardware</h3>
            <dl className="divide-y divide-line rounded-xl border border-line text-sm">
              {[
                ["Protocol", d.protocol],
                ["Address", conn.address],
                ["Signal", conn.signal],
                ["Gateway", d.type === "Gateway" ? "—" : "GW-01 · B1 plant room"],
                ["Firmware", `${d.firmware}${d.firmware < "1.3" ? " · update available" : " · up to date"}`],
                ["Serial number", `SN-${hash(d.id).toString().slice(0, 8)}`],
              ].map(([k, v]) => (
                <div key={k} className="flex items-start justify-between gap-4 px-3 py-2">
                  <dt className="shrink-0 text-ink-2">{k}</dt>
                  <dd className="text-right font-medium">{v}</dd>
                </div>
              ))}
            </dl>
            {!d.photo && (
              <p className="mt-2 text-[11px] text-ink-3">
                Example photo of a {d.type.toLowerCase()}: {DEVICE_PHOTOS[d.type].artist}, {DEVICE_PHOTOS[d.type].license},{" "}
                <a href={DEVICE_PHOTOS[d.type].page} target="_blank" rel="noreferrer" className="underline hover:text-ink-2">
                  Wikimedia Commons
                </a>
                . Use Add photo on the picture to upload the real unit.
              </p>
            )}
          </section>

          {/* Activity */}
          <section>
            <h3 className="mb-2 text-sm font-semibold">Recent activity</h3>
            <ol className="space-y-2">
              {events(d).map((e, i) => (
                <li key={i} className="flex gap-2.5 text-sm">
                  {e.tone === "critical" ? (
                    <AlertTriangle className="mt-0.5 size-4 shrink-0 text-critical" />
                  ) : e.tone === "warning" ? (
                    <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
                  ) : e.tone === "good" ? (
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-good" />
                  ) : (
                    <Activity className="mt-0.5 size-4 shrink-0 text-ink-3" />
                  )}
                  <div>
                    <div>{e.text}</div>
                    <div className="text-xs text-ink-3">{e.t}</div>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          {/* Maintenance */}
          <section className="flex flex-wrap gap-2 border-t border-line pt-4">
            <Button onClick={() => say(`Restart command sent to ${d.id}`)}>
              <RotateCcw className="size-4" /> Restart device
            </Button>
            {confirmRemove ? (
              <span className="flex items-center gap-2 text-sm">
                Remove {d.id}?
                <Button className="!border-critical !text-critical" onClick={onRemove}>
                  Yes, remove
                </Button>
                <Button variant="ghost" onClick={() => setConfirmRemove(false)}>
                  Cancel
                </Button>
              </span>
            ) : (
              <Button variant="ghost" className="!text-critical" onClick={() => setConfirmRemove(true)}>
                <Trash2 className="size-4" /> Remove device
              </Button>
            )}
          </section>
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center gap-2 border-t border-line p-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
          <span className="text-xs text-ink-2" role="status">
            {flash ? <span className="text-good-text">✓ {flash}</span> : dirty ? "Unsaved changes" : ""}
          </span>
          <div className="ml-auto flex gap-2">
            <Button onClick={onClose}>Close</Button>
            <Button
              variant="primary"
              disabled={!dirty || !name.trim()}
              onClick={() => {
                onSave({ name: name.trim(), location, settings: s });
                say("Settings saved and sent to the device");
              }}
            >
              Save changes
            </Button>
          </div>
        </div>
      </aside>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-ink-2">{label}</span>
      {children}
    </label>
  );
}

/* ------------------------------------------------------------------ */
/* Add device wizard                                                   */
/* ------------------------------------------------------------------ */

function AddDeviceWizard({ existing, onClose, onAdded }: { existing: Dev[]; onClose: () => void; onAdded: (d: Dev) => void }) {
  const nextId = (type: DType) => {
    const p = TYPE_META[type].prefix;
    let n = existing.filter((d) => d.id.startsWith(p)).length + 1;
    while (existing.some((d) => d.id === `${p}-${String(n).padStart(3, "0")}`)) n++;
    return `${p}-${String(n).padStart(3, "0")}`;
  };
  const [step, setStep] = useState(1);
  const [t, setT] = useState<DType>("Energy meter");
  const [protocol, setProtocol] = useState<Proto>("Modbus RTU");
  const [id, setId] = useState(() => nextId("Energy meter"));
  const [name, setName] = useState("");
  const [location, setLocation] = useState("Level 1");
  const [address, setAddress] = useState("");
  const [s, setS] = useState<Settings>(defaultSettings("Energy meter"));
  const [connecting, setConnecting] = useState<string[] | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEscape(() => {
    if (!connecting) onClose();
  });

  const meta = TYPE_META[t];
  const idTaken = existing.some((d) => d.id.toLowerCase() === id.trim().toLowerCase());
  const addrLabel =
    protocol === "Modbus RTU"
      ? "Modbus slave ID"
      : protocol === "Modbus TCP" || protocol === "Ethernet"
        ? "IP address"
        : protocol === "LoRaWAN"
          ? "DevEUI (on the label)"
          : protocol === "Zigbee"
            ? "IEEE address (on the label)"
            : "MAC address (on the label)";

  const pickType = (nt: DType) => {
    setT(nt);
    setProtocol(TYPE_META[nt].protocols[0]);
    setId(nextId(nt));
    setS(defaultSettings(nt));
    setAddress("");
  };

  const scan = () => {
    const hx = hash(`${id}${name}${address}${Math.random()}`).toString(16).toUpperCase().padStart(8, "0");
    setAddress(
      protocol === "LoRaWAN"
        ? `70B3D5${hx}AB`
        : protocol === "Modbus RTU"
          ? String((parseInt(hx.slice(0, 4), 16) % 200) + 1)
          : protocol === "Modbus TCP" || protocol === "Ethernet"
            ? `192.168.10.${(parseInt(hx.slice(0, 4), 16) % 200) + 20}`
            : protocol === "Zigbee"
              ? `00:12:4B:00:${hx.slice(0, 2)}:${hx.slice(2, 4)}:${hx.slice(4, 6)}`
              : `A4:CF:12:${hx.slice(0, 2)}:${hx.slice(2, 4)}:${hx.slice(4, 6)}`,
    );
    if (!name) setName(`${t} ${location}`);
  };

  const connect = () => {
    const lines = [`Looking for ${id} on gateway GW-01…`, `Found it on ${protocol}`, "Reading the first value…", `Applying settings: every ${s.interval}, shown on ${s.dashboard}`, "Done"];
    setConnecting([]);
    lines.forEach((ln, i) => timers.current.push(setTimeout(() => setConnecting((c) => [...(c ?? []), ln]), (i + 1) * 500)));
    timers.current.push(
      setTimeout(() => {
        const first =
          t === "Energy meter"
            ? "12.4 kW"
            : t === "Water meter"
              ? "0.6 m³/h"
              : t === "Occupancy"
                ? "0/20 occupied"
                : t === "Temp/Humidity"
                  ? "23.1°C · 60%"
                  : t === "Smart relay"
                    ? "OFF · 0 kW"
                    : t === "Pressure"
                      ? "3.6 bar"
                      : "0 devices";
        onAdded({
          id: id.trim(),
          name: name.trim(),
          type: t,
          location,
          protocol,
          status: "online",
          battery: protocol === "LoRaWAN" || protocol === "Zigbee" ? 100 : null,
          lastSeen: "now",
          reading: first,
          firmware: "2.0.0",
          settings: s,
          address: address.trim(),
          isNew: true,
        });
      }, (lines.length + 1) * 500),
    );
  };

  const canNext = step === 1 || (step === 2 && !!name.trim() && !!id.trim() && !idTaken && !!address.trim());

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label="Add device">
      <button aria-label="Close" className="absolute inset-0 bg-black/40" onClick={() => !connecting && onClose()} />
      <div className="relative flex max-h-[92dvh] w-full max-w-2xl flex-col rounded-t-2xl bg-surface shadow-2xl sm:rounded-2xl">
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-line p-5">
          <div>
            <h2 className="text-lg font-semibold">Add a device</h2>
            <ol className="mt-2 flex items-center gap-2 text-xs">
              {["Type", "Details", "Settings"].map((l, i) => (
                <li key={l} className="flex items-center gap-2">
                  <span
                    className={`grid size-5 place-items-center rounded-full text-[11px] font-semibold ${
                      step > i + 1 || connecting ? "bg-good text-white" : step === i + 1 ? "bg-[var(--brand)] text-white" : "bg-surface-2 text-ink-2"
                    }`}
                  >
                    {step > i + 1 || connecting ? "✓" : i + 1}
                  </span>
                  <span className={step === i + 1 ? "font-medium text-ink" : "text-ink-2"}>{l}</span>
                  {i < 2 && <span className="h-px w-6 bg-[var(--border)]" />}
                </li>
              ))}
            </ol>
          </div>
          <button onClick={onClose} disabled={!!connecting} className="grid size-9 place-items-center rounded-lg hover:bg-surface-2 disabled:opacity-40" aria-label="Close">
            <X className="size-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          {connecting ? (
            <div className="py-6">
              <div className="mx-auto max-w-sm space-y-2" role="status">
                {connecting.map((l, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm">
                    <CheckCircle2 className="size-4 shrink-0 text-good" /> {l}
                  </div>
                ))}
                {connecting.length < 5 && (
                  <div className="flex items-center gap-2 text-sm text-ink-2">
                    <Loader2 className="size-4 animate-spin" /> Connecting…
                  </div>
                )}
              </div>
            </div>
          ) : step === 1 ? (
            <>
              <p className="mb-3 text-sm text-ink-2">What are you adding?</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {(Object.keys(TYPE_META) as DType[]).map((k) => {
                  const m = TYPE_META[k];
                  const I = m.icon;
                  const on = k === t;
                  return (
                    <button
                      key={k}
                      onClick={() => pickType(k)}
                      aria-pressed={on}
                      className={`flex items-start gap-3 rounded-xl border p-3 text-left transition-colors ${
                        on ? "border-[var(--brand)] bg-[color-mix(in_srgb,var(--brand)_8%,transparent)]" : "border-line hover:bg-surface-2"
                      }`}
                    >
                      <span className="grid size-9 shrink-0 place-items-center rounded-lg" style={{ background: `color-mix(in srgb, ${m.tone} 14%, transparent)`, color: m.tone }}>
                        <I className="size-4" />
                      </span>
                      <span>
                        <span className="block text-sm font-medium">{k}</span>
                        <span className="block text-xs leading-snug text-ink-2">{m.blurb}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-4 max-w-xs">
                <Field label="How does it connect?">
                  <select className={field} value={protocol} onChange={(e) => setProtocol(e.target.value as Proto)}>
                    {meta.protocols.map((p) => (
                      <option key={p}>{p}</option>
                    ))}
                  </select>
                </Field>
              </div>
            </>
          ) : step === 2 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Name">
                <input className={field} value={name} onChange={(e) => setName(e.target.value)} placeholder={t === "Energy meter" ? "e.g. Chiller 4" : `e.g. ${t} Level 3`} autoFocus />
              </Field>
              <Field label="Device ID">
                <input className={`${field} ${idTaken ? "!border-critical" : ""}`} value={id} onChange={(e) => setId(e.target.value)} />
                {idTaken && <span className="mt-1 block text-xs text-critical">This ID is already used</span>}
              </Field>
              <Field label="Location">
                <select className={field} value={location} onChange={(e) => setLocation(e.target.value)}>
                  {LOCATIONS.map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
              </Field>
              <div>
                <label htmlFor="dev-addr" className="mb-1 block text-xs font-medium text-ink-2">
                  {addrLabel}
                </label>
                <div className="flex gap-2">
                  <input id="dev-addr" className={field} value={address} onChange={(e) => setAddress(e.target.value)} placeholder={protocol === "Modbus RTU" ? "e.g. 14" : ""} />
                  <Button type="button" onClick={scan} title="Scan the QR code on the device label">
                    <QrCode className="size-4" /> Scan
                  </Button>
                </div>
              </div>
              <p className="text-xs text-ink-3 sm:col-span-2">The address is printed on the device label. Press Scan to read the QR code with your phone camera.</p>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Show on dashboard">
                <select className={field} value={s.dashboard} onChange={(e) => setS({ ...s, dashboard: e.target.value })}>
                  {DASHBOARDS.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </Field>
              <Field label="Send a reading every">
                <select className={field} value={s.interval} onChange={(e) => setS({ ...s, interval: e.target.value })}>
                  {INTERVALS.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </Field>
              <Field label={meta.extra[0]}>
                <input className={field} value={s.extraA} onChange={(e) => setS({ ...s, extraA: e.target.value })} />
              </Field>
              <Field label={meta.extra[2]}>
                <input className={field} value={s.extraB} onChange={(e) => setS({ ...s, extraB: e.target.value })} />
              </Field>
              <Field label="Alert me when">
                <input className={field} value={s.threshold} onChange={(e) => setS({ ...s, threshold: e.target.value })} />
              </Field>
              <div className="rounded-xl bg-surface-2 p-3 text-xs leading-relaxed text-ink-2 sm:col-span-2">
                <span className="font-medium text-ink">Summary:</span> {name || "New device"} ({id}), {t.toLowerCase()} on {protocol} at {location}. It will report every {s.interval}{" "}
                and appear on {s.dashboard === "Not shown" ? "no dashboard" : `the ${s.dashboard} page`}.
              </div>
            </div>
          )}
        </div>

        {!connecting && (
          <div className="flex shrink-0 items-center gap-2 border-t border-line p-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
            {step > 1 && <Button onClick={() => setStep(step - 1)}>Back</Button>}
            {step === 2 && !canNext && <span className="text-xs text-ink-3">Fill in name, ID and address to continue</span>}
            <div className="ml-auto flex gap-2">
              <Button variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              {step < 3 ? (
                <Button variant="primary" disabled={!canNext} onClick={() => setStep(step + 1)}>
                  Next
                </Button>
              ) : (
                <Button variant="primary" onClick={connect}>
                  <Plus className="size-4" /> Connect & add
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
