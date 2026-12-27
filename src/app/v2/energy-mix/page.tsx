"use client";

import { useState } from "react";
import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  AlertTriangle,
  BatteryCharging,
  CheckCircle2,
  Clock,
  Factory,
  Info,
  Leaf,
  PlugZap,
  Power,
  SunMedium,
  UtilityPole,
  XCircle,
} from "lucide-react";
import { Card, ChartBox, ChartTooltip, DataTable, Kpi, Legend, Page, PageHeader, Segmented, ViewToggle } from "@/components/ui";
import { NOW, fmt, money } from "@/lib/data";
import { ENERGY_ASSETS, INTEGRATIONS, MIX_TODAY, energyMix } from "@/lib/v2";
import { useApp } from "@/components/providers";

const axis = { tickLine: false, axisLine: false } as const;
type Scope = "grid" | "full";

const STATUS_ICON = {
  Supported: { icon: CheckCircle2, color: "var(--good)" },
  Planned: { icon: Clock, color: "var(--text-3)" },
  "Needs vendor API key": { icon: AlertTriangle, color: "var(--warning)" },
} as const;

export default function EnergyMixPage() {
  const { settings } = useApp();
  const [scope, setScope] = useState<Scope>("full");
  const [view, setView] = useState<"chart" | "table">("chart");

  const data = energyMix.map((h) => ({
    label: h.label,
    grid: scope === "full" ? h.grid : h.load,
    solar: scope === "full" ? h.solar : 0,
    battOut: scope === "full" ? Math.max(0, h.battery) : 0,
    battIn: scope === "full" ? Math.min(0, h.battery) : 0,
    load: h.load,
  }));

  // What a grid-only view gets wrong today (up to now)
  const misCo2 = MIX_TODAY.solar * settings.emissionFactor;
  const solarValue = MIX_TODAY.solar * settings.tariff;

  return (
    <Page>
      <PageHeader
        title="Energy mix"
        subtitle={`Where the hotel's power comes from: the grid, ${ENERGY_ASSETS.solarKwp} kWp rooftop solar, a ${ENERGY_ASSETS.batteryKwh} kWh battery and a ${ENERGY_ASSETS.gensetKva} kVA standby generator. Net grid use drives cost and carbon.`}
        actions={
          <div className="flex items-center gap-2">
            <span className="whitespace-nowrap text-xs text-ink-2">Phase 1 scope</span>
            <Segmented
              ariaLabel="Phase 1 scope"
              value={scope}
              onChange={setScope}
              options={[
                { value: "grid", label: "Grid only" },
                { value: "full", label: "Full energy mix" },
              ]}
            />
          </div>
        }
      />

      <div className="grid shrink-0 grid-cols-2 gap-3 md:grid-cols-5">
        <Kpi label="Solar today" value={scope === "full" ? fmt(MIX_TODAY.solar) : "—"} unit={scope === "full" ? "kWh" : undefined} icon={SunMedium} tone="var(--s2)" note={scope === "full" ? `worth ${money(solarValue)} at grid tariff` : "Not tracked in grid-only scope"} />
        <Kpi label="Renewable share" value={scope === "full" ? `${fmt(MIX_TODAY.renewableShare, 1)}%` : "0%"} icon={Leaf} tone="var(--s3)" note="of today's load so far" />
        <Kpi label="Net grid use today" value={fmt(scope === "full" ? MIX_TODAY.grid : MIX_TODAY.load)} unit="kWh" icon={UtilityPole} tone="var(--s1)" note={`of ${fmt(MIX_TODAY.load)} kWh building load`} />
        <Kpi label="CO₂ avoided by solar" value={scope === "full" ? fmt(MIX_TODAY.co2AvoidedKg) : "—"} unit={scope === "full" ? "kg" : undefined} icon={Factory} tone="var(--s5)" note={`Net grid CO₂ ${fmt((scope === "full" ? MIX_TODAY.grid : MIX_TODAY.load) * settings.emissionFactor)} kg`} />
        <Kpi label="Battery charge" value={scope === "full" ? `${MIX_TODAY.soc}%` : "—"} icon={BatteryCharging} tone="var(--s4)" note={scope === "full" ? "Discharges 18:00–22:00 peak" : "Not tracked"} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2 fit:min-h-0 fit:flex-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.95fr)] fit:grid-rows-[minmax(0,1.25fr)_minmax(0,1fr)]">
        {/* 1. Supply vs load */}
        <Card
          className="lg:col-span-2"
          title="Where today's power comes from"
          subtitle={scope === "full" ? "kW by source. Below zero = battery charging. After Now = forecast." : "kW. Grid only: the main incomer is all you see"}
          action={<ViewToggle value={view} onChange={setView} />}
        >
          {view === "chart" ? (
            <>
              <div className="mb-2 shrink-0">
                <Legend
                  items={[
                    { label: "Grid", color: "var(--s1)" },
                    ...(scope === "full"
                      ? [
                          { label: "Solar", color: "var(--s2)" },
                          { label: "Battery (+ out / − charging)", color: "var(--s3)" },
                        ]
                      : []),
                    { label: "Building load", color: "var(--text)", line: true, dashed: true },
                  ]}
                />
              </div>
              <ChartBox>
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={data} margin={{ top: 16, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="var(--grid)" strokeDasharray="3 5" />
                    <XAxis dataKey="label" {...axis} interval={2} />
                    <YAxis {...axis} width={48} />
                    <Tooltip
                      cursor={{ stroke: "var(--text-3)", strokeDasharray: "3 3" }}
                      content={
                        <ChartTooltip
                          unit=" kW"
                          names={{ grid: "Grid", solar: "Solar", battOut: "Battery out", battIn: "Battery charging", load: "Building load" }}
                        />
                      }
                    />
                    <ReferenceLine y={0} stroke="var(--text-3)" />
                    <ReferenceLine x={energyMix[NOW.hour].label} stroke="var(--text-3)" label={{ value: "Now", position: "top", fill: "var(--text-2)", fontSize: 11 }} />
                    <Area dataKey="grid" stackId="s" stroke="var(--s1)" strokeWidth={1.5} fill="var(--s1)" fillOpacity={0.55} isAnimationActive={false} />
                    {scope === "full" && (
                      <>
                        <Area dataKey="solar" stackId="s" stroke="var(--s2)" strokeWidth={1.5} fill="var(--s2)" fillOpacity={0.7} isAnimationActive={false} />
                        <Area dataKey="battOut" stackId="s" stroke="var(--s3)" strokeWidth={1.5} fill="var(--s3)" fillOpacity={0.7} isAnimationActive={false} />
                        <Area dataKey="battIn" baseValue={0} stroke="var(--s3)" strokeWidth={1.5} fill="var(--s3)" fillOpacity={0.35} isAnimationActive={false} />
                      </>
                    )}
                    <Line dataKey="load" stroke="var(--text)" strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </ChartBox>
            </>
          ) : (
            <DataTable
              columns={[
                { key: "label", label: "Hour" },
                { key: "load", label: "Load kW", align: "right" },
                { key: "solar", label: "Solar kW", align: "right" },
                { key: "battery", label: "Battery kW", align: "right" },
                { key: "grid", label: "Grid kW", align: "right" },
              ]}
              rows={energyMix.map((h) => ({ label: h.label, load: fmt(h.load), solar: fmt(h.solar), battery: fmt(h.battery), grid: fmt(h.grid) }))}
            />
          )}
        </Card>

        {/* 2. Phase 1 scope decision */}
        <Card title="Phase 1 scope: decide before build" subtitle="Grid only vs full energy mix">
          <div className="grid gap-2">
            {(
              [
                {
                  key: "grid",
                  title: "Grid only",
                  pros: ["Fastest: main incomer + sub-meters", "No inverter or BESS integration"],
                  cons: [
                    `Solar ${fmt(MIX_TODAY.solar)} kWh today is invisible`,
                    `Carbon over-reported by ${fmt(misCo2)} kg today`,
                    "Battery peak-shaving can't be verified",
                  ],
                },
                {
                  key: "full",
                  title: "Full energy mix (recommended)",
                  pros: ["True net usage and renewable share", "ESG-grade carbon (Scope 2)", "Battery and genset health"],
                  cons: ["+2–3 weeks: inverter & BESS Modbus mapping", "Utility meter API key from SP Group"],
                },
              ] as const
            ).map((o) => (
              <button
                key={o.key}
                onClick={() => setScope(o.key)}
                aria-pressed={scope === o.key}
                className={`rounded-xl border p-3 text-left transition-colors ${scope === o.key ? "border-brand bg-brand-soft" : "border-line hover:bg-surface-2"}`}
              >
                <div className="text-sm font-semibold">{o.title}</div>
                <ul className="mt-1 grid gap-0.5 text-xs">
                  {o.pros.map((p) => (
                    <li key={p} className="flex items-start gap-1.5">
                      <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-good" /> {p}
                    </li>
                  ))}
                  {o.cons.map((p) => (
                    <li key={p} className="flex items-start gap-1.5 text-ink-2">
                      <XCircle className="mt-0.5 size-3.5 shrink-0 text-critical" /> {p}
                    </li>
                  ))}
                </ul>
              </button>
            ))}
          </div>
        </Card>

        {/* 3. Integrations */}
        <Card className="lg:col-span-2" title="Integrations: inverter & API support" subtitle="How each energy system connects to the platform">
          <div className="overflow-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="sticky top-0 bg-surface text-xs text-ink-2">
                <tr>
                  <th className="border-b border-line py-2 pr-3 text-left font-medium">System</th>
                  <th className="border-b border-line py-2 pr-3 text-left font-medium">Brands</th>
                  <th className="border-b border-line py-2 pr-3 text-left font-medium">Connects via</th>
                  <th className="border-b border-line py-2 pr-3 text-left font-medium">Data</th>
                  <th className="border-b border-line py-2 text-left font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {INTEGRATIONS.map((r) => {
                  const s = STATUS_ICON[r.status];
                  const Icon = s.icon;
                  return (
                    <tr key={r.system} className="border-b border-line last:border-0 align-top">
                      <td className="py-2 pr-3 font-medium">{r.system}</td>
                      <td className="py-2 pr-3 text-ink-2">{r.vendors}</td>
                      <td className="py-2 pr-3 text-ink-2">{r.protocol}</td>
                      <td className="py-2 pr-3 text-ink-2">{r.data}</td>
                      <td className="py-2">
                        <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium">
                          <Icon className="size-3.5" style={{ color: s.color }} /> {r.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        {/* 4. On-site assets */}
        <Card title="On-site energy assets" subtitle="Status right now">
          <ul className="grid gap-2">
            {[
              { icon: SunMedium, color: "var(--s2)", name: `Rooftop solar · ${ENERGY_ASSETS.solarKwp} kWp`, state: `${fmt(energyMix[NOW.hour].solar)} kW now`, note: "2 inverters online, no faults" },
              { icon: BatteryCharging, color: "var(--s3)", name: `Battery · ${ENERGY_ASSETS.batteryKwh} kWh / ${ENERGY_ASSETS.batteryKw} kW`, state: `${MIX_TODAY.soc}% charged`, note: `Charged ${fmt(MIX_TODAY.battCharge)} kWh off-peak; keeps 20% for backup` },
              { icon: Power, color: "var(--s5)", name: `Standby generator · ${ENERGY_ASSETS.gensetKva} kVA`, state: "Standby", note: "Last monthly test 18 Dec, 32 min · fuel 86%" },
              { icon: PlugZap, color: "var(--s1)", name: "Grid (SP Group)", state: `${fmt(energyMix[NOW.hour].grid)} kW now`, note: `Tariff S$${settings.tariff.toFixed(2)}/kWh` },
            ].map((a) => {
              const Icon = a.icon;
              return (
                <li key={a.name} className="flex items-start gap-2.5 rounded-xl border border-line p-2.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg" style={{ background: `color-mix(in srgb, ${a.color} 16%, transparent)`, color: a.color }}>
                    <Icon className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-baseline justify-between gap-x-2">
                      <span className="text-sm font-medium">{a.name}</span>
                      <span className="text-sm font-semibold tabular">{a.state}</span>
                    </span>
                    <span className="block text-xs text-ink-3">{a.note}</span>
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-2 flex items-start gap-1.5 text-xs text-ink-2">
            <Info className="mt-0.5 size-3.5 shrink-0" /> Net usage = load − solar − battery out + battery charging (see Data dictionary).
          </p>
        </Card>
      </div>
    </Page>
  );
}
