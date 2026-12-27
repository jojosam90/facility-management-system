"use client";

import { useEffect, useId, useState } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertTriangle, CheckCircle2, ChefHat, Pause, Play, Radio, Snowflake, TrendingUp, Wrench } from "lucide-react";
import Link from "next/link";
import { LATENCY } from "@/lib/v2";
import { Button, Card, ChartBox, Page, PageHeader, StatusPill } from "@/components/ui";
import { NOW, devices, fmt, todayHourly } from "@/lib/data";
import { useApp } from "@/components/providers";

type GroupId = "cooling" | "kitchen" | "services";
type Meter = {
  id: string;
  name: string;
  location: string;
  base: number;
  rated: number;
  color: string;
  group: GroupId | "main";
  history: number[];
};

const BASE_TOTAL = todayHourly[NOW.hour].total;
const POINTS = 40;
const STEP_S = 3;
/** Contracted maximum demand with the utility (kW). Going over it triggers a demand charge. */
const CONTRACT_KW = 520;
/** Cooling delivered by each running chiller right now (refrigeration tons), from the BMS. */
const CHILLER_RT = 210;

// Seed history deterministically (sine wobble) so SSR == first client render.
const jitter = (n: number) => {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x) - 0.5;
};
const seedHistory = (base: number, phase: number) =>
  Array.from(
    { length: POINTS },
    (_, i) => +(base * (1 + 0.022 * Math.sin(i / 3 + phase) + 0.012 * Math.sin(i / 1.3 + phase * 2) + 0.018 * jitter(i + phase * 97))).toFixed(1),
  );

const INITIAL: Meter[] = (
  [
    { id: "EM-001", name: "Main incomer", location: "MSB-1 · B1", base: BASE_TOTAL, rated: CONTRACT_KW, color: "var(--s1)", group: "main" },
    { id: "EM-010", name: "Chiller 1", location: "Roof", base: 118, rated: 180, color: "var(--s1)", group: "cooling" },
    { id: "EM-011", name: "Chiller 2", location: "Roof", base: 131, rated: 180, color: "var(--s1)", group: "cooling" },
    { id: "EM-012", name: "Chiller 3", location: "Roof", base: 0, rated: 180, color: "var(--s1)", group: "cooling" },
    { id: "EM-020", name: "AHU lobby", location: "Level 1", base: 22, rated: 30, color: "var(--s1)", group: "cooling" },
    { id: "EM-030", name: "Main kitchen", location: "Level 1", base: 41, rated: 60, color: "var(--s4)", group: "kitchen" },
    { id: "EM-031", name: "Laundry", location: "B1", base: 19, rated: 30, color: "var(--s4)", group: "kitchen" },
    { id: "EM-040", name: "Lifts 1–4", location: "Roof", base: 14, rated: 25, color: "var(--s3)", group: "services" },
    { id: "EM-050", name: "Pool & hot-water pumps", location: "Level 4", base: 11, rated: 15, color: "var(--s5)", group: "services" },
  ] as Omit<Meter, "history">[]
).map((m, i) => ({ ...m, history: seedHistory(m.base, i) }));

const GROUPS: { id: GroupId; title: string; icon: React.ComponentType<{ className?: string }>; tone: string }[] = [
  { id: "cooling", title: "Cooling plant", icon: Snowflake, tone: "var(--s1)" },
  { id: "kitchen", title: "Kitchen & laundry", icon: ChefHat, tone: "var(--s4)" },
  { id: "services", title: "Lifts & pumps", icon: Wrench, tone: "var(--s3)" },
];

const last = (h: number[]) => h[h.length - 1];
const agoLabel = (i: number) => {
  const s = (POINTS - 1 - i) * STEP_S;
  if (s === 0) return "now";
  return s % 60 === 0 ? `${s / 60} min ago` : `${s}s ago`;
};

export default function LivePage() {
  const { settings } = useApp();
  const [meters, setMeters] = useState(INITIAL);
  const [running, setRunning] = useState(true);
  const [ticks, setTicks] = useState(0);

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      setMeters((ms) =>
        ms.map((m) => {
          const prev = last(m.history);
          const drift = (m.base - prev) * 0.25;
          const next = Math.max(0, +(prev + drift + (Math.random() - 0.5) * m.base * 0.05).toFixed(1));
          return { ...m, history: [...m.history.slice(1), next] };
        }),
      );
      setTicks((n) => n + 1);
    }, STEP_S * 1000);
    return () => clearInterval(t);
  }, [running]);

  const main = meters[0];
  const current = last(main.history);
  const peak = Math.max(...main.history);
  const low = Math.min(...main.history);
  const avg = main.history.reduce((a, b) => a + b, 0) / main.history.length;
  const online = devices.filter((d) => d.status === "online").length;

  return (
    <Page>
      <PageHeader
        title="Live monitor"
        subtitle="Real-time readings from every meter through the edge gateway, refreshed every 3 seconds."
        actions={
          <Button onClick={() => setRunning((r) => !r)}>
            {running ? <Pause className="size-4" /> : <Play className="size-4" />}
            {running ? "Pause" : "Resume"}
          </Button>
        }
      />

      {/* Row 1: hero demand + gateway */}
      <div className="grid gap-4 lg:grid-cols-3 fit:min-h-0 xl:flex-[10] xl:grid-cols-4 fit:grid-rows-1">
        <Card
          className="lg:col-span-2 xl:col-span-3"
          title="Whole-hotel demand"
          subtitle="Main incomer · last 2 minutes"
          action={
            <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-2.5 py-1 text-xs text-ink-2">
              <Radio className={`size-3.5 ${running ? "live-dot text-good" : ""}`} />
              {running ? "Streaming" : "Paused"} · {ticks} updates
            </span>
          }
        >
          <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
            <div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-5xl font-semibold tracking-tight tabular">{fmt(current, 1)}</span>
                <span className="text-lg text-ink-2">kW</span>
              </div>
              <div className="mt-1 text-sm text-ink-2">
                Costing <span className="font-semibold text-ink tabular">S${fmt(current * settings.tariff, 0)}</span> per hour
              </div>
            </div>

            <dl className="grid grid-cols-3 gap-2">
              {(
                [
                  ["2-min peak", peak],
                  ["2-min low", low],
                  ["Average", avg],
                ] as const
              ).map(([k, v]) => (
                <div key={k} className="rounded-xl bg-surface-2 px-3 py-2">
                  <dt className="text-xs text-ink-2">{k}</dt>
                  <dd className="font-semibold tabular">
                    {fmt(v, 1)} <span className="text-xs font-normal text-ink-2">kW</span>
                  </dd>
                </div>
              ))}
            </dl>

            <Gauge value={current} max={CONTRACT_KW} />
          </div>

          <ChartBox className="mt-3" mobileHeight="h-56">
            <DemandChart history={main.history} avg={avg} />
          </ChartBox>
        </Card>

        <Card
          title="Data freshness vs SLA"
          subtitle={`Gateway GW-01 · ${online} of ${devices.length} devices online · MQTT 180 ms`}
          action={
            <Link href="/v2/dictionary" className="text-xs font-medium text-brand hover:underline">
              What &ldquo;live&rdquo; means
            </Link>
          }
        >
          <ul className="space-y-1.5">
            {LATENCY.map((l) => (
              <li key={l.stream} className="flex items-center gap-2.5 rounded-xl bg-surface-2 px-3 py-2">
                {l.ok ? (
                  <CheckCircle2 className="size-4 shrink-0 text-good" aria-label="Within SLA" />
                ) : (
                  <AlertTriangle className="size-4 shrink-0 text-warning" aria-label="Outside SLA" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{l.stream}</div>
                  <div className="truncate text-xs text-ink-3">{l.detail}</div>
                </div>
                <div className="shrink-0 text-right text-xs tabular">
                  <div className="font-semibold text-ink">{l.stream === "Live monitor" && !running ? "paused" : l.actual}</div>
                  <div className="text-ink-3">SLA {l.sla}</div>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] leading-snug text-ink-3">
            Alerts run on the fast path (seconds) to catch cost spikes and equipment wear early. Cost and budget figures are batched daily and monthly.
          </p>
        </Card>
      </div>

      {/* Row 2: sub-meters grouped by system, same-type devices side by side */}
      <div className="grid gap-4 lg:grid-cols-2 fit:min-h-0 xl:flex-[10] xl:grid-cols-4 fit:grid-rows-1">
        {GROUPS.map((g) => {
          const items = meters.filter((m) => m.group === g.id);
          const total = items.reduce((a, m) => a + last(m.history), 0);
          const Icon = g.icon;
          return (
            <Card
              key={g.id}
              className={g.id === "cooling" ? "lg:col-span-2" : ""}
              title={
                <span className="flex items-center gap-2">
                  <span
                    className="grid size-7 place-items-center rounded-lg"
                    style={{ background: `color-mix(in srgb, ${g.tone} 14%, transparent)`, color: g.tone }}
                  >
                    <Icon className="size-4" />
                  </span>
                  {g.title}
                </span>
              }
              action={
                <span className="text-sm text-ink-2">
                  <span className="font-semibold text-ink tabular">{fmt(total, 1)}</span> kW
                </span>
              }
            >
              <div className={`grid gap-2.5 ${items.length > 2 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2"} fit:min-h-[140px] fit:flex-[1_0_auto]`}>
                {items.map((m) => (
                  <DeviceTile key={m.id} m={m} />
                ))}
              </div>
              {g.id === "cooling" && <ChillerCompare c1={meters[1]} c2={meters[2]} />}
            </Card>
          );
        })}
      </div>
    </Page>
  );
}

/* ------------------------------------------------------------------ */

function DemandChart({ history, avg }: { history: number[]; avg: number }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const data = history.map((v, i) => ({ i, v }));
  const lastIdx = data.length - 1;
  const min = Math.min(...history);

  return (
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart data={data} margin={{ top: 12, right: 18, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id={`fill-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--s1)" stopOpacity={0.45} />
            <stop offset="65%" stopColor="var(--s1)" stopOpacity={0.1} />
            <stop offset="100%" stopColor="var(--s1)" stopOpacity={0} />
          </linearGradient>
          <linearGradient id={`stroke-${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="var(--s1)" stopOpacity={0.35} />
            <stop offset="100%" stopColor="var(--s1)" stopOpacity={1} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 5" />
        <XAxis
          dataKey="i"
          type="number"
          domain={[0, lastIdx]}
          ticks={[0, 10, 20, 30, lastIdx]}
          tickFormatter={agoLabel}
          tickLine={false}
          axisLine={false}
          tickMargin={6}
        />
        <YAxis
          domain={[Math.floor((min - 12) / 10) * 10, CONTRACT_KW + 10]}
          tickLine={false}
          axisLine={false}
          width={44}
          tickFormatter={(v) => fmt(v)}
        />
        <Tooltip
          cursor={{ stroke: "var(--text-3)", strokeDasharray: "3 3" }}
          isAnimationActive={false}
          content={({ active, payload }) =>
            active && payload?.length ? (
              <div className="rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-lg">
                <div className="text-ink-2">{agoLabel(Number(payload[0].payload.i))}</div>
                <div className="text-sm font-semibold text-ink tabular">{fmt(Number(payload[0].value), 1)} kW</div>
              </div>
            ) : null
          }
        />
        <ReferenceLine
          y={CONTRACT_KW}
          stroke="var(--serious)"
          strokeDasharray="6 4"
          strokeWidth={1.5}
          label={{ value: `Contracted max demand ${CONTRACT_KW} kW`, position: "insideTopLeft", fill: "var(--text-2)", fontSize: 12 }}
        />
        <ReferenceLine
          y={avg}
          stroke="var(--text-3)"
          strokeDasharray="2 4"
          label={{ value: `Avg ${fmt(avg, 0)} kW`, position: "insideBottomLeft", fill: "var(--text-2)", fontSize: 12 }}
        />
        <Area dataKey="v" stroke="none" fill={`url(#fill-${uid})`} isAnimationActive={false} activeDot={false} />
        <Line
          dataKey="v"
          className="live-glow"
          stroke={`url(#stroke-${uid})`}
          strokeWidth={3}
          strokeLinecap="round"
          isAnimationActive={false}
          activeDot={{ r: 5, fill: "var(--s1)", stroke: "var(--surface)", strokeWidth: 2 }}
          dot={(p: { index?: number; cx?: number; cy?: number }) =>
            p.index === lastIdx && p.cx != null && p.cy != null ? (
              <g key="live">
                <circle className="pulse-ring" cx={p.cx} cy={p.cy} r={12} fill="var(--s1)" />
                <circle cx={p.cx} cy={p.cy} r={5.5} fill="var(--s1)" stroke="var(--surface)" strokeWidth={2.5} />
              </g>
            ) : (
              <g key={p.index} />
            )
          }
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

function Gauge({ value, max }: { value: number; max: number }) {
  const pct = Math.min(100, (value / max) * 100);
  const headroom = Math.max(0, max - value);
  // Semicircle arc, radius 54, centre (64,64)
  const arc = "M 10 64 A 54 54 0 0 1 118 64";
  return (
    <div className="flex items-center gap-3 xl:ml-auto">
      <svg viewBox="0 0 128 72" className="h-[72px] w-32" role="img" aria-label={`${fmt(pct, 0)}% of contracted maximum demand`}>
        <path d={arc} fill="none" stroke="var(--border)" strokeWidth={11} strokeLinecap="round" />
        <path
          d={arc}
          fill="none"
          stroke="var(--s1)"
          strokeWidth={11}
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={`${pct} 100`}
          style={{ transition: "stroke-dasharray 0.8s ease" }}
        />
        <text x="64" y="60" textAnchor="middle" fill="var(--text)" fontSize="20" fontWeight="600">
          {fmt(pct, 0)}%
        </text>
      </svg>
      <div className="text-xs leading-snug text-ink-2">
        of contracted
        <br />
        max demand
        <div className="mt-1 text-sm font-semibold text-ink tabular">{fmt(headroom, 0)} kW headroom</div>
      </div>
    </div>
  );
}

function DeviceTile({ m }: { m: Meter }) {
  const v = last(m.history);
  const dev = devices.find((d) => d.id === m.id);
  const standby = m.base === 0;
  const load = (v / m.rated) * 100;

  return (
    <div className="flex min-w-0 flex-col rounded-xl border border-line p-3">
      <div className="truncate text-sm font-semibold" title={m.name}>
        {m.name}
      </div>
      <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-ink-3">
        <span className="truncate">{m.location}</span>
        <span className="shrink-0">·</span>
        {standby ? (
          <span className="shrink-0 text-ink-2">Standby</span>
        ) : (
          <span className="shrink-0">
            <StatusPill status={dev?.status ?? "online"} />
          </span>
        )}
      </div>

      <div className="mt-1.5 flex items-baseline gap-1">
        <span className="text-2xl font-semibold tabular">{fmt(v, 1)}</span>
        <span className="text-xs text-ink-2">kW</span>
      </div>

      <div className="relative mt-1 h-10 min-h-7 fit:h-auto fit:flex-1">
        <div className="absolute inset-0">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={m.history.map((y, i) => ({ i, y }))} margin={{ top: 4, right: 4, bottom: 2, left: 0 }}>
              <YAxis hide domain={standby ? [0, 1] : ["dataMin - 1", "dataMax + 1"]} />
              <Line
                dataKey="y"
                stroke={standby ? "var(--text-3)" : m.color}
                strokeWidth={2}
                strokeDasharray={standby ? "4 4" : undefined}
                dot={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="mt-2">
        <div className="h-1.5 overflow-hidden rounded-full bg-surface-2">
          <div
            className="h-full rounded-full transition-[width] duration-700"
            style={{ width: `${Math.min(100, load)}%`, background: standby ? "var(--text-3)" : m.color }}
          />
        </div>
        <div className="mt-1 truncate text-xs text-ink-2 tabular">
          {standby ? `Ready · ${m.rated} kW rated` : `${fmt(load, 0)}% of ${m.rated} kW rated`}
        </div>
      </div>
    </div>
  );
}

function ChillerCompare({ c1, c2 }: { c1: Meter; c2: Meter }) {
  const k1 = last(c1.history);
  const k2 = last(c2.history);
  const e1 = k1 / CHILLER_RT;
  const e2 = k2 / CHILLER_RT;
  const diff = ((e2 - e1) / e1) * 100;
  const [worse, better] = diff > 0 ? [c2, c1] : [c1, c2];
  const maxE = Math.max(e1, e2, 0.8);
  const rows: [Meter, number][] = [
    [c1, e1],
    [c2, e2],
  ];

  return (
    <div className="mt-3 shrink-0 rounded-xl bg-surface-2 p-3">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-sm">
        <span className="font-semibold">Chiller 1 vs Chiller 2, head to head</span>
        <span className="text-xs text-ink-2">same cooling load ({CHILLER_RT} RT each) · lower kW per RT is better</span>
      </div>
      <div className="mt-2 grid items-center gap-x-6 gap-y-2 md:grid-cols-[minmax(0,1fr)_minmax(0,18rem)]">
        <div className="space-y-1.5">
          {rows.map(([m, e]) => (
            <div key={m.id} className="grid grid-cols-[4.75rem_1fr_5rem] items-center gap-2 text-xs">
              <span className="text-ink-2">{m.name}</span>
              <div className="h-2.5 overflow-hidden rounded-full bg-surface">
                <div
                  className="h-full rounded-full transition-[width] duration-700"
                  style={{ width: `${(e / maxE) * 100}%`, background: m === worse ? "var(--s2)" : "var(--s1)" }}
                />
              </div>
              <span className="text-right font-semibold tabular">{e.toFixed(2)} kW/RT</span>
            </div>
          ))}
        </div>
        <p className="flex items-start gap-1.5 text-xs leading-snug text-ink-2">
          <TrendingUp className="mt-0.5 size-3.5 shrink-0 text-serious" />
          <span>
            <span className="font-semibold text-ink">{worse.name}</span> uses {fmt(Math.abs(diff), 0)}% more power than {better.name} for
            the same cooling ({fmt(Math.abs(k2 - k1), 0)} kW extra). Down 9% in 30 days: likely a fouled condenser. Clean it now to avoid early compressor wear.
          </span>
        </p>
      </div>
    </div>
  );
}
