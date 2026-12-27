"use client";

import { AlertTriangle, CheckCircle2, Droplets, Factory, Flag, Printer, Recycle, Zap } from "lucide-react";
import { Button, Page, PageHeader } from "@/components/ui";
import { useApp } from "@/components/providers";
import { HOTEL, fmt, money } from "@/lib/data";
import { BASE_YEAR, ENERGY, GOAL_YEAR, GUEST_NIGHTS, PERIOD, REPORT_YEAR, WATER, summarize, type GreenGoal } from "@/lib/v3";

const val = (g: GreenGoal, v: number) => `${fmt(v, g.dp)}${g.unit === "%" ? "%" : ` ${g.unit}`}`;

function Status({ g }: { g: GreenGoal }) {
  const done = g.progress >= 100;
  return g.onTrack ? (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--good)_14%,transparent)] px-2 py-0.5 text-xs font-semibold text-good-text">
      <CheckCircle2 className="size-3.5" /> {done ? "Goal met" : g.progress > g.expected + 10 ? "Ahead" : "On track"}
    </span>
  ) : (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--warning)_22%,transparent)] px-2 py-0.5 text-xs font-semibold text-ink">
      <AlertTriangle className="size-3.5" /> Behind
    </span>
  );
}

/** What closing the gap to the 2030 goal is worth per month, at this month's guest numbers. */
function useWorth(g: GreenGoal) {
  const { settings: st } = useApp();
  const gap = Math.max(0, g.targetN < g.base ? g.nowN - g.targetN : g.targetN - g.nowN);
  const nights = (GUEST_NIGHTS * 30) / PERIOD.days;
  const load = (ENERGY.load * 30) / PERIOD.days;
  switch (g.short) {
    case "Energy per guest night":
      return { money: gap * nights * st.tariff, co2: (gap * nights * st.emissionFactor) / 1000, what: `${fmt((gap * nights) / 1000, 1)} MWh less electricity` };
    case "Solar share of electricity":
      return { money: (gap / 100) * load * st.tariff, co2: ((gap / 100) * load * st.emissionFactor) / 1000, what: `${fmt(((gap / 100) * load) / 1000, 1)} MWh more solar (about ${fmt((gap / 100) * 120 / (ENERGY.solarShare / 100), 0)} kWp more panels)` };
    case "Water per guest night":
      return { money: (gap / 1000) * nights * st.waterTariff, co2: ((gap / 1000) * nights * st.waterEmission) / 1000, what: `${fmt((gap / 1000) * nights)} m³ less water` };
    default:
      return { money: (gap / 1000) * nights * st.wasteCostPerTonne, co2: (gap * nights * st.wasteEmission) / 1000, what: `${fmt((gap * nights) / 1000, 1)} t less waste for disposal` };
  }
}

function Goal({ g }: { g: GreenGoal }) {
  const lower = g.targetN < g.base;
  const gap = lower ? g.nowN - g.targetN : g.targetN - g.nowN;
  const worth = useWorth(g);
  const next = g.milestones.find((m) => !m.met);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-semibold leading-snug">{g.short}</h3>
          <p className="text-xs text-ink-2">{g.goal}</p>
        </div>
        <Status g={g} />
      </div>

      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-sm">
        <span>
          Now <b className="text-lg tabular">{val(g, g.nowN)}</b>
        </span>
        <span className="text-ink-2">
          {GOAL_YEAR} goal <b className="text-ink tabular">{val(g, g.targetN)}</b>
        </span>
        <span className="text-xs text-ink-3">
          {BASE_YEAR}: {val(g, g.base)}
        </span>
      </div>

      {/* Progress to 100%, with where the hotel should be by now */}
      <div>
        <div className="relative h-3 rounded-full bg-surface-2">
          <div className={`h-full rounded-full ${g.onTrack ? "bg-good" : "bg-warning"}`} style={{ width: `${Math.max(2, g.progress)}%` }} />
          <div className="absolute -top-1 -bottom-1 w-0.5 rounded bg-ink" style={{ left: `${g.expected}%` }} title={`${REPORT_YEAR} milestone`} />
        </div>
        <div className="mt-1 flex justify-between text-xs text-ink-2">
          <span>
            <b className="text-ink tabular">{g.progress}%</b> of the way to 100%
          </span>
          <span className="tabular">
            ▏{REPORT_YEAR} milestone: {g.expected}%
          </span>
        </div>
      </div>

      <p className="text-sm">
        {g.progress >= 100 ? (
          <>Goal reached. Keep it there to {GOAL_YEAR}.</>
        ) : (
          <>
            <b>To hit 100%:</b> {lower ? "cut" : "raise"} by {val(g, gap)} ({Math.round((gap / g.nowN) * 100)}%)
            {next && !g.onTrack ? (
              <>
                ; reach <b>{val(g, next.value)}</b> by end of {next.year} to get back on track.
              </>
            ) : (
              <> by {GOAL_YEAR}.</>
            )}
          </>
        )}
      </p>

      <ol className="grid grid-cols-5 gap-1" aria-label="Milestones">
        {g.milestones.map((m) => {
          const isNext = m === next;
          return (
            <li
              key={m.year}
              className={`rounded-lg border px-1.5 py-1 text-center ${m.met ? "border-transparent bg-[color-mix(in_srgb,var(--good)_12%,transparent)]" : isNext ? "border-warning bg-[color-mix(in_srgb,var(--warning)_12%,transparent)]" : "border-line"}`}
            >
              <div className="flex items-center justify-center gap-1 text-xs font-semibold">
                {m.met ? <CheckCircle2 className="size-3 text-good-text" /> : isNext ? <Flag className="size-3" /> : null}
                {m.year}
              </div>
              <div className="text-sm font-semibold tabular">{fmt(m.value, g.dp)}</div>
              <div className="text-[11px] text-ink-3 tabular">{m.pct}%</div>
            </li>
          );
        })}
      </ol>
      {g.progress < 100 && (
        <div className="rounded-xl bg-surface-2 p-3 text-sm">
          <div className="text-xs font-medium text-ink-2">Hitting 100% is worth, every month</div>
          <div className="mt-0.5 flex flex-wrap items-baseline gap-x-3">
            <span className="text-xl font-bold tabular">{money(worth.money)}</span>
            <span className="font-semibold tabular">{worth.co2 < 1 ? `${fmt(worth.co2 * 1000)} kg` : `${fmt(worth.co2, 1)} t`} CO₂e less</span>
          </div>
          <div className="text-xs text-ink-2">{worth.what}</div>
        </div>
      )}
      <p className="text-xs text-ink-3">Singapore Green Plan: {g.national}</p>
    </div>
  );
}

function Area({
  title,
  icon: Icon,
  tone,
  goals,
  className = "",
  children,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: string;
  goals: GreenGoal[];
  className?: string;
  children?: React.ReactNode;
}) {
  const ok = goals.every((g) => g.onTrack);
  return (
    <section className={`flex min-w-0 flex-col gap-3 rounded-2xl border border-line bg-surface p-4 fit:min-h-0 fit:overflow-y-auto print:break-inside-avoid ${className}`}>
      <header className="flex items-center gap-2">
        <span className="grid size-8 place-items-center rounded-lg" style={{ background: `color-mix(in srgb, ${tone} 14%, transparent)`, color: tone }}>
          <Icon className="size-[18px]" />
        </span>
        <h2 className="text-lg font-semibold">{title}</h2>
        <span className={`ml-auto text-sm font-semibold ${ok ? "text-good-text" : ""}`}>{ok ? "Complies with plan" : "Not yet on track"}</span>
      </header>
      <div className={`grid gap-4 ${goals.length > 1 ? "sm:grid-cols-2 print:grid-cols-2" : ""}`}>
        {goals.map((g, i) => (
          <div key={g.goal} className={i > 0 ? "border-t border-line pt-3 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0 print:border-l print:border-t-0 print:pl-4 print:pt-0" : ""}>
            <Goal g={g} />
          </div>
        ))}
      </div>
      {children}
    </section>
  );
}

function Facts({ items }: { items: { k: string; v: string }[] }) {
  return (
    <div className="mt-auto grid grid-cols-3 gap-1.5 border-t border-line pt-3">
      {items.map((x) => (
        <div key={x.k} className="rounded-lg bg-surface-2 px-2 py-1.5">
          <div className="text-[11px] leading-tight text-ink-2">{x.k}</div>
          <div className="text-sm font-semibold tabular">{x.v}</div>
        </div>
      ))}
    </div>
  );
}

export default function ReportPage() {
  const { settings } = useApp();
  const s = summarize(settings);
  const by = (a: GreenGoal["area"]) => s.GREEN_PLAN.filter((g) => g.area === a);
  const onTrack = s.GREEN_PLAN.filter((g) => g.onTrack).length;
  const behind = s.GREEN_PLAN.filter((g) => !g.onTrack);
  const carbon = by("Carbon")[0];

  return (
    <Page className="report-print fit:min-h-[44rem] print:h-auto print:gap-3">
      <PageHeader
        title="Green Plan 2030 report"
        subtitle={`${HOTEL.name} · ${PERIOD.label} · are energy, water and waste on track for the Singapore Green Plan 2030?`}
        actions={
          <Button onClick={() => window.print()} className="whitespace-nowrap print:hidden">
            <Printer className="size-4" /> Print or save as PDF
          </Button>
        }
      />

      {/* Verdict */}
      <section className="grid shrink-0 gap-3 rounded-2xl border border-line bg-surface p-4 xl:grid-cols-[auto_minmax(0,1fr)_auto] xl:items-center xl:gap-6 print:grid-cols-[auto_minmax(0,1fr)_auto] print:items-center print:gap-6">
        <div className="flex items-baseline gap-1.5">
          <span className="text-4xl font-bold tabular">{onTrack}</span>
          <span className="text-lg text-ink-2">of {s.GREEN_PLAN.length} goals on track</span>
        </div>
        <div className="text-sm">
          {behind.length === 0 ? (
            <span className="flex items-center gap-1.5 font-medium text-good-text">
              <CheckCircle2 className="size-4" /> Every goal is at or ahead of its {REPORT_YEAR} milestone.
            </span>
          ) : (
            <span className="flex items-start gap-1.5">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <span>
                <b>Behind:</b> {behind.map((g) => `${g.short.toLowerCase()} (${g.progress}% vs ${g.expected}% milestone)`).join(", ")}.
              </span>
            </span>
          )}
          <span className="mt-0.5 block text-xs text-ink-2">
            On track = at or ahead of a straight line from the {BASE_YEAR} baseline (0%) to the {GOAL_YEAR} goal (100%). By end of {REPORT_YEAR} that is {carbon.expected}%.
          </span>
        </div>
        <div className="flex items-center gap-3 rounded-xl bg-surface-2 px-3 py-2 text-sm">
          <Factory className="size-5 shrink-0 text-ink-2" />
          <div>
            <div className="flex items-center gap-2 font-semibold">
              Carbon <Status g={carbon} />
            </div>
            <div className="text-xs text-ink-2 tabular">
              {val(carbon, carbon.nowN)} → {val(carbon, carbon.targetN)} per guest night · {carbon.progress}%
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2 3xl:grid-cols-4 fit:3xl:min-h-0 fit:3xl:flex-1 fit:3xl:grid-rows-1 print:grid-cols-4">
        <Area title="Energy" icon={Zap} tone="var(--s1)" goals={by("Energy")} className="md:col-span-2">
          <Facts
            items={[
              { k: "Electricity used", v: `${fmt(ENERGY.load / 1000, 1)} MWh` },
              { k: "From rooftop solar", v: `${fmt(ENERGY.solar / 1000, 1)} MWh` },
              { k: "Electricity bill", v: money(s.cost.electricity) },
            ]}
          />
        </Area>
        <Area title="Water" icon={Droplets} tone="var(--s3)" goals={by("Water")}>
          <Facts
            items={[
              { k: "Water used", v: `${fmt(WATER.metered)} m³` },
              { k: "Lost to leaks", v: `${fmt(WATER.wasted)} m³` },
              { k: "Water bill", v: money(s.cost.water) },
            ]}
          />
        </Area>
        <Area title="Waste" icon={Recycle} tone="var(--s5)" goals={by("Waste")}>
          <Facts
            items={[
              { k: "Waste total", v: `${fmt(s.wasteTotal / 1000, 1)} t` },
              { k: "Recycled or diverted", v: `${Math.round(s.recycleRate)}%` },
              { k: "Sent for disposal", v: `${fmt(s.disposed / 1000, 1)} t` },
            ]}
          />
        </Area>
      </div>

      <p className="shrink-0 text-xs text-ink-3">
        Hotel goals are set in line with the Green Plan 2030 pillars (Energy Reset, Sustainable Living, Green Economy); the plan sets national targets, not legal limits for hotels. Eco-friendly score this month: {s.ecoScore}/10 ({s.ecoGrade}).
      </p>
    </Page>
  );
}
