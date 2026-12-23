"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  ComposedChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CATEGORIES, NOW, fmt } from "@/lib/data";
import { ChartTooltip } from "./ui";

const axis = { stroke: "var(--border)", tickLine: false, axisLine: false } as const;
const cursor = { stroke: "var(--text-3)", strokeWidth: 1, strokeDasharray: "3 3" };

/** Today's load (actual + forecast) vs yesterday. Single kW axis. */
export function LoadCurve({
  data,
  height = 260,
}: {
  data: { label: string; actual: number | null; forecast: number | null; yesterday: number }[];
  height?: number | `${number}%`;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
        <defs>
          <linearGradient id="actualFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--s1)" stopOpacity={0.22} />
            <stop offset="100%" stopColor="var(--s1)" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--grid)" />
        <XAxis dataKey="label" {...axis} interval={3} minTickGap={8} />
        <YAxis {...axis} width={48} tickFormatter={(v) => fmt(v)} />
        <Tooltip
          cursor={cursor}
          content={<ChartTooltip unit=" kW" names={{ actual: "Today", forecast: "Forecast", yesterday: "Yesterday" }} />}
        />
        <ReferenceLine x={`${String(NOW.hour).padStart(2, "0")}:00`} stroke="var(--text-3)" strokeDasharray="2 3" label={{ value: "Now", position: "insideTopRight", fill: "var(--text-2)", fontSize: 11 }} />
        <Line dataKey="yesterday" stroke="var(--text-3)" strokeWidth={1.5} dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
        <Area dataKey="actual" stroke="var(--s1)" strokeWidth={2} fill="url(#actualFill)" dot={false} activeDot={{ r: 5, stroke: "var(--surface)", strokeWidth: 2 }} isAnimationActive={false} />
        <Line dataKey="forecast" stroke="var(--s1)" strokeWidth={2} strokeDasharray="5 4" dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

/** Stacked daily kWh by category. */
export function StackedDaily({
  data,
  height = 280,
}: {
  data: Record<string, number | string>[];
  height?: number | `${number}%`;
}) {
  const names = Object.fromEntries(CATEGORIES.map((c) => [c.key, c.label]));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 4, left: -8, bottom: 0 }} barCategoryGap="22%">
        <CartesianGrid vertical={false} stroke="var(--grid)" />
        <XAxis dataKey="label" {...axis} interval="preserveStartEnd" minTickGap={18} />
        <YAxis {...axis} width={52} tickFormatter={(v) => `${fmt(v / 1000, 0)}k`} />
        <Tooltip cursor={{ fill: "var(--surface-2)" }} content={<ChartTooltip unit=" kWh" names={names} total />} />
        {CATEGORIES.map((c, i) => (
          <Bar
            key={c.key}
            dataKey={c.key}
            stackId="a"
            fill={c.color}
            stroke="var(--surface)"
            strokeWidth={1}
            radius={i === CATEGORIES.length - 1 ? [4, 4, 0, 0] : 0}
            isAnimationActive={false}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Single-series area (e.g. water m³/h). */
export function SimpleArea({
  data,
  dataKey,
  unit,
  color = "var(--s1)",
  height = 220,
  xKey = "label",
}: {
  data: Record<string, unknown>[];
  dataKey: string;
  unit: string;
  color?: string;
  height?: number | `${number}%`;
  xKey?: string;
}) {
  const id = `fill-${dataKey}`;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.22} />
            <stop offset="100%" stopColor={color} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--grid)" />
        <XAxis dataKey={xKey} {...axis} interval="preserveStartEnd" minTickGap={16} />
        <YAxis {...axis} width={44} />
        <Tooltip cursor={cursor} content={<ChartTooltip unit={unit} names={{ [dataKey]: dataKey === "m3" ? "Water" : dataKey }} />} />
        <Area dataKey={dataKey} stroke={color} strokeWidth={2} fill={`url(#${id})`} dot={false} activeDot={{ r: 5, stroke: "var(--surface)", strokeWidth: 2 }} isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

/** Baseline vs actual by month – grouped bars, single kWh axis. */
export function BaselineBars({
  data,
  height = 280,
}: {
  data: { month: string; baseline: number; actual: number }[];
  height?: number | `${number}%`;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 4, left: -8, bottom: 0 }} barGap={2} barCategoryGap="24%">
        <CartesianGrid vertical={false} stroke="var(--grid)" />
        <XAxis dataKey="month" {...axis} />
        <YAxis {...axis} width={52} tickFormatter={(v) => `${fmt(v / 1000, 0)}k`} />
        <Tooltip cursor={{ fill: "var(--surface-2)" }} content={<ChartTooltip unit=" kWh" names={{ baseline: "Baseline (no system)", actual: "Actual" }} />} />
        <Bar dataKey="baseline" fill="var(--text-3)" fillOpacity={0.45} radius={[4, 4, 0, 0]} isAnimationActive={false} />
        <Bar dataKey="actual" fill="var(--s1)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Horizontal share bars in plain HTML (accessible, no legend needed: labels are direct). */
export function ShareBars({
  items,
  unit = "kWh",
}: {
  items: { label: string; value: number; color: string; sub?: string }[];
  unit?: string;
}) {
  const total = items.reduce((a, i) => a + i.value, 0);
  const max = Math.max(...items.map((i) => i.value));
  return (
    <ul className="flex flex-col gap-3 xl:gap-2.5">
      {items.map((i) => (
        <li key={i.label} title={`${i.label}: ${fmt(i.value)} ${unit}`}>
          <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
            <span className="flex min-w-0 items-start gap-2">
              <span className="mt-1.5 size-2.5 shrink-0 rounded-[3px]" style={{ background: i.color }} />
              <span className="leading-snug">{i.label}</span>
            </span>
            <span className="shrink-0 tabular text-ink-2">
              <span className="font-medium text-ink">{((i.value / total) * 100).toFixed(0)}%</span> · {fmt(i.value)} {unit}
            </span>
          </div>
          <div className="h-2 rounded-full bg-surface-2">
            <div className="h-2 rounded-full" style={{ width: `${(i.value / max) * 100}%`, background: i.color }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
