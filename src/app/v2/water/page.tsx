"use client";

import Link from "next/link";
import { useId, useState } from "react";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  BedDouble,
  CheckCircle2,
  ChefHat,
  Database,
  Droplets,
  Gauge,
  MoreHorizontal,
  Receipt,
  ScanSearch,
  Shirt,
  Wrench,
  Waves,
} from "lucide-react";
import { Card, ChartBox, ChartTooltip, DataTable, Kpi, Legend, Page, PageHeader, ViewToggle } from "@/components/ui";
import { NOW, daily, fmt, money, waterHourly } from "@/lib/data";
import { LEAKS, WATER_CHARGES, type Leak, type LeakStatus } from "@/lib/v2";
import { useApp } from "@/components/providers";

const axis = { tickLine: false, axisLine: false } as const;

/** Daily water target for the property (m³/day). */
const DAILY_TARGET = 155;
/** Normal overnight flow when nothing is leaking (m³/h). */
const NORMAL_NIGHT = 2.2;

const gauss = (x: number, mu: number, sigma: number) => Math.exp(-((x - mu) ** 2) / (2 * sigma ** 2));
const typicalAt = (h: number) => +(2.2 + 6.5 * gauss(h, 8, 1.6) + 5.5 * gauss(h, 20.5, 2) + 2 * gauss(h, 13, 2)).toFixed(2);

const flow = waterHourly.map((h, i) => ({ label: h.label, today: h.m3, typical: typicalAt(i) }));

const zones = [
  { zone: "Guest rooms", detail: "Showers, taps, toilets", m3: 58.4, color: "var(--s1)", icon: BedDouble },
  { zone: "Kitchen", detail: "Dishwashing, prep, ice", m3: 17.9, color: "var(--s2)", icon: ChefHat },
  { zone: "Laundry", detail: "Linen and towels", m3: 15.7, color: "var(--s3)", icon: Shirt },
  { zone: "Pool & spa", detail: "Top-up, backwash", m3: 8.9, color: "var(--s4)", icon: Waves },
  { zone: "Other", detail: "Cooling tower, landscape", m3: 11.2, color: "var(--s5)", icon: MoreHorizontal },
];
const zoneTotal = zones.reduce((a, z) => a + z.m3, 0);

const STEPS: { key: LeakStatus; label: string; icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>; color: string }[] = [
  { key: "detected", label: "Detected", icon: AlertOctagon, color: "var(--critical)" },
  { key: "verified", label: "Verified", icon: ScanSearch, color: "var(--serious)" },
  { key: "repairing", label: "Repairing", icon: Wrench, color: "var(--warning)" },
  { key: "fixed", label: "Fixed", icon: CheckCircle2, color: "var(--good)" },
];
const stepOf = (s: LeakStatus) => STEPS.find((x) => x.key === s)!;
const NEXT: Partial<Record<LeakStatus, { to: LeakStatus; label: string }>> = {
  detected: { to: "verified", label: "Mark verified" },
  verified: { to: "repairing", label: "Start repair" },
  repairing: { to: "fixed", label: "Mark fixed" },
};

function LeakStatusChip({ status }: { status: LeakStatus }) {
  const s = stepOf(status);
  const Icon = s.icon;
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5 text-xs font-medium text-ink">
      <Icon className="size-3.5" style={{ color: s.color }} />
      {s.label}
    </span>
  );
}

export default function WaterPage() {
  const { settings } = useApp();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [view, setView] = useState<"chart" | "table">("chart");
  const [hoverZone, setHoverZone] = useState<number | null>(null);
  const [leaks, setLeaks] = useState<Leak[]>(LEAKS);
  const today = daily[daily.length - 1];
  const yday = daily[daily.length - 2];
  const nightMin = Math.min(...waterHourly.slice(1, 5).map((h) => h.m3 ?? 99));
  const last29 = daily.slice(0, -1).map((d) => ({ label: d.label, m3: d.waterM3 }));
  const overDays = last29.filter((d) => d.m3 > DAILY_TARGET).length;
  const usedSoFar = waterHourly.slice(0, NOW.hour + 1).reduce((a, h) => a + (h.m3 ?? 0), 0);
  const typicalSoFar = flow.slice(0, NOW.hour + 1).reduce((a, h) => a + h.typical, 0);
  const vsTypical = ((usedSoFar - typicalSoFar) / typicalSoFar) * 100;
  const month = daily.reduce((a, d) => a + d.waterM3, 0);

  const open = leaks.filter((l) => l.status !== "fixed");
  const lostPerDay = open.reduce((a, l) => a + l.lossM3Day, 0);
  const savedM3 = leaks.filter((l) => l.status === "fixed").reduce((a, l) => a + l.lossM3Day * Math.max(1, l.fixedDaysAgo ?? 0), 0);
  const tariffScale = settings.waterTariff / WATER_CHARGES.reduce((a, c) => a + c.perM3, 0);
  const charges = WATER_CHARGES.map((c, i) => ({ ...c, perM3: c.perM3 * tariffScale, color: ["var(--s1)", "var(--s2)", "var(--s3)"][i] }));

  const advance = (id: string) =>
    setLeaks((ls) =>
      ls.map((l) => {
        const n = NEXT[l.status];
        if (l.id !== id || !n) return l;
        return { ...l, status: n.to, fixedDaysAgo: n.to === "fixed" ? 0 : l.fixedDaysAgo };
      }),
    );

  return (
    <Page>
      <PageHeader
        title="Water"
        subtitle="How much water the hotel uses, what each charge costs, where it goes, and every leak from detection to repair. Smart flow meters and pressure sensors report over LoRaWAN."
      />

      <div className="grid shrink-0 grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Water used today" value={fmt(today.waterM3, 1)} unit="m³" icon={Droplets} tone="var(--s3)" note={`${fmt(today.waterM3 * 1000)} litres so far`} />
        <Kpi label="Water bill today" value={money(today.waterM3 * settings.waterTariff)} icon={Receipt} tone="var(--s1)" note={`3 charges, S$${settings.waterTariff.toFixed(2)} per m³ in total`} />
        <Kpi
          label="Litres per occupied room (yesterday)"
          value={fmt((yday.waterM3 * 1000) / yday.roomNights)}
          unit="L"
          icon={Gauge}
          tone="var(--s5)"
          note="Industry good practice: under 800 L"
        />
        <Kpi
          label="Lost to open leaks"
          value={fmt(lostPerDay, 1)}
          unit="m³/day"
          icon={AlertTriangle}
          tone="var(--s2)"
          note={`${money(lostPerDay * settings.waterTariff)} a day · night flow ${fmt(nightMin, 1)} m³/h (normal ${NORMAL_NIGHT})`}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2 fit:min-h-0 fit:flex-1 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_minmax(0,1.1fr)] fit:grid-rows-2">
        {/* 1. Today vs a normal day */}
        <Card
          title="Today vs a normal day"
          subtitle="Whole-hotel flow, m³ per hour"
          action={<ViewToggle value={view} onChange={setView} />}
        >
          {view === "chart" ? (
            <>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <Legend
                  items={[
                    { label: "Today", color: "var(--s3)", line: true },
                    { label: "Normal day", color: "var(--text-3)", line: true, dashed: true },
                  ]}
                />
                <span className="text-xs text-ink-2">
                  So far: <span className="font-semibold text-ink tabular">{vsTypical >= 0 ? "+" : ""}{fmt(vsTypical, 0)}%</span> vs normal
                </span>
              </div>
              <ChartBox>
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={flow} margin={{ top: 18, right: 8, left: -16, bottom: 0 }}>
                    <defs>
                      <linearGradient id={`wf-${uid}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--s3)" stopOpacity={0.45} />
                        <stop offset="100%" stopColor="var(--s3)" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} stroke="var(--grid)" strokeDasharray="3 5" />
                    <ReferenceArea
                      x1="00:00"
                      x2="05:00"
                      fill="var(--text-3)"
                      fillOpacity={0.08}
                      label={{ value: "Night: should be low", position: "insideTop", fill: "var(--text-2)", fontSize: 11 }}
                    />
                    <XAxis dataKey="label" {...axis} interval={3} />
                    <YAxis {...axis} width={48} />
                    <Tooltip
                      cursor={{ stroke: "var(--text-3)", strokeDasharray: "3 3" }}
                      content={<ChartTooltip unit=" m³/h" names={{ today: "Today", typical: "Normal day" }} />}
                    />
                    <ReferenceLine
                      x={waterHourly[NOW.hour].label}
                      stroke="var(--text-3)"
                      label={{ value: "Now", position: "top", fill: "var(--text-2)", fontSize: 11 }}
                    />
                    <Line dataKey="typical" stroke="var(--text-3)" strokeWidth={1.5} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
                    <Area
                      dataKey="today"
                      stroke="var(--s3)"
                      strokeWidth={2.5}
                      fill={`url(#wf-${uid})`}
                      className="water-glow"
                      dot={false}
                      activeDot={{ r: 5, fill: "var(--s3)", stroke: "var(--surface)", strokeWidth: 2 }}
                      isAnimationActive={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </ChartBox>
            </>
          ) : (
            <DataTable
              columns={[
                { key: "label", label: "Hour" },
                { key: "today", label: "Today m³/h", align: "right" },
                { key: "typical", label: "Normal m³/h", align: "right" },
              ]}
              rows={flow.filter((h) => h.today !== null).map((h) => ({ label: h.label, today: fmt(h.today!, 2), typical: fmt(h.typical, 2) }))}
            />
          )}
        </Card>

        {/* 2. Daily trend vs target */}
        <Card title="Daily water vs target" subtitle="Last 29 days, m³ per day">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <Legend
              items={[
                { label: "Within target", color: "var(--s3)" },
                { label: "Over target", color: "var(--s2)" },
                { label: `Target ${DAILY_TARGET} m³`, color: "var(--text)", line: true, dashed: true },
              ]}
            />
            <span className="text-xs text-ink-2">
              <span className="font-semibold text-ink tabular">{overDays}</span> of 29 days over
            </span>
          </div>
          <ChartBox>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={last29} margin={{ top: 8, right: 4, left: -16, bottom: 0 }} barCategoryGap="22%">
                <CartesianGrid vertical={false} stroke="var(--grid)" strokeDasharray="3 5" />
                <XAxis dataKey="label" {...axis} interval="preserveStartEnd" minTickGap={18} />
                <YAxis {...axis} width={48} domain={[0, (max: number) => Math.ceil((max + 10) / 20) * 20]} />
                <Tooltip cursor={{ fill: "var(--surface-2)" }} content={<ChartTooltip unit=" m³" names={{ m3: "Water" }} />} />
                <ReferenceLine y={DAILY_TARGET} stroke="var(--text)" strokeDasharray="6 4" />
                <Bar dataKey="m3" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                  {last29.map((d) => (
                    <Cell key={d.label} fill={d.m3 > DAILY_TARGET ? "var(--s2)" : "var(--s3)"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartBox>
        </Card>

        {/* 3. Leaks: detection → fix → water saved */}
        <Card
          className="lg:col-span-2 xl:col-span-1 xl:col-start-3 xl:row-span-2 xl:row-start-1"
          title="Leaks: found, fixed and saved"
          subtitle="Every leak from detection to repair, with the water it wastes or has saved"
        >
          <div className="grid shrink-0 grid-cols-2 gap-2">
            <div className="rounded-xl border border-line p-3">
              <div className="flex items-center gap-1.5 text-xs text-ink-2">
                <AlertTriangle className="size-3.5 text-serious" /> Still leaking
              </div>
              <div className="mt-1 text-xl font-semibold tabular">
                {fmt(lostPerDay, 1)} <span className="text-sm font-normal text-ink-2">m³/day</span>
              </div>
              <div className="text-xs text-ink-3">{money(lostPerDay * settings.waterTariff)} a day · {open.length} open</div>
            </div>
            <div className="rounded-xl border border-line p-3">
              <div className="flex items-center gap-1.5 text-xs text-ink-2">
                <CheckCircle2 className="size-3.5 text-good" /> Saved by repairs
              </div>
              <div className="mt-1 text-xl font-semibold tabular">
                {fmt(savedM3, 0)} <span className="text-sm font-normal text-ink-2">m³</span>
              </div>
              <div className="text-xs text-ink-3">{money(savedM3 * settings.waterTariff)} since each fix</div>
            </div>
          </div>

          {/* Pipeline */}
          <ol className="mt-3 grid shrink-0 grid-cols-4 gap-1 text-xs" aria-label="Leak pipeline: detected, verified, repairing, fixed">
            {STEPS.map((s, i) => {
              const Icon = s.icon;
              const n = leaks.filter((l) => l.status === s.key).length;
              return (
                <li key={s.key} className="relative rounded-lg bg-surface-2 px-1 py-1.5 text-center">
                  <span className="flex items-center justify-center gap-1">
                    <Icon className="size-3.5 shrink-0" style={{ color: s.color }} />
                    <span className="text-sm font-semibold text-ink tabular">{n}</span>
                  </span>
                  <span className="block truncate text-ink-2">{s.label}</span>
                  {i < STEPS.length - 1 && (
                    <ArrowRight className="absolute -right-2 top-1/2 z-10 size-3 -translate-y-1/2 rounded-full bg-surface text-ink-3" aria-hidden />
                  )}
                </li>
              );
            })}
          </ol>

          <ul className="mt-3 flex flex-col gap-2">
            {leaks.map((l) => {
              const n = NEXT[l.status];
              const fixed = l.status === "fixed";
              const saved = l.lossM3Day * Math.max(1, l.fixedDaysAgo ?? 0);
              return (
                <li key={l.id} className="rounded-xl border border-line p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold leading-snug">{l.location}</div>
                      <div className="text-xs text-ink-3">
                        {l.id} · found {l.detected} · {l.ticket}
                      </div>
                    </div>
                    <LeakStatusChip status={l.status} />
                  </div>
                  <dl className="mt-2 grid gap-1 text-xs">
                    <div className="flex gap-1.5">
                      <dt className="flex shrink-0 items-center gap-1 text-ink-2">
                        <ScanSearch className="size-3.5" /> How found:
                      </dt>
                      <dd className="text-ink">{l.how}</dd>
                    </div>
                    <div className="flex gap-1.5">
                      <dt className="flex shrink-0 items-center gap-1 text-ink-2">
                        <Wrench className="size-3.5" /> Fix:
                      </dt>
                      <dd className="text-ink">{l.fix}</dd>
                    </div>
                  </dl>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2 text-xs">
                    {fixed ? (
                      <span className="text-ink-2">
                        Saved <span className="font-semibold text-ink tabular">{fmt(saved, 1)} m³</span> ({money(saved * settings.waterTariff)})
                        {l.fixedDaysAgo ? ` in ${l.fixedDaysAgo} days` : " so far"}
                      </span>
                    ) : (
                      <span className="text-ink-2">
                        Wasting <span className="font-semibold text-ink tabular">{fmt(l.lossM3Day, 1)} m³/day</span> (
                        {money(l.lossM3Day * settings.waterTariff)}/day) · fixing saves {money(l.lossM3Day * settings.waterTariff * 30)}/month
                      </span>
                    )}
                    {n && (
                      <button
                        onClick={() => advance(l.id)}
                        className="rounded-md border border-line px-2 py-1 font-medium text-ink hover:bg-surface-2"
                      >
                        {n.label}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>

        {/* 4. Where the water goes */}
        <Card title="Where the water goes" subtitle="Yesterday, by area">
          <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start fit:min-h-0">
            <div className="relative aspect-square w-40 shrink-0 xl:w-[min(9.5rem,40%)]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={zones}
                    dataKey="m3"
                    nameKey="zone"
                    innerRadius="64%"
                    outerRadius="100%"
                    paddingAngle={1.5}
                    stroke="var(--surface)"
                    strokeWidth={2}
                    startAngle={90}
                    endAngle={-270}
                    isAnimationActive={false}
                    onMouseEnter={(_, i) => setHoverZone(i)}
                    onMouseLeave={() => setHoverZone(null)}
                  >
                    {zones.map((z, i) => (
                      <Cell key={z.zone} fill={z.color} opacity={hoverZone === null || hoverZone === i ? 1 : 0.35} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                <div>
                  <div className="text-lg font-semibold tabular">
                    {hoverZone === null ? fmt(zoneTotal, 0) : fmt(zones[hoverZone].m3, 1)}
                    <span className="text-xs font-normal text-ink-2"> m³</span>
                  </div>
                  <div className="text-xs text-ink-2">{hoverZone === null ? "total" : zones[hoverZone].zone}</div>
                </div>
              </div>
            </div>

            <ul className="grid w-full min-w-0 flex-1 gap-0.5">
              {zones.map((z, i) => {
                const Icon = z.icon;
                return (
                  <li
                    key={z.zone}
                    onMouseEnter={() => setHoverZone(i)}
                    onMouseLeave={() => setHoverZone(null)}
                    title={z.detail}
                    className={`flex items-center gap-2 rounded-lg px-1.5 py-1 transition-colors ${hoverZone === i ? "bg-surface-2" : ""}`}
                  >
                    <span
                      className="grid size-6 shrink-0 place-items-center rounded-md"
                      style={{ background: `color-mix(in srgb, ${z.color} 16%, transparent)`, color: z.color }}
                    >
                      <Icon className="size-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium leading-tight">{z.zone}</span>
                      <span className="block truncate text-xs text-ink-3 xl:hidden">{z.detail}</span>
                    </span>
                    <span className="shrink-0 text-right text-sm font-semibold tabular">{fmt((z.m3 / zoneTotal) * 100, 0)}%</span>
                  </li>
                );
              })}
            </ul>
          </div>
        </Card>

        {/* 5. Water charges */}
        <Card
          title="What the water bill is made of"
          subtitle={`Three charges per m³ · total S$${settings.waterTariff.toFixed(2)}`}
        >
          <div className="flex h-3 shrink-0 gap-0.5 overflow-hidden rounded-full" aria-hidden>
            {charges.map((c) => (
              <span key={c.item} style={{ flex: c.perM3, background: c.color }} />
            ))}
          </div>
          <table className="mt-2 w-full text-sm">
            <thead className="text-xs text-ink-2">
              <tr>
                <th className="py-1.5 pr-2 text-left font-medium">Charge</th>
                <th className="whitespace-nowrap py-1.5 pr-2 text-right font-medium">per m³</th>
                <th className="py-1.5 pr-2 text-right font-medium">Today</th>
                <th className="py-1.5 text-right font-medium">30 days</th>
              </tr>
            </thead>
            <tbody>
              {charges.map((c) => (
                <tr key={c.item} className="border-t border-line">
                  <td className="py-1.5 pr-2">
                    <span className="flex items-center gap-1.5">
                      <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: c.color }} />
                      {c.item}
                    </span>
                  </td>
                  <td className="py-1.5 pr-2 text-right tabular">{c.perM3.toFixed(2)}</td>
                  <td className="py-1.5 pr-2 text-right tabular">{money(c.perM3 * today.waterM3)}</td>
                  <td className="py-1.5 text-right tabular">{money(c.perM3 * month)}</td>
                </tr>
              ))}
              <tr className="border-t border-line font-semibold">
                <td className="py-1.5 pr-2">Total</td>
                <td className="py-1.5 pr-2 text-right tabular">{settings.waterTariff.toFixed(2)}</td>
                <td className="py-1.5 pr-2 text-right tabular">{money(settings.waterTariff * today.waterM3)}</td>
                <td className="py-1.5 text-right tabular">{money(settings.waterTariff * month)}</td>
              </tr>
            </tbody>
          </table>
          <Link
            href="/v2/dictionary#schema"
            className="mt-2 flex shrink-0 items-center gap-1.5 text-xs font-medium text-brand hover:underline"
          >
            <Database className="size-3.5" /> Water, electricity, gas and solar share one data schema
            <ArrowRight className="size-3" />
          </Link>
        </Card>
      </div>
    </Page>
  );
}
