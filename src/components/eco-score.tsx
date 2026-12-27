"use client";

import Link from "next/link";
import { ArrowRight, Leaf } from "lucide-react";

export function More({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="flex shrink-0 items-center gap-1 text-sm font-medium text-brand hover:underline">
      {children} <ArrowRight className="size-3.5" />
    </Link>
  );
}

export function EcoScore({ score, grade, parts, compact = false, wide = false }: { score: number; grade: string; parts: { label: string; score: number; detail: string }[]; compact?: boolean; wide?: boolean }) {
  return (
    <div className={`h-full rounded-2xl border border-line bg-surface p-4 ${wide ? "xl:grid xl:grid-cols-[auto_minmax(0,1fr)] xl:items-center xl:gap-5" : ""}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 text-sm text-ink-2">
            <Leaf className="size-4 text-good" /> Eco-friendly score
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-4xl font-semibold tracking-tight tabular">{score.toFixed(1)}</span>
            <span className="text-sm text-ink-2">/ 10</span>
            <span className="ml-1 rounded-full bg-brand-soft px-2 py-0.5 text-xs font-medium text-brand">{grade}</span>
          </div>
        </div>
        {!compact && !wide && <More href="/report">Report</More>}
      </div>
      <ul className={`mt-2 grid gap-1 ${wide ? "xl:mt-0" : ""}`}>
        {parts.map((p) => (
          <li key={p.label} className="grid grid-cols-[5.5rem_minmax(3rem,1fr)_2rem] items-center gap-2 text-xs" title={p.detail}>
            <span className="truncate text-ink-2">{p.label}</span>
            <span className="h-1.5 overflow-hidden rounded-full bg-surface-2">
              <span className="block h-full rounded-full bg-good" style={{ width: `${p.score * 10}%` }} />
            </span>
            <span className="text-right font-medium tabular">{p.score.toFixed(1)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

