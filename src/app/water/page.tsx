"use client";

import { AlertTriangle, CheckCircle2, Droplets, HandCoins, PiggyBank, Receipt, Target, Users, Wrench } from "lucide-react";
import { Card, Kpi, Page, PageHeader } from "@/components/ui";
import { Donut } from "@/components/donut";
import { Insights } from "@/components/insights";
import { useApp } from "@/components/providers";
import { fmt, money } from "@/lib/data";
import { LEAKS, WATER_CHARGES } from "@/lib/v2";
import { PERIOD, WATER, summarize } from "@/lib/v3";

export default function WaterPage() {
  const { settings } = useApp();
  const s = summarize(settings);
  const scale = settings.waterTariff / WATER_CHARGES.reduce((a, c) => a + c.perM3, 0);
  const openPerMonth = WATER.openLossPerDay * 30 * settings.waterTariff;
  const openLeaks = LEAKS.filter((l) => l.status !== "fixed").length;
  const target = 500; // Green Plan goal: litres per guest night
  const gap = Math.round(s.perGuest.litres - target);
  const topCharge = WATER_CHARGES[0];

  const insights = [
    {
      icon: AlertTriangle,
      tone: "var(--s2)",
      title: `Leaks cost ~${money(openPerMonth)}/month`,
      text: `${openLeaks} open, ${fmt(WATER.openLossPerHour * 1000)} L lost per hour. Fix ${WATER.worstLeak.location.split(" (")[0]} first.`,
    },
    {
      icon: Users,
      tone: "var(--s1)",
      title: `${fmt(s.perGuest.litres)} L per guest night`,
      text: gap > 0 ? `${fmt(gap)} L above the ${target} L Green Plan goal.` : `Within the ${target} L Green Plan goal.`,
    },
    {
      icon: PiggyBank,
      tone: "var(--s3)",
      title: `Repairs saved ${money(s.waterCost.saved)}`,
      text: `${fmt(WATER.saved)} m³ not wasted this month after leaks were fixed.`,
    },
    {
      icon: Target,
      tone: "var(--s5)",
      title: `${topCharge.item} is ${Math.round((topCharge.perM3 / WATER_CHARGES.reduce((a, c) => a + c.perM3, 0)) * 100)}% of the bill`,
      text: "Every m³ saved also cuts the tax and sewerage fee.",
    },
  ];

  return (
    <Page className="fit:min-h-[44rem]">
      <PageHeader
        title="Water"
        subtitle={`${PERIOD.short} (${PERIOD.label}) · water used, wasted and saved, what it costs, and leaks being fixed`}
      />

      <Insights items={insights} />

      <div className="grid shrink-0 grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Water used" value={fmt(WATER.metered)} unit="m³" icon={Droplets} tone="var(--s1)" note={`${fmt(s.perGuest.litres)} litres per guest night`} />
        <Kpi label="Water bill" value={money(s.cost.water)} icon={Receipt} tone="var(--s3)" note={`S$${settings.waterTariff.toFixed(2)} per m³, all charges`} />
        <Kpi label="Wasted by leaks" value={fmt(WATER.wasted)} unit="m³" icon={AlertTriangle} tone="var(--s2)" note={`${money(s.waterCost.wasted)} paid for nothing`} />
        <Kpi label="Saved by repairs" value={fmt(WATER.saved)} unit="m³" icon={PiggyBank} tone="var(--s4)" note={`${money(s.waterCost.saved)} not spent this month`} />
      </div>

      <div className="grid gap-4 md:grid-cols-2 fit:min-h-0 fit:flex-1 xl:grid-cols-3 fit:grid-rows-1">
        <Card title="Used, wasted and saved" subtitle="Water this month, in m³ and S$">
          <Donut
            format={(v) => `${fmt(v)} m³`}
            center={`S$${fmt((s.waterCost.used + s.waterCost.wasted + s.waterCost.saved) / 1000, 1)}k`}
            centerLabel="water value"
            data={[
              { label: "Used", value: WATER.used, color: "var(--s1)", note: money(s.waterCost.used) },
              { label: "Wasted by leaks", value: WATER.wasted, color: "var(--s2)", note: money(s.waterCost.wasted) },
              { label: "Saved by repairs", value: WATER.saved, color: "var(--s3)", note: `${money(s.waterCost.saved)} not spent` },
            ]}
          />
        </Card>

        <Card title="Leaks: found and fixed" subtitle="How each leak was fixed and the water it saves">
          <ul className="grid gap-2">
            {LEAKS.map((l) => {
              const fixed = l.status === "fixed";
              return (
                <li key={l.id} className="rounded-xl border border-line p-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-semibold leading-snug">{l.location}</span>
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium">
                      {fixed ? <CheckCircle2 className="size-3.5 text-good" /> : <Wrench className="size-3.5 text-serious" />}
                      {fixed ? "Fixed" : l.status === "repairing" ? "Repairing" : "To fix"}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-ink-2">{l.fix}</p>
                  <p className="mt-1 text-xs">
                    {fixed ? (
                      <>
                        Saves <span className="font-semibold tabular">{fmt(l.lossM3Day, 1)} m³ a day</span> ({money(l.lossM3Day * 30 * settings.waterTariff)} a month)
                      </>
                    ) : (
                      <>
                        Wasting <span className="font-semibold tabular">{fmt(l.lossM3Day, 1)} m³ a day</span> ({money(l.lossM3Day * settings.waterTariff)} a day)
                      </>
                    )}
                  </p>
                </li>
              );
            })}
          </ul>
        </Card>

        <Card title="The water bill and how to save" subtitle="Three charges make up every m³">
          <ul className="grid gap-1.5 text-sm">
            {WATER_CHARGES.map((c) => (
              <li key={c.item} className="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-2">
                <span>{c.item}</span>
                <span className="text-right tabular">
                  <span className="font-semibold">{money(c.perM3 * scale * WATER.metered)}</span>
                  <span className="block text-xs text-ink-2">S${(c.perM3 * scale).toFixed(2)} per m³</span>
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-3 grid gap-2 text-sm">
            <div className="flex items-start gap-2 rounded-xl bg-surface-2 p-3">
              <PiggyBank className="mt-0.5 size-4 shrink-0 text-good" />
              <span>
                Fixing the open leaks saves <span className="font-semibold">{money(openPerMonth)} a month</span> and{" "}
                {fmt(WATER.openLossPerDay * 30)} m³ of water.
              </span>
            </div>
            <div className="flex items-start gap-2 rounded-xl bg-surface-2 p-3">
              <HandCoins className="mt-0.5 size-4 shrink-0 text-brand" />
              <span>
                Government help: PUB&apos;s Water Efficiency Fund can co-fund water-saving projects such as smart meters and recycling. Check eligibility before applying.
              </span>
            </div>
          </div>
        </Card>
      </div>
    </Page>
  );
}
