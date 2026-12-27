"use client";

import { Card, Page, PageHeader } from "@/components/ui";
import { useApp } from "@/components/providers";
import type { Settings } from "@/lib/data";
import { DEFINITIONS } from "@/lib/v3";

type Field = { key: keyof Settings; label: string; unit: string; step: number; note: string };

const PRICES: Field[] = [
  { key: "tariff", label: "Electricity", unit: "S$ / kWh", step: 0.01, note: "From the electricity bill" },
  { key: "waterTariff", label: "Water", unit: "S$ / m³", step: 0.01, note: "All PUB charges" },
  { key: "wasteCostPerTonne", label: "Waste collection", unit: "S$ / tonne", step: 1, note: "From the waste contractor" },
  { key: "carbonPrice", label: "Carbon", unit: "S$ / t CO₂e", step: 1, note: "Singapore carbon tax 2026–27" },
];

const FACTORS: Field[] = [
  { key: "emissionFactor", label: "Electricity", unit: "kg CO₂e / kWh", step: 0.001, note: "EMA grid average" },
  { key: "waterEmission", label: "Water", unit: "kg CO₂e / m³", step: 0.01, note: "Estimate" },
  { key: "wasteEmission", label: "Waste", unit: "kg CO₂e / kg", step: 0.01, note: "Estimate" },
];

function Fields({ fields }: { fields: Field[] }) {
  const { settings, updateSettings } = useApp();
  return (
    <div className="divide-y divide-line xl:flex fit:flex-1 xl:flex-col xl:justify-evenly">
      {fields.map((f) => (
        <label key={f.key} className="grid grid-cols-[minmax(0,1fr)_7.5rem] items-center gap-x-3 py-3 first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,1fr)_7.5rem_7.5rem]">
          <span className="min-w-0">
            <span className="block font-medium">{f.label}</span>
            <span className="block text-xs text-ink-3">{f.note}</span>
          </span>
          <input
            type="number"
            step={f.step}
            min={0}
            value={settings[f.key]}
            onChange={(e) => updateSettings({ [f.key]: Number(e.target.value) } as Partial<Settings>)}
            className="w-full min-w-0 rounded-lg border border-line bg-surface px-3 py-2 text-right tabular outline-none focus:border-brand"
          />
          <span className="col-start-2 text-right text-xs text-ink-2 sm:col-start-auto sm:text-left">{f.unit}</span>
        </label>
      ))}
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Page>
      <PageHeader title="Settings" subtitle="Prices and carbon factors used on every page, and what the numbers mean." />
      <div className="grid gap-4 fit:min-h-0 fit:flex-1 xl:grid-cols-2 fit:grid-rows-1">
        <div className="flex flex-col gap-4 fit:min-h-0">
          <Card title="Prices" className="fit:flex-1">
            <Fields fields={PRICES} />
          </Card>
          <Card title="Carbon factors" subtitle="CO₂e for each unit used" className="fit:flex-1">
            <Fields fields={FACTORS} />
          </Card>
        </div>
        <Card title="What the numbers mean">
          <dl className="divide-y divide-line">
            {DEFINITIONS.map((d) => (
              <div key={d.term} className="py-2.5 first:pt-0 last:pb-0">
                <dt className="font-semibold">{d.term}</dt>
                <dd className="mt-0.5 text-sm text-ink-2">{d.text}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>
    </Page>
  );
}
