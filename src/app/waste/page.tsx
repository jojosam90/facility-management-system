"use client";

import { useState } from "react";
import { Banknote, CheckCircle2, Plus, Recycle, Target, Trash2, XCircle } from "lucide-react";
import { Button, Card, Kpi, Page, PageHeader } from "@/components/ui";
import { Donut } from "@/components/donut";
import { useApp } from "@/components/providers";
import { fmt, money } from "@/lib/data";
import { BASELINE_2022, PERIOD, WASTE_GROUPS, WASTE_STREAMS, summarize, type WasteStream } from "@/lib/v3";

export default function WastePage() {
  const { settings } = useApp();
  const [streams, setStreams] = useState<WasteStream[]>(WASTE_STREAMS);
  const [pick, setPick] = useState(WASTE_STREAMS[0].stream);
  const [kg, setKg] = useState("");
  const [added, setAdded] = useState<string | null>(null);
  const s = summarize(settings, streams);
  const target = BASELINE_2022.disposedKgPerGuest * 0.7;
  const progress = Math.round(100 * Math.max(0, Math.min(1, (BASELINE_2022.disposedKgPerGuest - s.perGuest.disposedKg) / (BASELINE_2022.disposedKgPerGuest - target))));

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(kg);
    if (!n || n <= 0) return;
    setStreams((xs) => xs.map((x) => (x.stream === pick ? { ...x, kg: x.kg + n } : x)));
    setAdded(`Added ${fmt(n)} kg to ${pick}`);
    setKg("");
  };

  return (
    <Page>
      <PageHeader
        title="Waste"
        subtitle={`${PERIOD.short} (${PERIOD.label}) · how much waste the hotel makes, what can be recycled, and progress to the Zero Waste target`}
      />

      <div className="grid shrink-0 grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Total waste" value={fmt(s.wasteTotal / 1000, 1)} unit="t" icon={Trash2} tone="var(--s1)" note={`${fmt(s.perGuest.wasteKg, 2)} kg per guest night`} />
        <Kpi label="Recycled or diverted" value={`${Math.round(s.recycleRate)}%`} icon={Recycle} tone="var(--s3)" note={`${fmt(s.diverted / 1000, 1)} t kept out of the incinerator`} />
        <Kpi label="Sent for disposal" value={fmt(s.perGuest.disposedKg, 2)} unit="kg / guest" icon={Target} tone="var(--s2)" note={`2030 goal ${fmt(target, 2)} kg (−30% vs 2022) · ${progress}% there`} />
        <Kpi label="Waste collection cost" value={money(s.cost.waste)} icon={Banknote} tone="var(--s5)" note={`S$${settings.wasteCostPerTonne} per tonne`} />
      </div>

      <div className="grid gap-4 md:grid-cols-2 fit:min-h-0 fit:flex-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_minmax(0,0.9fr)] fit:grid-rows-1">
        <Card title="Waste by type" subtitle="Can it be recycled?">
          <Donut
            format={(v) => `${fmt(v)} kg`}
            center={`${fmt(s.wasteTotal / 1000, 1)} t`}
            data={s.wasteByGroup.map((g) => ({ label: g.group, value: g.kg, color: g.color, note: g.how }))}
          />
        </Card>

        <Card title="Waste streams" subtitle="What goes into each type, including PVC and synthetic compounds">
          <table className="w-full text-sm">
            <thead className="text-xs text-ink-2">
              <tr>
                <th className="border-b border-line py-1.5 pr-2 text-left font-medium">Stream</th>
                <th className="border-b border-line py-1.5 pr-2 text-left font-medium">Recyclable?</th>
                <th className="border-b border-line py-1.5 text-right font-medium">kg</th>
              </tr>
            </thead>
            <tbody>
              {streams.map((w) => {
                const g = WASTE_GROUPS.find((x) => x.group === w.group)!;
                const ok = w.group !== "Not recyclable";
                return (
                  <tr key={w.stream} className="border-b border-line align-top last:border-0">
                    <td className="py-2 pr-2">
                      <span className="flex items-center gap-1.5 font-medium">
                        <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: g.color }} /> {w.stream}
                      </span>
                      <span className="block text-xs text-ink-3">{w.examples}</span>
                    </td>
                    <td className="py-2 pr-2">
                      <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium">
                        {ok ? <CheckCircle2 className="size-3.5 text-good" /> : <XCircle className="size-3.5 text-critical" />}
                        {ok ? (w.group === "Recyclable" ? "Yes" : w.group === "Food waste" ? "Yes, digested" : "Yes, licensed") : "No"}
                      </span>
                    </td>
                    <td className="py-2 text-right font-semibold tabular">{fmt(w.kg)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>

        <Card title="Add waste figures" subtitle="From the weighbridge or contractor's monthly report">
          <form onSubmit={add} className="grid grid-cols-[minmax(0,1fr)] gap-3">
            <label className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1 text-sm">
              <span className="font-medium">Waste stream</span>
              <select
                value={pick}
                onChange={(e) => setPick(e.target.value)}
                className="w-full min-w-0 rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-brand"
              >
                {streams.map((w) => (
                  <option key={w.stream}>{w.stream}</option>
                ))}
              </select>
            </label>
            <label className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1 text-sm">
              <span className="font-medium">Weight (kg)</span>
              <input
                inputMode="decimal"
                value={kg}
                onChange={(e) => setKg(e.target.value.replace(/[^\d.]/g, ""))}
                placeholder="e.g. 250"
                className="w-full min-w-0 rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-brand"
              />
            </label>
            <Button variant="primary" type="submit" disabled={!Number(kg)}>
              <Plus className="size-4" /> Add
            </Button>
            {added && (
              <p className="flex items-center gap-1.5 text-xs text-good-text" role="status">
                <CheckCircle2 className="size-3.5" /> {added}
              </p>
            )}
          </form>
          <p className="mt-3 text-xs text-ink-2">
            Figures are entered by hand for now. A link to the waste contractor&apos;s system can be added later.
          </p>
        </Card>
      </div>
    </Page>
  );
}
