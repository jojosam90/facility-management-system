"use client";

import { Banknote, Droplets, Factory, Gauge, Target, Users, Zap } from "lucide-react";
import { Card, Kpi, Page, PageHeader } from "@/components/ui";
import { EcoScore, More } from "@/components/eco-score";
import { Donut } from "@/components/donut";
import { Insights } from "@/components/insights";
import { useApp } from "@/components/providers";
import { fmt, money } from "@/lib/data";
import { ENERGY, GUEST_NIGHTS, PERIOD, WATER, summarize } from "@/lib/v3";

export default function OverviewPage() {
  const { settings } = useApp();
  const s = summarize(settings);
  const t = (kg: number) => `${fmt(kg, 1)} t`;

  // Management insights: short, computed takeaways for the month.
  const elecShare = Math.round((s.cost.electricity / s.costTotal) * 100);
  const topUse = [...ENERGY.byUse].sort((a, b) => b.kwh - a.kwh)[0];
  const weakest = [...s.ECO].sort((a, b) => a.score - b.score)[0];
  const leakMonth = WATER.openLossPerDay * 30 * settings.waterTariff;
  const onTrack = s.GREEN_PLAN.filter((g) => g.onTrack).length;
  const behind = [...s.GREEN_PLAN].sort((a, b) => a.progress - b.progress)[0];
  const insights = [
    {
      icon: Zap,
      tone: "var(--s1)",
      title: `Electricity is ${elecShare}% of cost`,
      text: `${topUse.label} uses most. A 5% cut saves ${money(s.cost.electricity * 0.05)}/month.`,
    },
    {
      icon: Gauge,
      tone: "var(--s2)",
      title: `Weakest: ${weakest.label} ${weakest.score}/10`,
      text: weakest.detail,
    },
    {
      icon: Droplets,
      tone: "var(--s3)",
      title: `Leaks cost ~${money(leakMonth)}/month`,
      text: `${fmt(WATER.openLossPerDay, 1)} m³/day lost. Fix ${WATER.worstLeak.location.split(" (")[0]} first.`,
    },
    {
      icon: Target,
      tone: "var(--s5)",
      title: `${onTrack} of ${s.GREEN_PLAN.length} Green Plan goals on track`,
      text: `Behind: ${behind.goal.toLowerCase()} (${behind.progress}%).`,
    },
  ];

  return (
    <Page className="fit:min-h-[44rem]">
      <PageHeader
        title="Sustainability overview"
        subtitle={`${PERIOD.short} (${PERIOD.label}) · aligned to the Singapore Green Plan 2030`}
      />

      <Insights items={insights} />

      <div className="grid shrink-0 grid-cols-2 gap-3 md:grid-cols-4 3xl:grid-cols-[minmax(0,2fr)_repeat(4,minmax(0,1fr))]">
        <div className="col-span-2 md:row-span-2 3xl:col-span-1 3xl:row-span-1">
          <EcoScore score={s.ecoScore} grade={s.ecoGrade} parts={s.ECO} wide />
        </div>
        <Kpi label="Total utility cost" value={money(s.costTotal)} icon={Banknote} tone="var(--s1)" note="Electricity, water and waste" />
        <Kpi label="Cost per guest night" value={money(s.perGuest.cost, 2)} icon={Users} tone="var(--s2)" note={`Total cost ÷ ${fmt(GUEST_NIGHTS)} guest nights`} />
        <Kpi label="Total energy" value={fmt(ENERGY.load / 1000, 1)} unit="MWh" icon={Zap} tone="var(--s4)" note={`${ENERGY.solarShare}% from rooftop solar`} />
        <Kpi label="Carbon footprint" value={fmt(s.co2Total, 1)} unit="t CO₂e" icon={Factory} tone="var(--s5)" note={`Worth ${money(s.carbonValue)} at S$${settings.carbonPrice}/t · ${fmt(s.avoidedTotal, 1)} t avoided`} />
      </div>

      <div className="grid gap-4 md:grid-cols-2 3xl:grid-cols-4 fit:3xl:min-h-0 fit:3xl:flex-1 fit:3xl:grid-rows-1">
        <Card title="Where the money goes" subtitle={`${money(s.costTotal)} this month`} action={<More href="/energy">Energy</More>}>
          <Donut
            notes={false}
            format={(v) => money(v)}
            center={`S$${fmt(s.costTotal / 1000, 1)}k`}
            data={[
              { label: "Electricity", value: s.cost.electricity, color: "var(--s1)", note: `${fmt(ENERGY.grid / 1000, 1)} MWh from the grid` },
              { label: "Water", value: s.cost.water, color: "var(--s3)", note: `${fmt(WATER.metered)} m³` },
              { label: "Waste collection", value: s.cost.waste, color: "var(--s5)", note: `${fmt(s.wasteTotal / 1000, 1)} t collected` },
            ]}
          />
        </Card>

        <Card title="Carbon footprint" subtitle="Tonnes of CO₂e, by source" action={<More href="/energy">Carbon</More>}>
          <Donut
            notes={false}
            format={t}
            center={t(s.co2Total)}
            centerLabel="CO₂e"
            data={[
              { label: "Electricity", value: s.co2.electricity, color: "var(--s1)", note: `Grid × ${settings.emissionFactor} kg/kWh` },
              { label: "Water", value: s.co2.water, color: "var(--s3)", note: "Treatment and pumping (estimate)" },
              { label: "Waste", value: s.co2.waste, color: "var(--s5)", note: "Incinerated waste (estimate)" },
            ]}
          />
        </Card>

        <Card title="Water" subtitle={`${fmt(WATER.metered)} m³ · ${money(s.cost.water)}`} action={<More href="/water">Water</More>}>
          <Donut
            notes={false}
            format={(v) => `${fmt(v)} m³`}
            center={fmt(WATER.used + WATER.wasted + WATER.saved)}
            centerLabel="m³ total"
            data={[
              { label: "Used", value: WATER.used, color: "var(--s1)", note: money(s.waterCost.used) },
              { label: "Wasted by leaks", value: WATER.wasted, color: "var(--s2)", note: money(s.waterCost.wasted) },
              { label: "Saved by repairs", value: WATER.saved, color: "var(--s3)", note: `${money(s.waterCost.saved)} not spent` },
            ]}
          />
        </Card>

        <Card title="Waste" subtitle={`${fmt(s.wasteTotal / 1000, 1)} t · ${Math.round(s.recycleRate)}% recycled or diverted`} action={<More href="/waste">Waste</More>}>
          <Donut
            notes={false}
            format={(v) => `${fmt(v)} kg`}
            center={`${fmt(s.wasteTotal / 1000, 1)} t`}
            data={s.wasteByGroup.map((g) => ({ label: g.group, value: g.kg, color: g.color, note: g.how }))}
          />
        </Card>
      </div>

    </Page>
  );
}
