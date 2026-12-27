"use client";

import { useMemo, useRef, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  CalendarClock,
  CalendarRange,
  Download,
  Droplets,
  FileText,
  Leaf,
  Mail,
  Printer,
  Sparkles,
  Zap,
} from "lucide-react";
import { Button, Card, ChartBox, ChartTooltip, Kpi, Legend, Page, PageHeader, Segmented, ViewToggle } from "@/components/ui";
import { ShareBars, StackedDaily } from "@/components/charts";
import { CATEGORIES, HISTORY_START, TODAY_ISO, fmt, history, money, monthly, type DayPoint } from "@/lib/data";
import { useApp } from "@/components/providers";

/* ------------------------------------------------------------------ */
/* Date helpers (ISO yyyy-mm-dd strings, UTC maths)                     */
/* ------------------------------------------------------------------ */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const toTime = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const toIso = (t: number) => new Date(t).toISOString().slice(0, 10);
const addDays = (iso: string, n: number) => toIso(toTime(iso) + n * 86400000);
const daysBetween = (a: string, b: string) => Math.round((toTime(b) - toTime(a)) / 86400000) + 1;
const nice = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};

type PresetId = "7d" | "30d" | "month" | "lastMonth" | "quarter" | "ytd" | "custom";
const PRESETS: { id: Exclude<PresetId, "custom">; label: string; range: () => [string, string] }[] = [
  { id: "7d", label: "Last 7 days", range: () => [addDays(TODAY_ISO, -6), TODAY_ISO] },
  { id: "30d", label: "Last 30 days", range: () => [addDays(TODAY_ISO, -29), TODAY_ISO] },
  { id: "month", label: "This month", range: () => [`${TODAY_ISO.slice(0, 7)}-01`, TODAY_ISO] },
  { id: "lastMonth", label: "Last month", range: () => ["2026-11-01", "2026-11-30"] },
  { id: "quarter", label: "Last 3 months", range: () => [addDays(TODAY_ISO, -89), TODAY_ISO] },
  { id: "ytd", label: "Year to date", range: () => [HISTORY_START, TODAY_ISO] },
];

type ReportType = "energy" | "carbon" | "water";
const TYPES: { id: ReportType; label: string; desc: string; icon: typeof Zap }[] = [
  { id: "energy", label: "Energy & cost", desc: "kWh, cost, peak demand, by category", icon: Zap },
  { id: "carbon", label: "Carbon & ESG", desc: "CO₂ emissions and intensity", icon: Leaf },
  { id: "water", label: "Water", desc: "m³ used, cost, litres per room", icon: Droplets },
];

/* ------------------------------------------------------------------ */
/* Aggregation                                                         */
/* ------------------------------------------------------------------ */

type Bucket = Record<string, number | string> & { label: string; total: number; waterM3: number };

function summarise(days: DayPoint[]) {
  const sum = (k: keyof DayPoint) => days.reduce((a, d) => a + (d[k] as number), 0);
  return {
    total: sum("total"),
    roomNights: sum("roomNights"),
    water: sum("waterM3"),
    peak: days.length ? Math.max(...days.map((d) => d.peakKw)) : 0,
    byCat: Object.fromEntries(CATEGORIES.map((c) => [c.key, sum(c.key)])) as Record<string, number>,
  };
}

/** Daily for short ranges, weekly up to ~4 months, otherwise monthly. */
function bucketise(days: DayPoint[]): { grain: "Daily" | "Weekly" | "Monthly"; rows: Bucket[] } {
  const grain = days.length <= 45 ? "Daily" : days.length <= 130 ? "Weekly" : "Monthly";
  if (grain === "Daily")
    return { grain, rows: days.map((d) => ({ ...d, label: d.label }) as unknown as Bucket) };
  const groups = new Map<string, DayPoint[]>();
  days.forEach((d, i) => {
    const key = grain === "Weekly" ? `w${Math.floor(i / 7)}` : d.date.slice(0, 7);
    groups.set(key, [...(groups.get(key) ?? []), d]);
  });
  const rows = [...groups.values()].map((g) => {
    const s = summarise(g);
    const label = grain === "Weekly" ? `${g[0].label}` : MONTHS[Number(g[0].date.slice(5, 7)) - 1];
    return { label, total: s.total, waterM3: s.water, ...s.byCat } as Bucket;
  });
  return { grain, rows };
}

function downloadCsv(filename: string, rows: (string | number)[][]) {
  const csv = rows.map((r) => r.map((c) => (typeof c === "string" && c.includes(",") ? `"${c}"` : c)).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/* ------------------------------------------------------------------ */
/* Static lists                                                        */
/* ------------------------------------------------------------------ */

const schedules = [
  { name: "Daily energy summary", schedule: "Every day 07:00", to: "Engineering, Duty manager" },
  { name: "Weekly operations report", schedule: "Mondays 08:00", to: "Department heads" },
  { name: "Monthly management report (AI)", schedule: "1st of month 07:00", to: "GM, Owner, Finance" },
  { name: "Carbon & ESG report", schedule: "Quarterly", to: "Sustainability, Owner" },
];

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function ReportsPage() {
  const { settings } = useApp();
  const [type, setType] = useState<ReportType>("energy");
  const [preset, setPreset] = useState<PresetId>("30d");
  const [from, setFrom] = useState(PRESETS[1].range()[0]);
  const [to, setTo] = useState(PRESETS[1].range()[1]);
  const [view, setView] = useState<"chart" | "table">("chart");
  const [tab, setTab] = useState<"custom" | "scheduled">("custom");
  const fromRef = useRef<HTMLInputElement>(null);

  const pickPreset = (id: Exclude<PresetId, "custom">) => {
    const [f, t] = PRESETS.find((p) => p.id === id)!.range();
    setPreset(id);
    setFrom(f < HISTORY_START ? HISTORY_START : f);
    setTo(t);
  };

  const error =
    !from || !to
      ? "Please choose both a start and an end date."
      : from > to
        ? "The start date must be on or before the end date."
        : from < HISTORY_START || to > TODAY_ISO
          ? `Data is available from ${nice(HISTORY_START)} to ${nice(TODAY_ISO)}.`
          : null;

  const report = useMemo(() => {
    if (error) return null;
    const days = history.filter((d) => d.date >= from && d.date <= to);
    const len = daysBetween(from, to);
    const prevFrom = addDays(from, -len);
    const prevDays = prevFrom >= HISTORY_START ? history.filter((d) => d.date >= prevFrom && d.date < from) : [];
    return {
      days,
      len,
      cur: summarise(days),
      prev: prevDays.length === len ? summarise(prevDays) : null,
      buckets: bucketise(days),
      includesToday: to === TODAY_ISO,
    };
  }, [from, to, error]);

  const delta = (a: number, b?: number) => (b ? ((a - b) / b) * 100 : undefined);
  const typeInfo = TYPES.find((t) => t.id === type)!;
  const rangeLabel = from === to ? nice(from) : `${nice(from)} – ${nice(to)}`;

  const exportCsv = () => {
    if (!report) return;
    const header = ["Date", "Occupancy %", "Room nights", ...CATEGORIES.map((c) => `${c.label} kWh`), "Total kWh", "Peak kW", "Cost S$", "CO2 kg", "Water m3"];
    downloadCsv(`energy-report_${from}_to_${to}.csv`, [
      header,
      ...report.days.map((d) => [
        d.date, d.occupancy, d.roomNights,
        ...CATEGORIES.map((c) => d[c.key]),
        d.total, d.peakKw,
        +(d.total * settings.tariff).toFixed(2),
        Math.round(d.total * settings.emissionFactor),
        d.waterM3,
      ]),
    ]);
  };

  const nov = monthly[10];
  const oct = monthly[9];
  const novSaving = nov.baseline - nov.actual;

  return (
    <Page>
      <div className="print:hidden">
        <PageHeader
          title="Reports"
          subtitle="Pick a report and a date range. The preview updates instantly, and you can download or print it."
          actions={
            <Segmented
              ariaLabel="Reports section"
              value={tab}
              onChange={setTab}
              options={[
                { value: "custom", label: "Custom report" },
                { value: "scheduled", label: "Scheduled & AI summary" },
              ]}
            />
          }
        />
      </div>

      {tab === "custom" && (
      <div className="grid gap-4 fit:min-h-0 fit:flex-1 xl:grid-cols-[minmax(300px,360px)_minmax(0,1fr)] fit:grid-rows-1">
      {/* ---------------- Builder ---------------- */}
      <Card className="print:hidden fit:min-h-0" bodyClassName="gap-5 fit:overflow-y-auto">
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">1. What do you want to report on?</legend>
          <div className="grid gap-2 sm:grid-cols-3 xl:grid-cols-1">
            {TYPES.map((t) => {
              const active = type === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setType(t.id)}
                  aria-pressed={active}
                  className={`flex items-start gap-3 rounded-xl border p-3 text-left transition ${
                    active ? "border-brand bg-brand-soft ring-1 ring-brand" : "border-line hover:bg-surface-2"
                  }`}
                >
                  <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${active ? "bg-brand text-white" : "bg-surface-2 text-ink-2"}`}>
                    <t.icon className="size-4" />
                  </span>
                  <span>
                    <span className="block text-sm font-medium">{t.label}</span>
                    <span className="block text-xs text-ink-2">{t.desc}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-sm font-semibold">2. Choose a date range</legend>
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                onClick={() => pickPreset(p.id)}
                aria-pressed={preset === p.id}
                className={`rounded-full border px-3.5 py-1.5 text-sm ${
                  preset === p.id ? "border-brand bg-brand text-white" : "border-line text-ink-2 hover:bg-surface-2 hover:text-ink"
                }`}
              >
                {p.label}
              </button>
            ))}
            <button
              onClick={() => {
                setPreset("custom");
                fromRef.current?.focus();
                try {
                  fromRef.current?.showPicker?.();
                } catch {
                  /* picker not supported here: focus is enough */
                }
              }}
              aria-pressed={preset === "custom"}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm ${
                preset === "custom" ? "border-brand bg-brand text-white" : "border-line text-ink-2 hover:bg-surface-2 hover:text-ink"
              }`}
            >
              <CalendarRange className="size-4" /> Custom dates
            </button>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3 sm:max-w-md fit:max-w-none">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium text-ink-2">From</span>
              <input
                ref={fromRef}
                type="date"
                value={from}
                min={HISTORY_START}
                max={TODAY_ISO}
                onChange={(e) => {
                  setFrom(e.target.value);
                  setPreset("custom");
                }}
                className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-base outline-none focus:border-brand md:text-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium text-ink-2">To</span>
              <input
                type="date"
                value={to}
                min={from || HISTORY_START}
                max={TODAY_ISO}
                onChange={(e) => {
                  setTo(e.target.value);
                  setPreset("custom");
                }}
                className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-base outline-none focus:border-brand md:text-sm"
              />
            </label>
          </div>
          <p className={`mt-2 text-sm ${error ? "font-medium text-critical" : "text-ink-2"}`} role={error ? "alert" : undefined}>
            {error ??
              `${report?.len} day${report?.len === 1 ? "" : "s"} selected${report?.includesToday ? " · today is included up to now" : ""}.`}
          </p>
        </fieldset>
      </Card>

      {/* ---------------- Preview ---------------- */}
      {report && (
        <section className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-surface print:border-0 fit:min-h-0">
          <header className="flex shrink-0 flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between md:px-5">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-brand">
                <typeInfo.icon className="size-4" /> {typeInfo.label} report
              </div>
              <h2 className="mt-1 text-lg font-semibold">{rangeLabel}</h2>
              <p className="text-xs text-ink-2">
                Grand Harbour Hotel · {report.len} days{report.prev ? " · compared with the previous period of the same length" : ""}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 print:hidden">
              <ViewToggle value={view} onChange={setView} />
              <Button onClick={exportCsv}>
                <Download className="size-4" /> Excel (CSV)
              </Button>
              <Button variant="primary" onClick={() => window.print()}>
                <Printer className="size-4" /> Print / PDF
              </Button>
            </div>
          </header>

          <div className="flex min-h-0 flex-1 flex-col gap-4 p-4 md:p-5 fit:overflow-y-auto">
            {/* KPIs */}
            <div className="grid shrink-0 grid-cols-2 gap-3 lg:grid-cols-4">
              {type === "energy" && (
                <>
                  <Kpi label="Total energy" value={fmt(report.cur.total / 1000, 1)} unit="MWh" delta={delta(report.cur.total, report.prev?.total)} deltaLabel="vs previous" />
                  <Kpi label="Total cost" value={money(report.cur.total * settings.tariff)} delta={delta(report.cur.total, report.prev?.total)} deltaLabel="vs previous" />
                  <Kpi label="Per occupied room" value={fmt(report.cur.total / report.cur.roomNights, 1)} unit="kWh" delta={report.prev ? delta(report.cur.total / report.cur.roomNights, report.prev.total / report.prev.roomNights) : undefined} deltaLabel="vs previous" />
                  <Kpi label="Highest demand" value={fmt(report.cur.peak)} unit="kW" delta={delta(report.cur.peak, report.prev?.peak)} deltaLabel="vs previous" />
                </>
              )}
              {type === "carbon" && (
                <>
                  <Kpi label="CO₂ emitted" value={fmt((report.cur.total * settings.emissionFactor) / 1000, 1)} unit="t" delta={delta(report.cur.total, report.prev?.total)} deltaLabel="vs previous" />
                  <Kpi label="Per occupied room" value={fmt((report.cur.total * settings.emissionFactor) / report.cur.roomNights, 1)} unit="kg" delta={report.prev ? delta(report.cur.total / report.cur.roomNights, report.prev.total / report.prev.roomNights) : undefined} deltaLabel="vs previous" />
                  <Kpi label="Average per day" value={fmt((report.cur.total * settings.emissionFactor) / 1000 / report.len, 2)} unit="t" />
                  <Kpi label="Equal to trees needed" value={fmt((report.cur.total * settings.emissionFactor) / 22)} unit="trees/yr" />
                </>
              )}
              {type === "water" && (
                <>
                  <Kpi label="Water used" value={fmt(report.cur.water)} unit="m³" delta={delta(report.cur.water, report.prev?.water)} deltaLabel="vs previous" />
                  <Kpi label="Water cost" value={money(report.cur.water * settings.waterTariff)} delta={delta(report.cur.water, report.prev?.water)} deltaLabel="vs previous" />
                  <Kpi label="Per occupied room" value={fmt((report.cur.water * 1000) / report.cur.roomNights)} unit="L" delta={report.prev ? delta(report.cur.water / report.cur.roomNights, report.prev.water / report.prev.roomNights) : undefined} deltaLabel="vs previous" />
                  <Kpi label="Average per day" value={fmt(report.cur.water / report.len, 1)} unit="m³" />
                </>
              )}
            </div>

            {/* Chart + breakdown */}
            <div className={`${view === "chart" ? "grid" : "hidden"} gap-5 print:grid fit:min-h-0 fit:flex-1 xl:grid-cols-3 fit:grid-rows-1`}>
              <div className="flex min-h-0 flex-col xl:col-span-2">
                <h3 className="text-base font-semibold">{report.buckets.grain} {type === "water" ? "water use (m³)" : type === "carbon" ? "emissions (kg CO₂)" : "energy by category (kWh)"}</h3>
                {type === "energy" ? (
                  <>
                    <div className="mt-2">
                      <Legend items={CATEGORIES.map((c) => ({ label: c.label, color: c.color }))} />
                    </div>
                    <ChartBox className="mt-2" mobileHeight="h-72">
                      <StackedDaily data={report.buckets.rows} height="100%" />
                    </ChartBox>
                  </>
                ) : (
                  <ChartBox className="mt-3" mobileHeight="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={report.buckets.rows.map((r) => ({
                          label: r.label,
                          value: type === "water" ? +r.waterM3.toFixed(1) : Math.round(r.total * settings.emissionFactor),
                        }))}
                        margin={{ top: 8, right: 4, left: -4, bottom: 0 }}
                        barCategoryGap="22%"
                      >
                        <CartesianGrid vertical={false} stroke="var(--grid)" />
                        <XAxis dataKey="label" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={18} />
                        <YAxis tickLine={false} axisLine={false} width={56} tickFormatter={(v) => fmt(v)} />
                        <Tooltip
                          cursor={{ fill: "var(--surface-2)" }}
                          content={<ChartTooltip unit={type === "water" ? " m³" : " kg"} names={{ value: type === "water" ? "Water" : "CO₂" }} />}
                        />
                        <Bar dataKey="value" fill={type === "water" ? "var(--s3)" : "var(--s1)"} radius={[4, 4, 0, 0]} isAnimationActive={false} />
                      </BarChart>
                    </ResponsiveContainer>
                  </ChartBox>
                )}
              </div>
              <div className="min-h-0 fit:overflow-y-auto">
                <h3 className="mb-3 text-base font-semibold">{type === "water" ? "Highlights" : "Breakdown by category"}</h3>
                {type === "water" ? (
                  <ul className="flex flex-col gap-2 text-sm">
                    {(() => {
                      const max = report.days.reduce((a, d) => (d.waterM3 > a.waterM3 ? d : a), report.days[0]);
                      const min = report.days.reduce((a, d) => (d.waterM3 < a.waterM3 ? d : a), report.days[0]);
                      return [
                        ["Highest day", `${max.weekday} ${max.label}`, `${fmt(max.waterM3, 1)} m³`],
                        ["Lowest day", `${min.weekday} ${min.label}`, `${fmt(min.waterM3, 1)} m³`],
                        ["Avg occupancy", "", `${fmt(report.days.reduce((a, d) => a + d.occupancy, 0) / report.days.length, 1)}%`],
                      ].map(([k, sub, v]) => (
                        <li key={k} className="flex items-center justify-between rounded-xl bg-surface-2 p-3">
                          <span>
                            <span className="block text-ink-2">{k}</span>
                            {sub && <span className="text-xs text-ink-3">{sub}</span>}
                          </span>
                          <span className="font-semibold tabular">{v}</span>
                        </li>
                      ));
                    })()}
                  </ul>
                ) : (
                  <ShareBars
                    unit={type === "carbon" ? "kg" : "kWh"}
                    items={CATEGORIES.map((c) => ({
                      label: c.label,
                      value: Math.round(report.cur.byCat[c.key] * (type === "carbon" ? settings.emissionFactor : 1)),
                      color: c.color,
                    })).sort((a, b) => b.value - a.value)}
                  />
                )}
              </div>
            </div>

            {/* Details table */}
            <div className={`${view === "table" ? "flex" : "hidden"} min-h-0 flex-col print:block fit:flex-1`}>
              <div className="contents">
                <div className="max-h-96 min-h-0 overflow-auto rounded-xl border border-line print:max-h-none fit:max-h-none fit:flex-1">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-surface-2 text-xs text-ink-2">
                      <tr>
                        <th className="px-3 py-2 text-left font-medium">Date</th>
                        <th className="px-3 py-2 text-right font-medium">Occupancy</th>
                        {type === "water" ? (
                          <>
                            <th className="px-3 py-2 text-right font-medium">Water m³</th>
                            <th className="px-3 py-2 text-right font-medium">Cost</th>
                          </>
                        ) : (
                          <>
                            <th className="px-3 py-2 text-right font-medium">Energy kWh</th>
                            <th className="px-3 py-2 text-right font-medium">{type === "carbon" ? "CO₂ kg" : "Cost"}</th>
                            <th className="hidden px-3 py-2 text-right font-medium sm:table-cell">Peak kW</th>
                          </>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {report.days.map((d) => (
                        <tr key={d.date} className="border-t border-line tabular">
                          <td className="px-3 py-2">
                            {d.weekday} {d.label}
                          </td>
                          <td className="px-3 py-2 text-right">{fmt(d.occupancy, 0)}%</td>
                          {type === "water" ? (
                            <>
                              <td className="px-3 py-2 text-right">{fmt(d.waterM3, 1)}</td>
                              <td className="px-3 py-2 text-right">{money(d.waterM3 * settings.waterTariff)}</td>
                            </>
                          ) : (
                            <>
                              <td className="px-3 py-2 text-right">{fmt(d.total)}</td>
                              <td className="px-3 py-2 text-right">
                                {type === "carbon" ? fmt(d.total * settings.emissionFactor) : money(d.total * settings.tariff)}
                              </td>
                              <td className="hidden px-3 py-2 text-right sm:table-cell">{fmt(d.peakKw)}</td>
                            </>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}
      </div>
      )}

      {/* ---------------- Scheduled + AI ---------------- */}
      {tab === "scheduled" && (
      <div className="grid gap-4 fit:min-h-0 fit:flex-1 xl:grid-cols-2 fit:grid-rows-1">
        <Card title="Scheduled reports" subtitle="Sent automatically by email" className="print:hidden">
          <ul className="flex flex-col divide-y divide-line">
            {schedules.map((t) => (
              <li key={t.name} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand">
                  {t.name.includes("AI") ? <Sparkles className="size-4" /> : <FileText className="size-4" />}
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-medium">{t.name}</div>
                  <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-ink-3">
                    <span className="inline-flex items-center gap-1"><CalendarClock className="size-3.5" /> {t.schedule}</span>
                    <span className="inline-flex items-center gap-1"><Mail className="size-3.5" /> {t.to}</span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </Card>

        <Card
          title={
            <span className="flex items-center gap-1.5">
              <Sparkles className="size-4 text-brand" /> AI management summary
            </span>
          }
          subtitle="Written by AI from meter, PMS and alert data. Review before sending."
          action={
            <Button onClick={() => window.print()}>
              <Printer className="size-4" /> Print
            </Button>
          }
        >
          <h3 className="mb-2 text-base font-semibold text-ink">November 2026</h3>
            <article className="space-y-3 text-sm leading-relaxed text-ink-2">
              <p>
                The hotel used <strong className="text-ink">{fmt(nov.actual)} kWh</strong> in November,{" "}
                {fmt(((nov.actual - oct.actual) / oct.actual) * 100, 1)}% vs October, and{" "}
                <strong className="text-ink">{fmt((novSaving / nov.baseline) * 100, 1)}% below</strong> the expected baseline. That is{" "}
                {money(novSaving * settings.tariff)} saved this month.
              </p>
              <ul className="list-disc space-y-1 pl-5">
                <li>Housekeeping acted on 312 vacant-room A/C alerts, the largest single saving.</li>
                <li>Night setpoint change in the lobby cut overnight cooling by about 9%.</li>
                <li>Level 7 remains the least efficient floor.</li>
              </ul>
              <p>
                <strong className="text-ink">Next steps:</strong> approve automatic A/C setback in vacant rooms (est. S$3,150/month) and service Chiller 2.
              </p>
            </article>
        </Card>
      </div>
      )}
    </Page>
  );
}
