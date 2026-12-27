"use client";

import { AlertOctagon, AlertTriangle, ArrowDownRight, ArrowUpRight, CheckCircle2, Info } from "lucide-react";
import type { Severity } from "@/lib/data";

/**
 * Page wrapper. On desktop (xl+, 1280px) the page is exactly one screen tall: rows that
 * use `fit:flex-1 fit:min-h-0` share the leftover height, so nothing scrolls.
 * On phones it scrolls normally.
 */
export function Page({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`flex flex-col gap-4 fit:h-[max(calc(100dvh-6.25rem),34rem)] ${className}`}>{children}</div>;
}

/** Chart area: fixed height on phones, fills its card on desktop. */
export function ChartBox({ children, className = "", mobileHeight = "h-64" }: { children: React.ReactNode; className?: string; mobileHeight?: string }) {
  // Absolute inner box: the chart takes exactly the space it is given and never
  // pushes its parent taller (avoids feedback loops with ResizeObserver).
  return (
    <div className={`relative ${mobileHeight} min-h-0 fit:h-auto fit:min-h-[120px] fit:flex-1 ${className}`}>
      <div className="absolute inset-0">{children}</div>
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-xl font-semibold tracking-tight lg:text-[length:var(--h1-size)]">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-ink-2">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({
  title,
  subtitle,
  action,
  children,
  className = "",
  bodyClassName = "",
}: {
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={`flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-surface ${className}`}>
      {(title || action) && (
        <header className="flex shrink-0 items-start justify-between gap-3 px-4 pt-4 md:px-5">
          <div className="min-w-0">
            {title && <h2 className="text-base font-semibold">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-xs text-ink-2">{subtitle}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>
      )}
      <div className={`flex min-h-0 flex-1 flex-col p-4 md:px-5 fit:overflow-y-auto ${bodyClassName}`}>{children}</div>
    </section>
  );
}

/** Stat tile: label, hero number, unit, delta (with direction icon, not colour alone). */
export function Kpi({
  label,
  value,
  unit,
  delta,
  deltaLabel,
  goodWhen = "down",
  icon: Icon,
  note,
  tone = "var(--brand)",
}: {
  label: string;
  value: string;
  unit?: string;
  delta?: number;
  deltaLabel?: string;
  goodWhen?: "up" | "down";
  /** Colour of the icon badge. */
  tone?: string;
  note?: string;
  icon?: React.ComponentType<{ className?: string }>;
}) {
  const isGood = delta === undefined ? undefined : goodWhen === "down" ? delta <= 0 : delta >= 0;
  const Arrow = delta !== undefined && delta > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-start justify-between gap-2 text-sm text-ink-2">
        <span className="leading-snug">{label}</span>
        {Icon && (
          <span
            aria-hidden
            className="grid size-9 shrink-0 place-items-center rounded-xl"
            style={{ background: `color-mix(in srgb, ${tone} 14%, transparent)`, color: tone }}
          >
            <Icon className="size-[18px]" />
          </span>
        )}
      </div>
      <div className="mt-2 flex items-baseline gap-1">
        <span className="text-2xl font-semibold tracking-tight tabular md:text-[length:var(--kpi-size)]">{value}</span>
        {unit && <span className="text-sm text-ink-2">{unit}</span>}
      </div>
      {delta !== undefined && (
        <div className="mt-1.5 flex flex-wrap items-center gap-x-1 text-xs">
          <span
            className={`inline-flex items-center gap-0.5 font-medium tabular ${isGood ? "text-good-text" : "text-critical"}`}
          >
            <Arrow className="size-3.5" />
            {Math.abs(delta).toFixed(1)}%
          </span>
          <span className="text-ink-3">{deltaLabel}</span>
        </div>
      )}
      {note && <div className="mt-1.5 text-xs text-ink-3">{note}</div>}
    </div>
  );
}

const SEVERITY = {
  critical: { label: "Critical", icon: AlertOctagon, color: "var(--critical)" },
  serious: { label: "Serious", icon: AlertTriangle, color: "var(--serious)" },
  warning: { label: "Warning", icon: AlertTriangle, color: "var(--warning)" },
  info: { label: "Info", icon: Info, color: "var(--brand)" },
} as const;

export function SeverityBadge({ severity }: { severity: Severity }) {
  const s = SEVERITY[severity];
  const Icon = s.icon;
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5 text-xs font-medium text-ink">
      <Icon className="size-3.5" style={{ color: s.color }} />
      {s.label}
    </span>
  );
}

export function StatusPill({ status }: { status: "online" | "offline" | "warning" | string }) {
  const map: Record<string, { color: string; icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>; label: string }> = {
    online: { color: "var(--good)", icon: CheckCircle2, label: "Online" },
    warning: { color: "var(--warning)", icon: AlertTriangle, label: "Check" },
    offline: { color: "var(--critical)", icon: AlertOctagon, label: "Offline" },
  };
  const s = map[status] ?? map.online;
  const Icon = s.icon;
  return (
    <span className="inline-flex items-center gap-1 text-xs text-ink">
      <Icon className="size-3.5" style={{ color: s.color }} />
      {s.label}
    </span>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  ariaLabel: string;
}) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className="inline-flex rounded-lg border border-line bg-surface-2 p-0.5 text-xs">
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`whitespace-nowrap rounded-md px-2.5 py-1.5 font-medium transition-colors ${
            value === o.value ? "bg-surface text-ink shadow-sm" : "text-ink-2 hover:text-ink"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Legend({ items }: { items: { label: string; color: string; dashed?: boolean; line?: boolean }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-ink-2">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          {i.line ? (
            <svg width="16" height="8" aria-hidden>
              <line x1="0" y1="4" x2="16" y2="4" stroke={i.color} strokeWidth="2" strokeDasharray={i.dashed ? "4 3" : undefined} />
            </svg>
          ) : (
            <span className="size-2.5 rounded-[3px]" style={{ background: i.color }} />
          )}
          {i.label}
        </li>
      ))}
    </ul>
  );
}

type TooltipEntry = { name?: string | number; value?: unknown; color?: string; dataKey?: unknown; payload?: Record<string, unknown> };

/** Recharts custom tooltip: text in text inks, colour only on the swatch. */
export function ChartTooltip({
  active,
  payload,
  label,
  unit = "",
  names = {},
  total,
}: {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: string | number;
  unit?: string;
  names?: Record<string, string>;
  total?: boolean;
}) {
  if (!active || !payload?.length) return null;
  const rows = payload.filter((p) => p.value !== null && p.value !== undefined);
  if (!rows.length) return null;
  const sum = rows.reduce((a, p) => a + Number(p.value), 0);
  return (
    <div className="min-w-40 rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-lg">
      <div className="mb-1 font-medium text-ink">{label}</div>
      <ul className="flex flex-col gap-0.5">
        {[...rows].reverse().map((p) => (
          <li key={String(p.dataKey)} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-ink-2">
              <span className="size-2 rounded-[2px]" style={{ background: p.color }} />
              {names[String(p.dataKey)] ?? p.name}
            </span>
            <span className="font-medium text-ink tabular">
              {Number(p.value).toLocaleString("en-SG", { maximumFractionDigits: 1 })}
              {unit}
            </span>
          </li>
        ))}
      </ul>
      {total && rows.length > 1 && (
        <div className="mt-1 flex justify-between border-t border-line pt-1 font-medium text-ink">
          <span>Total</span>
          <span className="tabular">
            {sum.toLocaleString("en-SG", { maximumFractionDigits: 0 })}
            {unit}
          </span>
        </div>
      )}
    </div>
  );
}

export function Button({
  children,
  variant = "secondary",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" }) {
  const styles = {
    primary: "bg-brand text-white hover:opacity-90",
    secondary: "border border-line bg-surface text-ink hover:bg-surface-2",
    ghost: "text-ink-2 hover:bg-surface-2 hover:text-ink",
  }[variant];
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition disabled:opacity-50 ${styles} ${className}`}
    >
      {children}
    </button>
  );
}

/** Toggle between chart and accessible table view. */
export function ViewToggle({ value, onChange }: { value: "chart" | "table"; onChange: (v: "chart" | "table") => void }) {
  return (
    <Segmented
      ariaLabel="View"
      value={value}
      onChange={onChange}
      options={[
        { value: "chart", label: "Chart" },
        { value: "table", label: "Table" },
      ]}
    />
  );
}

export function DataTable({
  columns,
  rows,
}: {
  columns: { key: string; label: string; align?: "left" | "right" }[];
  rows: Record<string, React.ReactNode>[];
}) {
  return (
    <div className="max-h-80 overflow-auto fit:max-h-none fit:min-h-0 fit:flex-1">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-surface text-xs text-ink-2">
          <tr>
            {columns.map((c) => (
              <th key={c.key} className={`border-b border-line py-2 pr-3 font-medium ${c.align === "right" ? "text-right" : "text-left"}`}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-line last:border-0">
              {columns.map((c) => (
                <td key={c.key} className={`py-2 pr-3 tabular ${c.align === "right" ? "text-right" : ""}`}>
                  {r[c.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
