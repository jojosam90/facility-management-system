"use client";

import { useState } from "react";
import { Banknote, Gauge, TrendingUp, Zap } from "lucide-react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, ChartBox, ChartTooltip, DataTable, Kpi, Legend, Page, PageHeader, Segmented, ViewToggle } from "@/components/ui";
import { ShareBars, StackedDaily } from "@/components/charts";
import { CATEGORIES, daily, fmt, heatmap, money } from "@/lib/data";
import { useApp } from "@/components/providers";

type Range = "7" | "14" | "29";

// Sequential blue ramp (light → dark), reference palette steps 100–700.
const RAMP = ["#cce3fd", "#9dc8f7", "#6aabf1", "#338ced", "#2370cd", "#1757ac", "#0e3d7e"];

export default function AnalysisPage() {
  const { settings } = useApp();
  const [range, setRange] = useState<Range>("14");
  const [view, setView] = useState<"chart" | "table">("chart");
  const [hover, setHover] = useState<{ wd: string; h: number; v: number } | null>(null);

  // Exclude today's partial day from analysis.
  const full = daily.slice(0, -1);
  const data = full.slice(-Number(range));
  const prev = full.slice(-Number(range) * 2, -Number(range));
  const total = data.reduce((a, d) => a + d.total, 0);
  const prevTotal = prev.reduce((a, d) => a + d.total, 0);
  const avgPeak = data.reduce((a, d) => a + d.peakKw, 0) / data.length;
  const maxPeak = Math.max(...data.map((d) => d.peakKw));
  const intensity = data.map((d) => ({ label: d.label, value: +(d.total / d.roomNights).toFixed(1) }));
  const avgIntensity = intensity.reduce((a, d) => a + d.value, 0) / intensity.length;
  const byCat = CATEGORIES.map((c) => ({ label: c.label, value: data.reduce((a, d) => a + d[c.key], 0), color: c.color })).sort(
    (a, b) => b.value - a.value,
  );

  const allVals = heatmap.flatMap((r) => r.values);
  const min = Math.min(...allVals);
  const max = Math.max(...allVals);
  const colorFor = (v: number) => RAMP[Math.min(RAMP.length - 1, Math.floor(((v - min) / (max - min + 1e-6)) * RAMP.length))];

  return (
    <Page>
      <PageHeader
        title="Consumption analysis"
        subtitle="Trends, breakdowns and patterns. Today's partial day is excluded."
        actions={
          <Segmented
            ariaLabel="Date range"
            value={range}
            onChange={setRange}
            options={[
              { value: "7", label: "7 days" },
              { value: "14", label: "14 days" },
              { value: "29", label: "29 days" },
            ]}
          />
        }
      />

      <div className="grid shrink-0 grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label={`Energy, last ${range} days`} value={fmt(total / 1000, 1)} unit="MWh" delta={prev.length === data.length ? ((total - prevTotal) / prevTotal) * 100 : undefined} deltaLabel="vs previous period" icon={Zap} tone="var(--s1)" />
        <Kpi label="Cost" value={money(total * settings.tariff)} icon={Banknote} tone="var(--s3)" />
        <Kpi label="Avg daily peak" value={fmt(avgPeak)} unit="kW" icon={Gauge} tone="var(--s2)" />
        <Kpi label="Highest peak" value={fmt(maxPeak)} unit="kW" icon={TrendingUp} tone="#6a4ce2" />
      </div>

      <div className="grid gap-4 fit:min-h-[230px] fit:flex-1 xl:grid-cols-3 fit:grid-rows-1">
        <Card className="xl:col-span-2" title="Daily energy by category" subtitle="kWh per day" action={<ViewToggle value={view} onChange={setView} />}>
          {view === "chart" ? (
            <>
              <Legend items={CATEGORIES.map((c) => ({ label: c.label, color: c.color }))} />
              <ChartBox className="mt-2">
                <StackedDaily data={data} height="100%" />
              </ChartBox>
            </>
          ) : (
            <DataTable
              columns={[{ key: "label", label: "Date" }, ...CATEGORIES.map((c) => ({ key: c.key, label: c.short, align: "right" as const })), { key: "total", label: "Total", align: "right" }]}
              rows={data.map((d) => ({
                label: `${d.weekday} ${d.label}`,
                ...Object.fromEntries(CATEGORIES.map((c) => [c.key, fmt(d[c.key])])),
                total: <span className="font-medium">{fmt(d.total)}</span>,
              }))}
            />
          )}
        </Card>

        <Card title="Share by category" subtitle={`Last ${range} days`}>
          <div className="min-h-0 xl:my-auto fit:overflow-y-auto">
            <ShareBars items={byCat} />
          </div>
        </Card>
      </div>

      <div className="grid gap-4 fit:min-h-[180px] xl:shrink xl:grid-cols-2 fit:grid-rows-1">
        <Card title="When is energy used?" subtitle="Average kW by hour and weekday, last 4 weeks">
          <div className="overflow-x-auto">
            <div className="min-w-[560px]">
              <div className="grid grid-cols-[36px_repeat(24,1fr)] gap-[2px]">
                {heatmap.map((row) => (
                  <div key={row.weekday} className="contents">
                    <div className="pr-1 text-right text-xs leading-6 text-ink-3 xl:leading-5">{row.weekday}</div>
                    {row.values.map((v, h) => (
                      <div
                        key={h}
                        className="h-6 rounded-[3px] outline-offset-1 xl:h-5 hover:outline hover:outline-2 hover:outline-[var(--text)]"
                        style={{ background: colorFor(v) }}
                        onMouseEnter={() => setHover({ wd: row.weekday, h, v })}
                        onMouseLeave={() => setHover(null)}
                        title={`${row.weekday} ${String(h).padStart(2, "0")}:00 – ${fmt(v)} kW`}
                      />
                    ))}
                  </div>
                ))}
                <div />
                {Array.from({ length: 24 }, (_, h) => (
                  <div key={h} className="pt-1 text-center text-[11px] text-ink-3">
                    {h % 3 === 0 ? String(h).padStart(2, "0") : ""}
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-2">
            <div className="flex items-center gap-2">
              <span className="tabular">{fmt(min)} kW</span>
              <div className="flex">
                {RAMP.map((c) => (
                  <span key={c} className="h-2.5 w-5" style={{ background: c }} />
                ))}
              </div>
              <span className="tabular">{fmt(max)} kW</span>
            </div>
            <span className="tabular">
              {hover ? `${hover.wd} ${String(hover.h).padStart(2, "0")}:00 · ${fmt(hover.v)} kW` : "Hover a cell for details"}
            </span>
          </div>
        </Card>

        <Card title="Energy intensity" subtitle="kWh per occupied room-night: the fair way to compare busy and quiet days">
          <ChartBox mobileHeight="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={intensity} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--grid)" />
              <XAxis dataKey="label" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={18} />
              <YAxis tickLine={false} axisLine={false} width={40} domain={["dataMin - 3", "dataMax + 3"]} tickFormatter={(v) => fmt(v)} />
              <Tooltip cursor={{ stroke: "var(--text-3)", strokeDasharray: "3 3" }} content={<ChartTooltip unit=" kWh" names={{ value: "Per room-night" }} />} />
              <Line dataKey="value" stroke="var(--s1)" strokeWidth={2} dot={false} activeDot={{ r: 5, stroke: "var(--surface)", strokeWidth: 2 }} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
          </ChartBox>
          <p className="text-xs text-ink-2">
            Average <span className="font-medium text-ink tabular">{fmt(avgIntensity, 1)} kWh</span> per occupied room-night over the period.
          </p>
        </Card>
      </div>
    </Page>
  );
}
