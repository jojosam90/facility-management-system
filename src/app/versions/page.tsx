"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check, GitCompareArrows, Leaf, Maximize2, MessageSquareQuote, Trash2, X } from "lucide-react";
import { APP_NAME, COVERAGE_AFTER_PHASE1, COVERAGE_NOW, PHASE1_COST, VERSIONS } from "@/lib/v2";

type Tab = "v1" | "v2" | "v3" | "c12" | "c23";
type Shot = { src: string; title: string };
type Change = { area: string; comment: string; before: string[]; after: string[]; from: Shot; to: Shot; href: string };

const shot = (v: 1 | 2 | 3, file: string, title: string): Shot => ({ src: `/versions/v${v}/${file}.jpg`, title });

const SHOTS: Record<"v1" | "v2" | "v3", Shot[]> = {
  v1: [
    shot(1, "login", "Log in"),
    shot(1, "overview", "Overview"),
    shot(1, "live", "Live monitor"),
    shot(1, "rooms", "Rooms & floors"),
    shot(1, "water", "Water"),
    shot(1, "analysis", "Consumption"),
    shot(1, "workflows", "AI workflow (IF / ELSE builder)"),
    shot(1, "devices", "Devices"),
  ],
  v2: [
    shot(2, "login", "Log in"),
    shot(2, "overview", "Overview"),
    shot(2, "live", "Live monitor"),
    shot(2, "water", "Water"),
    shot(2, "energy-mix", "Energy mix"),
    shot(2, "metering", "Metering coverage"),
    shot(2, "agent", "AI agent"),
    shot(2, "dictionary", "Data dictionary"),
  ],
  v3: [
    shot(3, "login", "Log in"),
    shot(3, "overview", "Sustainability overview"),
    shot(3, "energy", "Energy & carbon"),
    shot(3, "water", "Water"),
    shot(3, "waste", "Waste (new)"),
    shot(3, "guests", "Guests & visitors (new)"),
    shot(3, "report", "Green Plan report (new)"),
    shot(3, "settings", "Settings & definitions"),
  ],
};

/** Version 1.0 → 2.0: the reviewer's comments. */
const CHANGES_12: Change[] = [
  {
    area: "Load profile & sub-metering",
    comment: "Incomplete load profile. Break down HVAC, lighting, kitchen and guest rooms; define Phase 1 minimum sub-metering and flag blind spots.",
    before: ["One total load line on the Overview", "No view of what is not metered"],
    after: [
      "Overview load profile by asset, with unmetered load hatched as “blind spot”",
      `Metering coverage page: ${COVERAGE_NOW}% measured today`,
      `Phase 1 plan: 4 meter packages, S$${PHASE1_COST.toLocaleString("en-SG")}, coverage to ${COVERAGE_AFTER_PHASE1}%`,
    ],
    from: shot(1, "overview", "Overview"),
    to: shot(2, "metering", "Metering coverage"),
    href: "/v2/metering",
  },
  {
    area: "Water tracking",
    comment: "No water charges or leak / wastage detection, or how leaks are fixed and water saved. Future-proof the schema for multi-utility.",
    before: ["Usage chart and one night-flow number"],
    after: ["Water bill split into its 3 charges", "Leak tracker from detection to fix, with water lost and saved", "One data format for all utilities"],
    from: shot(1, "water", "Water"),
    to: shot(2, "water", "Water"),
    href: "/v2/water",
  },
  {
    area: "Solar, battery & backup power",
    comment: "No e-green integrations. Confirm Phase 1 scope (grid only vs full mix) and map inverter / API support.",
    before: ["Grid electricity only"],
    after: ["Energy mix page: grid, solar, battery, generator", "Grid-only vs full-mix scope switch", "Inverter and API integration map"],
    from: shot(1, "overview", "Overview"),
    to: shot(2, "energy-mix", "Energy mix"),
    href: "/v2/energy-mix",
  },
  {
    area: "Real-time & latency targets",
    comment: "Set latency SLAs: low latency for alerts, daily / monthly batching for finance. Catch spikes and early equipment wear.",
    before: ["“Live” badge with no stated refresh target"],
    after: ["Data freshness vs target for each data stream", "Chiller efficiency loss flagged early"],
    from: shot(1, "live", "Live monitor"),
    to: shot(2, "live", "Live monitor"),
    href: "/v2/live",
  },
  {
    area: "Occupancy cost metric",
    comment: "Lock the formula (utility cost ÷ occupied room nights) and confirm PMS integration.",
    before: ["kWh per occupied room only"],
    after: ["Utility cost per occupied room night KPI", "PMS connection and last sync shown"],
    from: shot(1, "overview", "Overview"),
    to: shot(2, "overview", "Overview"),
    href: "/v2",
  },
  {
    area: "“Live” and “Rooms” definitions",
    comment: "Hard blockers. Needs a shared data dictionary with customer sign-off.",
    before: ["No written definitions"],
    after: ["Data dictionary: 8 terms with owner and status", "“Live” and “Rooms” marked as blockers", "Sign off in the app or export to CSV"],
    from: shot(1, "rooms", "Rooms & floors"),
    to: shot(2, "dictionary", "Data dictionary"),
    href: "/v2/dictionary",
  },
  {
    area: "AI: workflows → agent",
    comment: "Hard-coded workflows are too complex. Agent with guardrails, human approval, audit log and fallback rules.",
    before: ["IF / ELSE workflow builder"],
    after: ["Goals with guardrails", "Approval queue for high-impact changes", "Audit log with Undo, and fallback rules"],
    from: shot(1, "workflows", "AI workflow"),
    to: shot(2, "agent", "AI agent"),
    href: "/v2/agent",
  },
];

/** Version 2.0 → 3.0: management feedback, simplified around pie charts and the Green Plan 2030. */
const CHANGES_23: Change[] = [
  {
    area: "Overview: pie charts and an eco score",
    comment: "Load profile as pie charts: how many percent water, electricity, CO₂. Eco-friendly score out of 10.",
    before: ["Line and bar charts for kW and kWh", "No single sustainability score"],
    after: [
      "4 pie charts: where the money goes, carbon footprint, water, waste",
      "Each slice shows % and S$ (or m³, kg, tonnes)",
      "Eco-friendly score out of 10, from energy, solar, water, leaks and waste",
      "Management insights: 4 plain-language takeaways (biggest cost, weakest score, leak cost, Green Plan progress)",
    ],
    from: shot(2, "overview", "Overview"),
    to: shot(3, "overview", "Sustainability overview"),
    href: "/",
  },
  {
    area: "Cost per guest",
    comment: "Cost per guest: define it. Total energy and cost per guest.",
    before: ["Cost per occupied room night only"],
    after: [
      "Cost per guest night = (electricity + water + waste cost) ÷ guest nights",
      "Definition shown on the page and in Settings",
      "Cost per room night kept for finance",
    ],
    from: shot(2, "overview", "Overview"),
    to: shot(3, "guests", "Guests & visitors"),
    href: "/guests",
  },
  {
    area: "Carbon credits and solar credit",
    comment: "Water saving and consumption: how to relate to carbon credit. Solar panel credit.",
    before: ["CO₂ shown as kg only"],
    after: [
      "Carbon footprint and carbon avoided, valued at the Singapore carbon tax price",
      "Solar earns Renewable Energy Certificates (1 per MWh)",
      "Honest note: the hotel is below the carbon tax threshold, so this is a shadow value",
    ],
    from: shot(2, "energy-mix", "Energy mix"),
    to: shot(3, "energy", "Energy & carbon"),
    href: "/energy",
  },
  {
    area: "Water: used, wasted, saved",
    comment: "Pie chart: water saved, used, wastage, making up the total. Total water cost; how much is saved.",
    before: ["Several water charts and a detailed leak pipeline"],
    after: [
      "One pie: used vs wasted by leaks vs saved by repairs, in m³ and S$",
      "Management insights: leak cost per month, litres per guest vs the Green Plan goal, money saved by repairs",
      "Money saved, and government co-funding (PUB Water Efficiency Fund)",
    ],
    from: shot(2, "water", "Water"),
    to: shot(3, "water", "Water"),
    href: "/water",
  },
  {
    area: "Waste: PVC, e-plastic, recyclable or not",
    comment: "PVC / e-plastic, synthetic compounds: which can be recycled and which cannot. Pie chart. API integration low priority.",
    before: ["No waste tracking"],
    after: [
      "New Waste page: pie of recyclable, food waste, e-waste, not recyclable",
      "Streams incl. PVC and composite / synthetic plastics",
      "Simple form to enter figures; contractor link later",
    ],
    from: shot(2, "overview", "Overview"),
    to: shot(3, "waste", "Waste"),
    href: "/waste",
  },
  {
    area: "Occupancy: persons, in and out, visitors",
    comment: "Track check-ins and persons per room; detect people in and out. Declare number of visitors.",
    before: ["Rooms occupied or vacant only"],
    after: [
      "Guests staying and guests per room from the PMS",
      "Live room occupancy: a people-counter at each room door vs guests booked in the PMS, flagging extra people (click a room for its door log and usage)",
      "Declare visitors form for restaurant, events, meetings and spa",
    ],
    from: shot(1, "rooms", "Rooms & floors"),
    to: shot(3, "guests", "Guests & visitors"),
    href: "/guests",
  },
  {
    area: "Report for management",
    comment: "A report to gauge progress in saving water and the environment.",
    before: ["Detailed operational reports"],
    after: [
      "One-page Green Plan 2030 report: energy, water and waste each on track or behind",
      "How far to 100% of each 2030 goal, yearly milestones to 2030, and what hitting 100% is worth each month",
      "Prints on one landscape A4 page",
    ],
    from: shot(2, "overview", "Overview"),
    to: shot(3, "report", "Green Plan report"),
    href: "/report",
  },
];

const REMOVED_IN_3 = ["Live monitor detail", "Rooms floor plan", "Consumption heatmap", "Metering coverage page", "Integrations table", "AI agent", "Devices", "Data dictionary page (definitions now in Settings)"];

function Thumb({ shot, tag, onOpen }: { shot: Shot; tag?: string; onOpen: (s: Shot) => void }) {
  return (
    <button onClick={() => onOpen(shot)} className="group relative block w-full overflow-hidden rounded-xl border border-line bg-surface-2 text-left">
      <Image src={shot.src} alt={shot.title} width={1600} height={900} sizes="(min-width: 1024px) 33vw, 100vw" className="aspect-[16/9] w-full object-cover object-top" />
      {tag && <span className="absolute left-2 top-2 rounded-md bg-black/70 px-2 py-0.5 text-xs font-medium text-white">{tag}</span>}
      <span className="absolute right-2 top-2 grid size-7 place-items-center rounded-md bg-black/60 text-white opacity-0 transition group-hover:opacity-100">
        <Maximize2 className="size-4" />
      </span>
    </button>
  );
}

function ChangeList({ changes, from, to, onOpen }: { changes: Change[]; from: string; to: string; onOpen: (s: Shot) => void }) {
  return (
    <ol className="mt-6 grid gap-4">
      {changes.map((c, i) => (
        <li key={c.area} className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold">
                {i + 1}. {c.area}
              </h2>
              <p className="mt-1 flex items-start gap-1.5 text-sm text-ink-2">
                <MessageSquareQuote className="mt-0.5 size-4 shrink-0" /> {c.comment}
              </p>
            </div>
            <Link href={c.href} className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-brand hover:underline">
              Open in version {to} <ArrowRight className="size-4" />
            </Link>
          </div>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <div>
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-3">Before · version {from}</div>
              <Thumb shot={c.from} tag={c.from.title} onOpen={onOpen} />
              <ul className="mt-3 grid gap-1 text-sm text-ink-2">
                {c.before.map((b) => (
                  <li key={b} className="flex items-start gap-2">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-ink-3" /> {b}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-brand">After · version {to}</div>
              <Thumb shot={c.to} tag={c.to.title} onOpen={onOpen} />
              <ul className="mt-3 grid gap-1 text-sm">
                {c.after.map((a) => (
                  <li key={a} className="flex items-start gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-good" /> {a}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}

export default function VersionsPage() {
  const [tab, setTab] = useState<Tab>("c23");
  const [open, setOpen] = useState<Shot | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const tabs: { value: Tab; label: string; sub: string; compare?: boolean }[] = [
    ...VERSIONS.map((v) => ({ value: `v${v.id[0]}` as Tab, label: `Version ${v.id}`, sub: `${v.released} · ${v.sub}` })),
    { value: "c12", label: "Compare 1.0 → 2.0", sub: "Reviewer comments", compare: true },
    { value: "c23", label: "Compare 2.0 → 3.0", sub: "Management feedback", compare: true },
  ];
  const DESC: Record<"v1" | "v2" | "v3", string> = {
    v1: "EnergyLens: electricity and water monitoring with an IF / ELSE workflow builder.",
    v2: "Answers the reviewer: metering coverage, energy mix, leak tracking, data dictionary and a guarded AI agent.",
    v3: "Simple management view aligned to the Singapore Green Plan 2030: pie charts, eco score, cost per guest, waste, visitors and a one-page report.",
  };
  const versionTab = tab === "v1" || tab === "v2" || tab === "v3" ? tab : null;
  const vInfo = versionTab ? VERSIONS[Number(versionTab[1]) - 1] : null;

  return (
    <div className="min-h-dvh bg-bg">
      <header className="sticky top-0 z-20 border-b border-line bg-surface/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-xl bg-[linear-gradient(135deg,#1b64be,#00a58e)] text-white">
              <Leaf className="size-5" />
            </span>
            <div>
              <div className="text-sm font-semibold leading-tight">{APP_NAME}</div>
              <div className="text-xs text-ink-2">Release notes</div>
            </div>
          </div>
          <Link href="/login" className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-sm font-medium hover:bg-surface-2">
            <ArrowLeft className="size-4" /> Back to log in
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Three versions, side by side</h1>
        <p className="mt-1 max-w-3xl text-ink-2">
          See each version, or compare what changed and why. Click a screenshot to enlarge it. Every version can also be used live from the log-in page.
        </p>

        <div role="tablist" aria-label="Versions" className="mt-5 grid gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {tabs.map((t) => (
            <button
              key={t.value}
              role="tab"
              aria-selected={tab === t.value}
              onClick={() => setTab(t.value)}
              className={`rounded-xl border px-4 py-3 text-left transition ${tab === t.value ? "border-brand bg-brand-soft" : "border-line bg-surface hover:bg-surface-2"}`}
            >
              <span className="flex items-center gap-2 text-base font-semibold">
                {t.compare && <GitCompareArrows className="size-4" />}
                {t.label}
              </span>
              <span className="block text-xs text-ink-2">{t.sub}</span>
            </button>
          ))}
        </div>

        {tab === "c12" && <ChangeList changes={CHANGES_12} from="1.0" to="2.0" onOpen={setOpen} />}

        {tab === "c23" && (
          <>
            <ChangeList changes={CHANGES_23} from="2.0" to="3.0" onOpen={setOpen} />
            <section className="mt-4 rounded-2xl border border-line bg-surface p-4 sm:p-5">
              <h2 className="flex items-center gap-2 text-lg font-semibold">
                <Trash2 className="size-5 text-ink-3" /> Removed to keep version 3.0 simple
              </h2>
              <p className="mt-1 text-sm text-ink-2">Still available in version 2.0 for the engineering team.</p>
              <ul className="mt-3 flex flex-wrap gap-2">
                {REMOVED_IN_3.map((r) => (
                  <li key={r} className="rounded-full bg-surface-2 px-3 py-1 text-sm text-ink-2">
                    {r}
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}

        {versionTab && vInfo && (
          <>
            <p className="mt-6 text-sm text-ink-2">
              <span className="font-semibold text-ink">
                Version {vInfo.id} ({vInfo.released}):
              </span>{" "}
              {DESC[versionTab]}
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {SHOTS[versionTab].map((s) => (
                <figure key={s.src}>
                  <Thumb shot={s} onOpen={setOpen} />
                  <figcaption className="mt-1.5 text-sm font-medium">{s.title}</figcaption>
                </figure>
              ))}
            </div>
            <div className="mt-6 flex flex-wrap gap-2">
              <Link href="/login" className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white hover:opacity-90">
                Log in to try version {vInfo.id} <ArrowRight className="size-4" />
              </Link>
              {versionTab !== "v3" && (
                <button
                  onClick={() => setTab(versionTab === "v1" ? "v2" : "v3")}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-medium hover:bg-surface-2"
                >
                  See version {versionTab === "v1" ? "2.0" : "3.0"} <ArrowRight className="size-4" />
                </button>
              )}
            </div>
          </>
        )}
      </main>

      {open && (
        <div role="dialog" aria-modal="true" aria-label={open.title} className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4" onClick={() => setOpen(null)}>
          <button aria-label="Close" className="absolute right-4 top-4 grid size-10 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25" onClick={() => setOpen(null)}>
            <X className="size-5" />
          </button>
          <figure className="max-h-full max-w-6xl" onClick={(e) => e.stopPropagation()}>
            <Image src={open.src} alt={open.title} width={1600} height={900} sizes="100vw" className="max-h-[85dvh] w-auto rounded-lg object-contain" />
            <figcaption className="mt-2 text-center text-sm text-white/85">{open.title}</figcaption>
          </figure>
        </div>
      )}
    </div>
  );
}
