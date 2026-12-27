"use client";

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
import { BedDouble, ChefHat, Droplets, Gauge, MoonStar, MoreHorizontal, Shirt, Waves } from "lucide-react";
import { Card, ChartBox, ChartTooltip, DataTable, Kpi, Legend, Page, PageHeader, ViewToggle } from "@/components/ui";
import { NOW, daily, fmt, money, waterHourly } from "@/lib/data";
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
  { zone: "Guest rooms", detail: "Showers, taps, toilets (risers L1–L10)", m3: 58.4, color: "var(--s1)", icon: BedDouble },
  { zone: "Kitchen", detail: "Dishwashing, prep, ice machines", m3: 17.9, color: "var(--s2)", icon: ChefHat },
  { zone: "Laundry", detail: "Washers for linen and towels", m3: 15.7, color: "var(--s3)", icon: Shirt },
  { zone: "Pool & spa", detail: "Top-up, backwash, showers", m3: 8.9, color: "var(--s4)", icon: Waves },
  { zone: "Other", detail: "Cooling tower, landscape, common areas", m3: 11.2, color: "var(--s5)", icon: MoreHorizontal },
];
const zoneTotal = zones.reduce((a, z) => a + z.m3, 0);

export default function WaterPage() {
  const { settings } = useApp();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [view, setView] = useState<"chart" | "table">("chart");
  const [hoverZone, setHoverZone] = useState<number | null>(null);
  const today = daily[daily.length - 1];
  const yday = daily[daily.length - 2];
  const nightMin = Math.min(...waterHourly.slice(1, 5).map((h) => h.m3 ?? 99));
  const nightExtra = Math.max(0, nightMin - NORMAL_NIGHT);
  const last29 = daily.slice(0, -1).map((d) => ({ label: d.label, m3: d.waterM3 }));
  const overDays = last29.filter((d) => d.m3 > DAILY_TARGET).length;
  const usedSoFar = waterHourly.slice(0, NOW.hour + 1).reduce((a, h) => a + (h.m3 ?? 0), 0);
  const typicalSoFar = flow.slice(0, NOW.hour + 1).reduce((a, h) => a + h.typical, 0);
  const vsTypical = ((usedSoFar - typicalSoFar) / typicalSoFar) * 100;

  return (
    <Page>
      <PageHeader
        title="Water"
        subtitle="How much water the hotel uses, what it costs, where it goes, and whether anything is leaking. Readings come from smart flow meters and pressure sensors linked wirelessly (LoRaWAN)."
      />

      <div className="grid shrink-0 grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Water used today" value={fmt(today.waterM3, 1)} unit="m³" icon={Droplets} tone="var(--s3)" note={`${fmt(today.waterM3 * 1000)} litres so far`} />
        <Kpi label="Cost today" value={money(today.waterM3 * settings.waterTariff)} icon={Waves} tone="var(--s1)" note={`at S$${settings.waterTariff.toFixed(2)} per m³`} />
        <Kpi
          label="Litres per occupied room (yesterday)"
          value={fmt((yday.waterM3 * 1000) / yday.roomNights)}
          unit="L"
          icon={Gauge}
          tone="var(--s5)"
          note="Industry good practice: under 800 L"
        />
        <Kpi
          label="Night flow (leak check)"
          value={fmt(nightMin, 2)}
          unit="m³/h"
          icon={MoonStar}
          tone="var(--s2)"
          note={nightExtra > 0.2 ? `${fmt(nightExtra, 1)} above normal ${NORMAL_NIGHT} m³/h` : `Normal is ${NORMAL_NIGHT} m³/h`}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2 fit:min-h-0 fit:flex-1 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_minmax(0,1fr)] fit:grid-rows-1">
        {/* 1. Today vs a normal day */}
        <Card
          className="lg:col-span-2 xl:col-span-1"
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
              <p className="mt-2 shrink-0 text-xs text-ink-2">
                Peaks at breakfast (07:00–09:00) and evening (19:00–22:00) are guest showers. Flow that stays high at night, when everyone is
                asleep, usually means a leak.
              </p>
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
        <Card title="Daily water vs target" subtitle="Last 29 days, m³ per day · orange days need a look">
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
              <BarChart data={last29} margin={{ top: 18, right: 4, left: -16, bottom: 0 }} barCategoryGap="22%">
                <CartesianGrid vertical={false} stroke="var(--grid)" strokeDasharray="3 5" />
                <XAxis dataKey="label" {...axis} interval="preserveStartEnd" minTickGap={18} />
                <YAxis {...axis} width={48} domain={[0, (max: number) => Math.ceil((max + 10) / 20) * 20]} />
                <Tooltip cursor={{ fill: "var(--surface-2)" }} content={<ChartTooltip unit=" m³" names={{ m3: "Water" }} />} />
                <ReferenceLine
                  y={DAILY_TARGET}
                  stroke="var(--text)"
                  strokeDasharray="6 4"
                />
                <Bar dataKey="m3" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                  {last29.map((d) => (
                    <Cell key={d.label} fill={d.m3 > DAILY_TARGET ? "var(--s2)" : "var(--s3)"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartBox>
        </Card>

        {/* 3. Where the water goes */}
        <Card title="Where the water goes" subtitle="Yesterday, by area">
          <div className="flex min-h-0 flex-col gap-3 fit:flex-1">
            <div className="relative mx-auto aspect-square w-full max-w-[200px] shrink-0 xl:max-w-[180px]">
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
                  <div className="text-2xl font-semibold tabular">
                    {hoverZone === null ? fmt(zoneTotal, 0) : fmt(zones[hoverZone].m3, 1)}
                    <span className="text-sm font-normal text-ink-2"> m³</span>
                  </div>
                  <div className="text-xs text-ink-2">{hoverZone === null ? "total" : zones[hoverZone].zone}</div>
                </div>
              </div>
            </div>

            <ul className="grid gap-1 sm:grid-cols-2 xl:grid-cols-1">
              {zones.map((z, i) => {
                const Icon = z.icon;
                return (
                  <li
                    key={z.zone}
                    onMouseEnter={() => setHoverZone(i)}
                    onMouseLeave={() => setHoverZone(null)}
                    className={`flex items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors ${hoverZone === i ? "bg-surface-2" : ""}`}
                  >
                    <span
                      className="grid size-7 shrink-0 place-items-center rounded-lg"
                      style={{ background: `color-mix(in srgb, ${z.color} 16%, transparent)`, color: z.color }}
                    >
                      <Icon className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium leading-tight">{z.zone}</span>
                      <span className="block truncate text-xs text-ink-3">{z.detail}</span>
                    </span>
                    <span className="shrink-0 text-right text-sm tabular">
                      <span className="font-semibold">{fmt((z.m3 / zoneTotal) * 100, 0)}%</span>
                      <span className="block text-xs text-ink-2">{fmt(z.m3, 1)} m³</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </Card>
      </div>
    </Page>
  );
}
