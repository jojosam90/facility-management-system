"use client";

import { useState } from "react";
import { Bell, Mail, MessageCircle, RotateCcw, Smartphone, UserPlus } from "lucide-react";
import { Button, Card, Page, PageHeader } from "@/components/ui";
import { HOTEL, type Settings } from "@/lib/data";
import { useApp } from "@/components/providers";

const FIELDS: { key: keyof Settings; label: string; unit: string; step: number; help?: string; group: string }[] = [
  { group: "Tariffs", key: "tariff", label: "Average electricity tariff", unit: "S$/kWh", step: 0.01, help: "Used for all cost figures." },
  { group: "Tariffs", key: "peakTariff", label: "Peak tariff (07:00–23:00)", unit: "S$/kWh", step: 0.01 },
  { group: "Tariffs", key: "offPeakTariff", label: "Off-peak tariff", unit: "S$/kWh", step: 0.01 },
  { group: "Tariffs", key: "waterTariff", label: "Water tariff", unit: "S$/m³", step: 0.01 },
  { group: "Targets", key: "monthlyBudget", label: "Monthly electricity budget", unit: "S$", step: 500 },
  { group: "Targets", key: "emissionFactor", label: "Grid emission factor", unit: "kg CO₂/kWh", step: 0.001, help: "Singapore grid average ≈ 0.41." },
  { group: "Alert rules", key: "vacantAcMinutes", label: "Vacant room A/C alert after", unit: "min", step: 5 },
  { group: "Alert rules", key: "anomalyThreshold", label: "Anomaly threshold above baseline", unit: "%", step: 1 },
];

const USERS = [
  { initials: "GM", name: "General Manager", email: "gm@hotel.example", role: "Owner" },
  { initials: "CE", name: "Chief Engineer", email: "engineering@hotel.example", role: "Engineering" },
  { initials: "DM", name: "Duty Manager", email: "duty@hotel.example", role: "Operations" },
  { initials: "FN", name: "Finance Lead", email: "finance@hotel.example", role: "View only" },
];

const CHANNELS = [
  { id: "email", label: "Email", desc: "Reports and daily summaries", icon: Mail },
  { id: "whatsapp", label: "WhatsApp", desc: "Critical alerts to duty engineer", icon: MessageCircle },
  { id: "push", label: "Mobile push", desc: "Alerts on the HESP mobile app", icon: Smartphone },
  { id: "quiet", label: "Quiet hours 23:00–07:00", desc: "Only critical alerts at night", icon: Bell },
];

export default function SettingsPage() {
  const { settings, updateSettings, resetSettings } = useApp();
  const [channels, setChannels] = useState<Record<string, boolean>>({ email: true, whatsapp: true, push: false, quiet: true });

  const group = (g: string) => (
    <Card key={g} title={g}>
      <div className="flex flex-col gap-4">
        {FIELDS.filter((f) => f.group === g).map((f) => (
          <label key={f.key} className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">{f.label}</span>
            <div className="flex items-center rounded-lg border border-line focus-within:border-brand">
              <input
                type="number"
                inputMode="decimal"
                step={f.step}
                min={0}
                value={settings[f.key]}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  if (!Number.isNaN(v) && v >= 0) updateSettings({ [f.key]: v });
                }}
                className="min-w-0 flex-1 bg-transparent px-3 py-2 text-[16px] tabular outline-none md:text-sm"
              />
              <span className="border-l border-line px-3 py-2 text-xs text-ink-2">{f.unit}</span>
            </div>
            {f.help && <span className="text-xs text-ink-3">{f.help}</span>}
          </label>
        ))}
      </div>
    </Card>
  );

  return (
    <Page>
      <PageHeader
        title="Settings"
        subtitle="Changes save automatically on this device."
        actions={
          <Button onClick={resetSettings}>
            <RotateCcw className="size-4" /> Reset defaults
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-2 fit:min-h-0 fit:flex-1 xl:grid-cols-3">
        {/* Column 1 */}
        <div className="flex min-h-0 flex-col gap-4 fit:overflow-y-auto">
          {group("Tariffs")}
          <Card
            className="fit:min-h-[200px] fit:flex-1"
            title="Users & access"
            action={
              <Button variant="ghost" className="-my-1">
                <UserPlus className="size-4" /> Invite
              </Button>
            }
          >
            <ul className="flex min-h-0 flex-col divide-y divide-line overflow-y-auto">
              {USERS.map((u) => (
                <li key={u.email} className="flex items-center gap-3 py-2 first:pt-0 last:pb-0">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-semibold text-brand">{u.initials}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{u.name}</span>
                    <span className="block truncate text-xs text-ink-3">{u.email}</span>
                  </span>
                  <span className="shrink-0 rounded-full border border-line px-2 py-0.5 text-xs text-ink-2">{u.role}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        {/* Column 2 */}
        <div className="flex min-h-0 flex-col gap-4 fit:overflow-y-auto">
          {group("Targets")}
          {group("Alert rules")}
        </div>

        {/* Column 3 */}
        <div className="flex min-h-0 flex-col gap-4 fit:overflow-y-auto lg:col-span-2 xl:col-span-1">
          <Card title="Property">
            <dl className="grid grid-cols-2 gap-3 text-sm">
              {[
                ["Name", HOTEL.name],
                ["Location", HOTEL.location],
                ["Rooms", String(HOTEL.rooms)],
                ["Floors", String(HOTEL.floors)],
                ["PMS integration", "Opera Cloud"],
                ["Data retention", "1-min data, 13 months"],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-surface-2 p-3">
                  <dt className="text-xs text-ink-2">{k}</dt>
                  <dd className="mt-0.5 font-medium">{v}</dd>
                </div>
              ))}
            </dl>
          </Card>

          <Card className="fit:min-h-[220px] fit:flex-1" title="Notifications" subtitle="How alerts and reports reach your team">
            <ul className="flex min-h-0 flex-col gap-3 overflow-y-auto">
              {CHANNELS.map((c) => {
                const on = channels[c.id];
                return (
                  <li key={c.id} className="flex items-center gap-3">
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface-2 text-ink-2">
                      <c.icon className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">{c.label}</span>
                      <span className="block text-xs text-ink-3">{c.desc}</span>
                    </span>
                    <button
                      role="switch"
                      aria-checked={on}
                      aria-label={c.label}
                      onClick={() => setChannels((s) => ({ ...s, [c.id]: !on }))}
                      className={`relative h-6 w-11 shrink-0 rounded-full transition ${on ? "bg-brand" : "bg-line"}`}
                    >
                      <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </Card>
        </div>
      </div>
    </Page>
  );
}
