"use client";

import Link from "next/link";
import { useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowRight, Banknote, BedDouble, Droplets, Factory, Gauge, Leaf, Snowflake, SunMedium, Users, Zap } from "lucide-react";
import { Card, ChartBox, ChartTooltip, DataTable, Kpi, Legend, Page, PageHeader, Segmented, ViewToggle } from "@/components/ui";
import { CATEGORY_COVERAGE, COVERAGE_NOW, CPOR, LEAKS, MIX_TODAY, PMS } from "@/lib/v2";
import { LoadCurve, ShareBars } from "@/components/charts";
import { useApp } from "@/components/providers";
import {
  CATEGORIES,
  NOW,
  daily,
  fmt,
  money,
  mtd,
  rooms,
  today,
  todayCurve,
  todayHourly,
  yesterdaySameTime,
} from "@/lib/data";

export default function OverviewPage() {
  const { settings } = useApp();
  const [view, setView] = useState<"chart" | "table">("chart");
  const [split, setSplit] = useState<"total" | "asset">("asset");

  const nowKw = todayHourly[NOW.hour].total;
  const peakToday = Math.max(...todayHourly.slice(0, NOW.hour + 1).map((h) => h.total));
  const vsYesterday = ((today.total - yesterdaySameTime) / yesterdaySameTime) * 100;

  // Utility cost per occupied room night = (electricity + water cost) ÷ occupied room nights
  const past = daily.slice(1, -1);
  const cporAvg = past.reduce((a, d) => a + (d.cost + d.waterM3 * settings.waterTariff) / d.roomNights, 0) / past.length;

  // Load by asset, with the unmetered share split out as "blind spot (estimated)"
  const byAsset = todayHourly
    .filter((h) => h.hour <= NOW.hour)
    .map((h) => {
      const row: Record<string, number | string> = { label: h.label };
      let blind = 0;
      for (const c of CATEGORIES) {
        const cov = CATEGORY_COVERAGE[c.key];
        row[c.key] = Math.round(h[c.key] * cov);
        blind += h[c.key] * (1 - cov);
      }
      row.blind = Math.round(blind);
      return row;
    });
  const openLeakM3 = LEAKS.filter((l) => l.status !== "fixed").reduce((a, l) => a + l.lossM3Day, 0);

  const mtdCost = mtd.total * settings.tariff;
  const budgetToDate = (settings.monthlyBudget * NOW.day) / 31;
  const budgetDelta = ((mtdCost - budgetToDate) / budgetToDate) * 100;

  // Last 7 complete days
  const week = daily.slice(-8, -1).map((d) => ({ label: `${d.weekday} ${d.label.split(" ")[0]}`, kwh: d.total, cost: d.total * settings.tariff }));
  const weekTotal = week.reduce((a, d) => a + d.kwh, 0);

  // Biggest equipment loads right now (from sub-meters)
  const users = [
    { name: "Chiller 2", where: "Roof plant", kw: 131, color: "var(--s1)" },
    { name: "Chiller 1", where: "Roof plant", kw: 118, color: "var(--s1)" },
    { name: "Guest room floors", where: "Levels 1–10", kw: 96, color: "var(--s2)" },
    { name: "Main kitchen", where: "Level 1", kw: 41, color: "var(--s4)" },
    { name: "Corridor & lobby lights", where: "All floors", kw: 28, color: "var(--s3)" },
    { name: "Lobby air handler", where: "Level 1", kw: 22, color: "var(--s1)" },
  ];
  const maxUser = users[0].kw;

  const occupied = rooms.filter((r) => r.status === "occupied").length;
  const waste = rooms.filter((r) => r.waste).length;
  const glance = [
    { label: "Occupancy", value: `${Math.round((occupied / rooms.length) * 100)}%`, sub: `${occupied} of ${rooms.length} · PMS synced ${PMS.lastSync}`, icon: Users, tone: "var(--s1)", href: "/v2/rooms" },
    { label: "Vacant rooms, A/C on", value: String(waste), sub: `≈ ${money(waste * 7.5 * settings.tariff)} wasted / day`, icon: Snowflake, tone: "var(--s2)", href: "/v2/rooms" },
    { label: "Water today", value: `${fmt(today.waterM3, 1)} m³`, sub: `${fmt(openLeakM3, 1)} m³/day lost to open leaks`, icon: Droplets, tone: "var(--s3)", href: "/v2/water" },
    { label: "Solar today", value: `${fmt(MIX_TODAY.solar)} kWh`, sub: `${fmt(MIX_TODAY.renewableShare, 1)}% renewable`, icon: SunMedium, tone: "var(--s4)", href: "/v2/energy-mix" },
  ];

  return (
    <Page>
      <PageHeader
        title="Good afternoon"
        subtitle={`Energy so far today is ${vsYesterday > 0 ? "above" : "below"} yesterday at the same time.`}
      />

      <div className="grid shrink-0 grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Kpi label="Energy today" value={fmt(today.total)} unit="kWh" delta={vsYesterday} deltaLabel="vs yesterday" icon={Zap} tone="var(--s1)" />
        <Kpi label="Cost today" value={money(today.total * settings.tariff)} delta={vsYesterday} deltaLabel="vs yesterday" icon={Banknote} tone="var(--s3)" />
        <Kpi label="Demand now" value={fmt(nowKw)} unit="kW" icon={Gauge} tone="var(--s2)" note={`Today's peak ${fmt(peakToday)} kW`} />
        <Kpi label="Dec cost to date" value={money(mtdCost)} delta={budgetDelta} deltaLabel="vs budget" icon={Factory} tone="#6a4ce2" />
        <Kpi
          label="Utility cost / occupied room night"
          value={`S$${fmt(CPOR.value, 2)}`}
          delta={((CPOR.value - cporAvg) / cporAvg) * 100}
          deltaLabel={`vs 30-day avg · ${CPOR.date}`}
          icon={BedDouble}
          tone="var(--s5)"
        />
        <Kpi label="CO₂ today" value={fmt((today.total * settings.emissionFactor) / 1000, 2)} unit="t" icon={Leaf} tone="#0aac23" delta={vsYesterday} deltaLabel="vs yesterday" />
      </div>

      {/* Row A: 55% of the remaining height */}
      <div className="grid gap-4 fit:min-h-0 xl:flex-[11] xl:grid-cols-3 fit:grid-rows-1">
        <Card
          className="xl:col-span-2"
          title="Load profile today"
          subtitle={split === "asset" ? `Demand by asset, kW · sub-meters cover ${COVERAGE_NOW}% of the load` : "Whole-hotel demand, kW"}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Segmented
                ariaLabel="Split"
                value={split}
                onChange={setSplit}
                options={[
                  { value: "asset", label: "By asset" },
                  { value: "total", label: "Total" },
                ]}
              />
              <ViewToggle value={view} onChange={setView} />
            </div>
          }
        >
          {view === "chart" && split === "asset" ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Legend
                  items={[
                    ...CATEGORIES.map((c) => ({ label: c.short, color: c.color })),
                    { label: "Blind spot (not metered, estimated)", color: "var(--text-3)" },
                  ]}
                />
                <Link href="/v2/metering" className="text-xs font-medium text-brand hover:underline">
                  Fix blind spots →
                </Link>
              </div>
              <ChartBox className="mt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={byAsset} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                    <defs>
                      <pattern id="blindHatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                        <rect width="6" height="6" fill="var(--surface-2)" />
                        <line x1="0" y1="0" x2="0" y2="6" stroke="var(--text-3)" strokeWidth="2" />
                      </pattern>
                    </defs>
                    <CartesianGrid vertical={false} stroke="var(--grid)" />
                    <XAxis dataKey="label" tickLine={false} axisLine={false} interval={2} />
                    <YAxis tickLine={false} axisLine={false} width={48} tickFormatter={(v) => fmt(v)} />
                    <Tooltip
                      cursor={{ stroke: "var(--text-3)", strokeDasharray: "3 3" }}
                      content={
                        <ChartTooltip
                          unit=" kW"
                          names={{ ...Object.fromEntries(CATEGORIES.map((c) => [c.key, c.label])), blind: "Blind spot (estimated)" }}
                          total
                        />
                      }
                    />
                    <ReferenceLine x={`${String(NOW.hour).padStart(2, "0")}:00`} stroke="var(--text-3)" strokeDasharray="2 3" />
                    {CATEGORIES.map((c) => (
                      <Area key={c.key} dataKey={c.key} stackId="a" stroke={c.color} strokeWidth={1.5} fill={c.color} fillOpacity={0.55} isAnimationActive={false} />
                    ))}
                    <Area dataKey="blind" stackId="a" stroke="var(--text-3)" strokeWidth={1} fill="url(#blindHatch)" isAnimationActive={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </ChartBox>
            </>
          ) : view === "chart" ? (
            <>
              <Legend
                items={[
                  { label: "Today (actual)", color: "var(--s1)", line: true },
                  { label: "Forecast", color: "var(--s1)", line: true, dashed: true },
                  { label: "Yesterday", color: "var(--text-3)", line: true },
                ]}
              />
              <ChartBox className="mt-2">
                <LoadCurve data={todayCurve} height="100%" />
              </ChartBox>
            </>
          ) : (
            <DataTable
              columns={[
                { key: "label", label: "Hour" },
                { key: "today", label: "Today kW", align: "right" },
                { key: "yesterday", label: "Yesterday kW", align: "right" },
              ]}
              rows={todayCurve.map((p) => ({
                label: p.label,
                today: p.actual !== null ? fmt(p.actual) : `${fmt(p.forecast ?? 0)} (fcst)`,
                yesterday: fmt(p.yesterday),
              }))}
            />
          )}
        </Card>

        <Card title="Where the energy goes" subtitle={`Today so far · ${fmt(today.total)} kWh · air-con is the biggest lever`}>
          <div className="xl:my-auto">
          <ShareBars
            items={CATEGORIES.map((c) => ({ label: c.label, value: today[c.key], color: c.color })).sort((a, b) => b.value - a.value)}
          />
          </div>
        </Card>
      </div>

      {/* Row B: 45% of the remaining height */}
      <div className="grid gap-4 lg:grid-cols-2 fit:min-h-0 xl:flex-[9] xl:grid-cols-3 fit:grid-rows-1">
        <Card
          title="Last 7 days"
          subtitle={`${fmt(weekTotal / 1000, 1)} MWh · ${money(weekTotal * settings.tariff)} in total`}
          action={
            <Link href="/v2/analysis" className="flex items-center gap-1 text-sm font-medium text-brand">
              Details <ArrowRight className="size-4" />
            </Link>
          }
        >
          <ChartBox mobileHeight="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={week} margin={{ top: 4, right: 4, left: -8, bottom: 0 }} barCategoryGap="28%">
                <CartesianGrid vertical={false} stroke="var(--grid)" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} interval={0} />
                <YAxis tickLine={false} axisLine={false} width={44} tickFormatter={(v) => `${fmt(v / 1000, 0)}k`} />
                <Tooltip cursor={{ fill: "var(--surface-2)" }} content={<ChartTooltip unit=" kWh" names={{ kwh: "Energy" }} />} />
                <Bar dataKey="kwh" fill="var(--s1)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </ChartBox>
        </Card>

        <Card
          title="Biggest users right now"
          subtitle="Live sub-meter readings, kW"
          action={
            <Link href="/v2/live" className="flex items-center gap-1 text-sm font-medium text-brand">
              Live <ArrowRight className="size-4" />
            </Link>
          }
        >
          <ul className="flex flex-col gap-2.5 fit:min-h-full xl:justify-between xl:gap-2">
            {users.map((u) => (
              <li key={u.name}>
                <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate">
                    <span className="font-medium">{u.name}</span>
                    <span className="ml-1.5 text-xs text-ink-3">{u.where}</span>
                  </span>
                  <span className="shrink-0 font-medium tabular">{u.kw} kW</span>
                </div>
                <div className="h-1.5 rounded-full bg-surface-2">
                  <div className="h-1.5 rounded-full" style={{ width: `${(u.kw / maxUser) * 100}%`, background: u.color }} />
                </div>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Today at a glance" className="lg:col-span-2 xl:col-span-1">
          <div className="grid grid-cols-2 gap-3 fit:min-h-full fit:grid-rows-2">
            {glance.map((g) => (
              <Link
                key={g.label}
                href={g.href}
                className="flex min-h-0 flex-col justify-center gap-1 rounded-xl border border-line p-3 transition hover:border-brand hover:bg-surface-2"
              >
                <span className="flex items-center gap-2">
                  <span
                    className="grid size-8 shrink-0 place-items-center rounded-lg"
                    style={{ background: `color-mix(in srgb, ${g.tone} 14%, transparent)`, color: g.tone }}
                  >
                    <g.icon className="size-4" />
                  </span>
                  <span className="text-sm leading-tight text-ink-2">{g.label}</span>
                </span>
                <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                  <span className="text-xl font-semibold tabular">{g.value}</span>
                  <span className="truncate text-xs text-ink-3">{g.sub}</span>
                </span>
              </Link>
            ))}
          </div>
        </Card>
      </div>
    </Page>
  );
}
