"use client";

import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CheckCircle2, CircleDashed, CircleDot, EyeOff, Gauge, Receipt, Target, Wrench } from "lucide-react";
import { Card, ChartBox, ChartTooltip, DataTable, Kpi, Legend, Page, PageHeader, Segmented } from "@/components/ui";
import { fmt, money } from "@/lib/data";
import {
  ASSET_LOADS,
  COVERAGE_AFTER_PHASE1,
  COVERAGE_NOW,
  MAIN_INCOMER_KW,
  PHASE1_COST,
  meteredKw,
  type AssetLoad,
  type CoverageStatus,
} from "@/lib/v2";

const axis = { tickLine: false, axisLine: false } as const;
type When = "now" | "after";

const STATUS: Record<CoverageStatus, { label: string; icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>; color: string }> = {
  metered: { label: "Metered", icon: CheckCircle2, color: "var(--good)" },
  partial: { label: "Partly", icon: CircleDot, color: "var(--warning)" },
  unmetered: { label: "Blind spot", icon: EyeOff, color: "var(--critical)" },
};

const GROUPS = ["HVAC", "Guest rooms", "Lighting", "Kitchen & laundry", "Lifts & pumps", "Back-of-house"] as const;
const afterPhase1 = (list: AssetLoad[]) => list.map((x) => (x.phase === "Phase 1 (MVP)" ? { ...x, status: "metered" as const } : x));

export default function MeteringPage() {
  const [when, setWhen] = useState<When>("now");
  const list = when === "now" ? ASSET_LOADS : afterPhase1(ASSET_LOADS);

  const byGroup = GROUPS.map((g) => {
    const items = list.filter((x) => x.group === g);
    const total = items.reduce((a, x) => a + x.kw, 0);
    const m = meteredKw(items);
    return { label: g, metered: Math.round(m), blind: Math.round(total - m), pct: Math.round((m / total) * 100) };
  });
  const blindNow = MAIN_INCOMER_KW - meteredKw(ASSET_LOADS);
  const blindAfter = MAIN_INCOMER_KW - meteredKw(afterPhase1(ASSET_LOADS));
  const phase1 = ASSET_LOADS.filter((x) => x.phase === "Phase 1 (MVP)");
  const coverage = when === "now" ? COVERAGE_NOW : COVERAGE_AFTER_PHASE1;

  return (
    <Page>
      <PageHeader
        title="Metering coverage"
        subtitle="How much of the hotel's load is actually measured by a sub-meter, where the blind spots are, and the minimum Phase 1 meters needed to close them."
        actions={
          <Segmented
            ariaLabel="Coverage view"
            value={when}
            onChange={setWhen}
            options={[
              { value: "now", label: "Today" },
              { value: "after", label: "After Phase 1" },
            ]}
          />
        }
      />

      <div className="grid shrink-0 grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Load measured today" value={`${COVERAGE_NOW}%`} icon={Gauge} tone="var(--s1)" note={`${fmt(MAIN_INCOMER_KW - blindNow)} of ${fmt(MAIN_INCOMER_KW)} kW at main incomer`} />
        <Kpi label="Blind spots today" value={fmt(blindNow)} unit="kW" icon={EyeOff} tone="var(--s2)" note="Estimated as incomer − sub-meters" />
        <Kpi label="Measured after Phase 1" value={`${COVERAGE_AFTER_PHASE1}%`} icon={Target} tone="var(--s3)" note={`Blind spots fall to ${fmt(blindAfter)} kW (target < 10%)`} />
        <Kpi label="Phase 1 meter budget" value={money(PHASE1_COST)} icon={Receipt} tone="var(--s4)" note={`${phase1.length} work packages, installed in ~2 weeks`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2 fit:min-h-0 fit:flex-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.55fr)] fit:grid-rows-[minmax(0,1.1fr)_minmax(0,1fr)]">
        {/* 1. Coverage by load group */}
        <Card title={`Measured vs blind, by load group · ${coverage}% measured`} subtitle={when === "now" ? "Today" : "After Phase 1 meters are installed"}>
          <div className="mb-2 shrink-0">
            <Legend
              items={[
                { label: "Measured by sub-meter", color: "var(--s1)" },
                { label: "Blind spot (estimated)", color: "var(--text-3)" },
              ]}
            />
          </div>
          <ChartBox>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byGroup} layout="vertical" margin={{ top: 0, right: 12, left: 4, bottom: 0 }} barCategoryGap="28%">
                <defs>
                  <pattern id="blind-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                    <rect width="6" height="6" fill="var(--text-3)" fillOpacity={0.25} />
                    <line x1="0" y1="0" x2="0" y2="6" stroke="var(--text-3)" strokeWidth="2" />
                  </pattern>
                </defs>
                <CartesianGrid horizontal={false} stroke="var(--grid)" strokeDasharray="3 5" />
                <XAxis type="number" {...axis} unit=" kW" />
                <YAxis type="category" dataKey="label" {...axis} width={118} />
                <Tooltip cursor={{ fill: "var(--surface-2)" }} content={<ChartTooltip unit=" kW" total names={{ metered: "Measured", blind: "Blind spot" }} />} />
                <Bar dataKey="metered" stackId="a" fill="var(--s1)" stroke="var(--surface)" strokeWidth={1} isAnimationActive={false} />
                <Bar dataKey="blind" stackId="a" fill="url(#blind-hatch)" radius={[0, 4, 4, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </ChartBox>
        </Card>

        {/* 2. Asset register */}
        <Card
          className="lg:row-span-2"
          title="Every load, and whether it is measured"
          subtitle={`Main incomer ${fmt(MAIN_INCOMER_KW)} kW at today's peak, split by asset`}
        >
          <DataTable
            columns={[
              { key: "asset", label: "Asset" },
              { key: "kw", label: "kW", align: "right" },
              { key: "status", label: "Measured?" },
              { key: "meters", label: "Meters" },
              { key: "plan", label: "Plan" },
            ]}
            rows={list.map((x) => {
              const s = STATUS[x.status];
              const Icon = s.icon;
              return {
                asset: (
                  <span>
                    <span className="block font-medium">{x.asset}</span>
                    <span className="block text-xs text-ink-3">{x.group}</span>
                  </span>
                ),
                kw: fmt(x.kw),
                status: (
                  <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium">
                    <Icon className="size-3.5" style={{ color: s.color }} />
                    {s.label}
                    {x.status === "partial" && x.share !== undefined ? ` (${Math.round(x.share * 100)}%)` : ""}
                  </span>
                ),
                meters: <span className="text-xs text-ink-2">{x.meters}</span>,
                plan: x.action ? (
                  <span className="text-xs">
                    <span className="block font-medium">{x.phase}</span>
                    <span className="block text-ink-2">{x.action}{x.cost ? ` · ${money(x.cost)}` : ""}</span>
                  </span>
                ) : (
                  <span className="text-xs text-ink-3">—</span>
                ),
              };
            })}
          />
        </Card>

        {/* 3. Phase 1 minimum viable sub-metering */}
        <Card title="Phase 1: minimum viable sub-metering" subtitle="Smallest set of meters that gives a trustworthy load profile">
          <ol className="grid gap-1.5">
            {phase1.map((x, i) => (
              <li key={x.asset} className="flex items-start gap-2.5 rounded-lg border border-line px-3 py-2">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-semibold text-brand">{i + 1}</span>
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block font-medium leading-snug">{x.action}</span>
                  <span className="block text-xs text-ink-2">
                    {x.asset} · closes {fmt(x.status === "partial" ? x.kw * (1 - (x.share ?? 0.5)) : x.kw)} kW blind spot
                  </span>
                </span>
                <span className="shrink-0 text-sm font-semibold tabular">{money(x.cost ?? 0)}</span>
              </li>
            ))}
          </ol>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2 text-sm">
            <span className="flex items-center gap-1.5 text-ink-2">
              <Wrench className="size-4" /> Plus: repair offline L6 meter (no cost)
            </span>
            <span className="font-semibold">
              Total {money(PHASE1_COST)} · {COVERAGE_NOW}% → {COVERAGE_AFTER_PHASE1}%
            </span>
          </div>
          <p className="mt-2 flex items-start gap-1.5 text-xs text-ink-2">
            <CircleDashed className="mt-0.5 size-3.5 shrink-0" /> Phase 2 (façade lighting) is left estimated: under 2% of load.
          </p>
        </Card>
      </div>
    </Page>
  );
}
