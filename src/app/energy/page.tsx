"use client";

import { Award, Banknote, Factory, Info, Leaf, SunMedium, Zap } from "lucide-react";
import { Card, Kpi, Page, PageHeader } from "@/components/ui";
import { Donut } from "@/components/donut";
import { useApp } from "@/components/providers";
import { fmt, money } from "@/lib/data";
import { ENERGY, GUEST_NIGHTS, MEASURED_SHARE, PERIOD, summarize } from "@/lib/v3";

const CARBON_TAX = [
  { years: "2024–2025", price: "S$25 / t" },
  { years: "2026–2027", price: "S$45 / t" },
  { years: "By 2030", price: "S$50–80 / t" },
];

export default function EnergyPage() {
  const { settings } = useApp();
  const s = summarize(settings);
  const mwh = (kwh: number) => `${fmt(kwh / 1000, 1)} MWh`;

  return (
    <Page>
      <PageHeader
        title="Energy & carbon"
        subtitle={`${PERIOD.short} (${PERIOD.label}) · what uses electricity, where it comes from, and what the carbon is worth`}
      />

      <div className="grid shrink-0 grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Total energy" value={fmt(ENERGY.load / 1000, 1)} unit="MWh" icon={Zap} tone="var(--s1)" note={`${fmt(s.perGuest.kwh, 1)} kWh per guest night`} />
        <Kpi label="Electricity cost" value={money(s.cost.electricity)} icon={Banknote} tone="var(--s2)" note={`Grid only, at S$${settings.tariff.toFixed(2)}/kWh`} />
        <Kpi label="Solar generated" value={fmt(ENERGY.solar / 1000, 1)} unit="MWh" icon={SunMedium} tone="var(--s4)" note={`${ENERGY.solarShare}% of electricity · saved ${money(ENERGY.solar * settings.tariff)}`} />
        <Kpi label="Carbon footprint" value={fmt(s.co2Total, 1)} unit="t CO₂e" icon={Factory} tone="var(--s5)" note={`${fmt(s.perGuest.co2Kg, 1)} kg per guest night`} />
      </div>

      <div className="grid gap-4 md:grid-cols-2 fit:min-h-0 fit:flex-1 xl:grid-cols-3 fit:grid-rows-1">
        <Card title="What uses the electricity" subtitle={`About ${MEASURED_SHARE}% is measured by sub-meters; the rest is estimated`}>
          <Donut
            format={mwh}
            center={fmt(ENERGY.load / 1000)}
            centerLabel="MWh total"
            data={ENERGY.byUse.map((u) => ({ label: u.label, value: u.kwh, color: u.color, note: money(u.kwh * settings.tariff) }))}
          />
        </Card>

        <Card title="Where the electricity comes from" subtitle="Grid vs rooftop solar">
          <Donut
            format={mwh}
            center={`${ENERGY.solarShare}%`}
            centerLabel="solar"
            data={[
              { label: "Grid (SP Group)", value: ENERGY.grid, color: "var(--s1)", note: `${fmt((ENERGY.grid * settings.emissionFactor) / 1000, 1)} t CO₂e` },
              { label: "Rooftop solar (120 kWp)", value: ENERGY.solar, color: "var(--s4)", note: `${fmt(s.avoided.solar, 1)} t CO₂e avoided` },
            ]}
          />
          <div className="mt-3 flex items-start gap-2 rounded-xl bg-surface-2 p-3 text-sm">
            <Award className="mt-0.5 size-4 shrink-0 text-brand" />
            <span>
              Solar earned <span className="font-semibold">{s.recs} Renewable Energy Certificates</span> this month (1 REC = 1 MWh). Keep them to lower reported emissions, or sell them.
            </span>
          </div>
        </Card>

        <Card title="Carbon and carbon credits" subtitle="What the hotel's carbon is worth">
          <dl className="grid gap-2 text-sm fit:flex-1 fit:auto-rows-fr">
            {[
              { k: "Carbon footprint", v: `${fmt(s.co2Total, 1)} t CO₂e`, icon: Factory },
              { k: `Carbon value at S$${settings.carbonPrice}/t`, v: money(s.carbonValue), icon: Banknote },
              { k: "Avoided by solar, recycling and leak repairs", v: `${fmt(s.avoidedTotal, 1)} t · ${money(s.avoidedValue)}`, icon: Leaf },
              { k: `Per guest night (${fmt(GUEST_NIGHTS)} guest nights)`, v: `${fmt(s.perGuest.co2Kg, 1)} kg CO₂e`, icon: Zap },
            ].map((r) => {
              const Icon = r.icon;
              return (
                <div key={r.k} className="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-2">
                  <dt className="flex items-center gap-2 text-ink-2">
                    <Icon className="size-4 shrink-0" /> {r.k}
                  </dt>
                  <dd className="text-right font-semibold tabular">{r.v}</dd>
                </div>
              );
            })}
          </dl>
          <div className="mt-3 text-xs">
            <div className="mb-1 font-medium text-ink-2">Singapore carbon tax</div>
            <div className="grid grid-cols-3 gap-1.5">
              {CARBON_TAX.map((c) => (
                <div key={c.years} className={`rounded-lg px-2 py-1.5 text-center ${c.price.startsWith(`S$${settings.carbonPrice} `) ? "bg-brand-soft text-brand" : "bg-surface-2"}`}>
                  <div className="font-semibold">{c.price}</div>
                  <div className="text-ink-2">{c.years}</div>
                </div>
              ))}
            </div>
          </div>
          <p className="mt-3 flex items-start gap-1.5 text-xs text-ink-2">
            <Info className="mt-0.5 size-3.5 shrink-0" />
            The tax applies to sites emitting 25,000 t a year or more. This hotel emits far less, so it pays no carbon tax and cannot use carbon credits against it. The carbon value is a shadow price showing what reductions are worth.
          </p>
        </Card>
      </div>
    </Page>
  );
}
