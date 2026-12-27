"use client";

import { useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, type PieLabelRenderProps } from "recharts";

export type Slice = { label: string; value: number; color: string; note?: string };

const RAD = Math.PI / 180;
/** Percentage printed on the slice itself (big slices only), readable on any colour. */
function SliceLabel(p: PieLabelRenderProps) {
  const percent = Number(p.percent ?? 0);
  if (percent < 0.07) return null;
  const cx = Number(p.cx), cy = Number(p.cy), inner = Number(p.innerRadius), outer = Number(p.outerRadius), mid = Number(p.midAngle ?? 0);
  const r = inner + (outer - inner) / 2;
  return (
    <text
      x={cx + r * Math.cos(-mid * RAD)}
      y={cy + r * Math.sin(-mid * RAD)}
      textAnchor="middle"
      dominantBaseline="central"
      fill="#fff"
      stroke="rgba(0,0,0,0.45)"
      strokeWidth={3}
      paintOrder="stroke"
      style={{ fontSize: 15, fontWeight: 700, pointerEvents: "none" }}
    >
      {Math.round(percent * 100)}%
    </text>
  );
}

/**
 * Pie (donut) with a legend that always shows the percentage and the value,
 * so the chart is never read by colour alone. Hovering a slice or a legend row
 * highlights both.
 */
export function Donut({
  data,
  format,
  center,
  centerLabel,
  layout = "stack",
  size,
  notes = true,
}: {
  data: Slice[];
  format: (v: number) => string;
  center?: string;
  centerLabel?: string;
  layout?: "stack" | "side";
  size?: string;
  /** Show the small grey note under each legend item. */
  notes?: boolean;
}) {
  const [hover, setHover] = useState<number | null>(null);
  // In a card on large screens the pie grows to fill the free height (kept square
  // with container units); elsewhere it uses a fixed size.
  const fill = layout === "stack" && !size;
  const total = data.reduce((a, d) => a + d.value, 0);
  const pct = (v: number) => {
    const p = (v / total) * 100;
    return p > 0 && p < 1 ? "<1%" : `${Math.round(p)}%`;
  };

  return (
    <div className={`flex gap-4 ${layout === "side" ? "flex-col items-center sm:flex-row" : "flex-col items-center"} ${fill ? "fit:min-h-min fit:flex-1" : ""}`}>
      <div className={fill ? "flex w-full shrink-0 justify-center fit:min-h-48 fit:flex-1 fit:[container-type:size]" : "contents"}>
      <div className={`relative shrink-0 ${size ?? "aspect-square w-full max-w-60 fit:max-w-none fit:w-[min(100cqw,100cqh)]"}`}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="label"
              innerRadius="60%"
              outerRadius="100%"
              paddingAngle={data.length > 1 ? 1.5 : 0}
              stroke="var(--surface)"
              strokeWidth={2}
              startAngle={90}
              endAngle={-270}
              minAngle={3}
              label={SliceLabel}
              labelLine={false}
              isAnimationActive={false}
              onMouseEnter={(_, i) => setHover(i)}
              onMouseLeave={() => setHover(null)}
            >
              {data.map((d, i) => (
                <Cell key={d.label} fill={d.color} opacity={hover === null || hover === i ? 1 : 0.35} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div className="max-w-[58%]">
            <div className="text-2xl font-bold leading-tight tabular">{hover === null ? center ?? format(total) : pct(data[hover].value)}</div>
            <div className="truncate text-sm text-ink-2">{hover === null ? centerLabel ?? "total" : data[hover].label}</div>
          </div>
        </div>
      </div>
      </div>

      <ul className={`grid w-full min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-0.5 ${fill ? "shrink-0" : "flex-1"}`}>
        {data.map((d, i) => (
          <li
            key={d.label}
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
            title={d.note}
            className={`flex items-baseline gap-2 rounded-md px-2 py-0.5 text-xs transition-colors ${hover === i ? "bg-surface-2" : ""}`}
          >
            <span className="size-2.5 shrink-0 self-center rounded-[3px]" style={{ background: d.color }} />
            <span className="min-w-0 flex-1 truncate">
              <span className="font-medium text-ink">{d.label}</span>
              {notes && d.note ? <span className="text-ink-3"> · {d.note}</span> : null}
            </span>
            <span className="shrink-0 text-ink-2 tabular">{format(d.value)}</span>
            <span className="w-10 shrink-0 text-right font-bold text-ink tabular">{pct(d.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
