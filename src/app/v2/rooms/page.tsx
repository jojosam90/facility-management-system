"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Banknote, Snowflake, ThermometerSun, User, Users, Wrench, X, Zap } from "lucide-react";
import { Button, Card, Kpi, Page, PageHeader } from "@/components/ui";
import { floors, fmt, money, rooms, type Room } from "@/lib/data";
import { useApp } from "@/components/providers";

type Filter = "all" | "waste" | "occupied" | "vacant";

type Kind = "waste" | "cooling" | "off" | "ooo";

const KIND: Record<Kind, { bg: string; border: string; title: string; meaning: string }> = {
  waste: {
    bg: "color-mix(in srgb, var(--serious) 22%, var(--surface))",
    border: "var(--serious)",
    title: "Orange",
    meaning: "Empty room, A/C still on: wasting energy. Act on these.",
  },
  cooling: {
    bg: "color-mix(in srgb, var(--s1) 16%, var(--surface))",
    border: "color-mix(in srgb, var(--s1) 45%, var(--surface))",
    title: "Blue",
    meaning: "Guest in room, A/C on: normal use.",
  },
  off: { bg: "var(--surface)", border: "var(--border)", title: "White", meaning: "A/C off: no energy used for cooling." },
  ooo: { bg: "var(--surface-2)", border: "var(--border)", title: "Striped", meaning: "Out of order: under maintenance." },
};

function kindOf(r: Room): Kind {
  if (r.status === "out-of-order") return "ooo";
  if (r.waste) return "waste";
  if (r.acOn) return "cooling";
  return "off";
}

function roomStyle(r: Room) {
  const k = KIND[kindOf(r)];
  const who = r.status === "occupied" ? "Guest in room" : "Empty";
  const label =
    r.status === "out-of-order" ? "Out of order" : r.waste ? "Empty · A/C on: wasting" : `${who} · A/C ${r.acOn ? "on" : "off"}`;
  return { bg: k.bg, border: k.border, label };
}

export default function RoomsPage() {
  const { settings } = useApp();
  const [floor, setFloor] = useState(7);
  const [filter, setFilter] = useState<Filter>("all");
  const [selected, setSelected] = useState<Room | null>(null);
  const [actioned, setActioned] = useState<Record<string, string>>({});

  const floorRooms = useMemo(() => rooms.filter((r) => r.floor === floor), [floor]);
  const visible = floorRooms.filter((r) =>
    filter === "all" ? true : filter === "waste" ? r.waste : r.status === filter,
  );
  const allWaste = rooms.filter((r) => r.waste && !actioned[r.id]);
  const occupied = rooms.filter((r) => r.status === "occupied").length;
  const f = floors[floor - 1];
  const counts: Record<Kind, number> = { waste: 0, cooling: 0, off: 0, ooo: 0 };
  floorRooms.forEach((rm) => {
    counts[actioned[rm.id] && rm.waste ? "off" : kindOf(rm)]++;
  });
  const floorWaste = counts.waste;

  const act = (r: Room, what: string) => {
    setActioned((a) => ({ ...a, [r.id]: what }));
    setSelected(null);
  };

  return (
    <>
    <Page>
      <PageHeader
        title="Rooms & floors"
        subtitle="Find empty rooms where the air-con is still running, and switch it off before it wastes money. Occupancy comes from the hotel's Property Management System (PMS) and motion sensors; A/C status comes from smart thermostats."
      />

      <div className="grid shrink-0 grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi icon={Users} tone="var(--s1)" label="Occupancy now" value={`${Math.round((occupied / rooms.length) * 100)}%`} unit={`${occupied}/${rooms.length}`} />
        <Kpi icon={Snowflake} tone="var(--s2)" label="Empty rooms, A/C on" value={String(allWaste.length)} unit="rooms" />
        <Kpi icon={Banknote} tone="var(--s4)" label="Waste cost if left on" value={money(allWaste.length * 7.5 * settings.tariff)} unit="/ day" />
        <Kpi icon={Zap} tone="#6a4ce2" label={`Level ${floor} today`} value={fmt(f.kwh)} unit="kWh" />
      </div>

      <Card className="fit:min-h-0 fit:flex-1" bodyClassName="pt-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 flex-col gap-1">
          <span className="text-xs font-medium text-ink-2">1. Choose a floor · the orange number = rooms wasting energy</span>
          <div className="-mx-1 flex gap-2.5 overflow-x-auto px-1 pb-1 pr-3 pt-3 scrollbar-none" role="tablist" aria-label="Floor">
            {floors.map((fl) => (
              <button
                key={fl.floor}
                role="tab"
                aria-selected={floor === fl.floor}
                onClick={() => setFloor(fl.floor)}
                title={fl.waste > 0 ? `Level ${fl.floor}: ${fl.waste} room${fl.waste > 1 ? "s" : ""} wasting energy` : `Level ${fl.floor}: no waste`}
                className={`relative shrink-0 rounded-lg border px-3.5 py-2 text-sm tabular ${
                  floor === fl.floor ? "border-brand bg-brand-soft font-medium text-brand" : "border-line text-ink-2 hover:bg-surface-2"
                }`}
              >
                L{fl.floor}
                {fl.waste > 0 && (
                  <span className="absolute -right-2.5 -top-2.5 grid size-6 place-items-center rounded-full bg-serious text-xs font-bold text-white shadow-sm ring-2 ring-surface">
                    {fl.waste}
                  </span>
                )}
              </button>
            ))}
          </div>
          </div>
          <div className="flex flex-col gap-1">
          <span className="text-xs font-medium text-ink-2">2. Show</span>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["all", "All rooms"],
                ["waste", "Wasting energy"],
                ["occupied", "Guest in room"],
                ["vacant", "Empty"],
              ] as [Filter, string][]
            ).map(([v, l]) => (
              <button
                key={v}
                onClick={() => setFilter(v)}
                className={`rounded-full border px-3 py-1 text-xs ${filter === v ? "border-ink bg-ink text-surface" : "border-line text-ink-2 hover:bg-surface-2"}`}
              >
                {l}
                {v === "waste" && floorWaste > 0 && <span className="ml-1 font-semibold">({floorWaste})</span>}
              </button>
            ))}
          </div>
          </div>
        </div>

        {/* Colour key */}
        <ul className="mt-3 grid shrink-0 gap-2 sm:grid-cols-2 xl:grid-cols-4" aria-label="Colour key">
          {(["waste", "cooling", "off", "ooo"] as Kind[]).map((k) => (
            <li key={k} className="flex items-start gap-2.5 rounded-xl bg-surface-2 p-2.5">
              <span
                className="mt-0.5 size-5 shrink-0 rounded-md border-2"
                style={{
                  background: KIND[k].bg,
                  borderColor: KIND[k].border,
                  backgroundImage: k === "ooo" ? "repeating-linear-gradient(45deg, transparent 0 4px, var(--text-3) 4px 5px)" : undefined,
                }}
              />
              <span className="text-xs leading-snug text-ink-2">
                <span className="font-semibold text-ink">
                  {KIND[k].title} · {counts[k]} room{counts[k] === 1 ? "" : "s"}
                </span>
                <br />
                {KIND[k].meaning}
              </span>
            </li>
          ))}
        </ul>

        <p className="mt-3 shrink-0 text-xs font-medium text-ink-2">3. Tap a room to see details, notify housekeeping or turn the A/C down.</p>

        <div className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-5 md:grid-cols-10 fit:flex-1 xl:auto-rows-[minmax(112px,1fr)]">
          {visible.map((r) => {
            const s = roomStyle(r);
            const done = actioned[r.id];
            return (
              <button
                key={r.id}
                onClick={() => setSelected(r)}
                aria-label={`Room ${r.id}: ${s.label}`}
                className="relative flex aspect-square flex-col justify-between rounded-xl border p-2 text-left xl:aspect-auto xl:p-3 transition hover:-translate-y-0.5 hover:shadow-md"
                style={{
                  background: done ? "var(--surface)" : s.bg,
                  borderColor: done ? "var(--good)" : s.border,
                  backgroundImage:
                    r.status === "out-of-order"
                      ? "repeating-linear-gradient(45deg, transparent 0 6px, var(--border) 6px 7px)"
                      : undefined,
                }}
              >
                <span className="text-xs font-semibold tabular xl:text-base">{r.id}</span>
                {r.status !== "out-of-order" ? (
                  <span className="hidden text-xs leading-snug xl:block">
                    <span className={`block font-medium ${r.waste && !done ? "text-ink" : "text-ink-2"}`}>{done ? "Action sent ✓" : roomStyle(r).label}</span>
                    <span className="block text-ink-3 tabular">
                      {r.temp}°C · {r.kwhToday} kWh today
                    </span>
                  </span>
                ) : (
                  <span className="hidden text-xs font-medium text-ink-2 xl:block">Out of order</span>
                )}
                <span className="flex items-center gap-1 text-ink-2">
                  {r.status === "occupied" && <User className="size-3.5" />}
                  {r.acOn && !done && <Snowflake className="size-3.5" />}
                  {r.waste && !done && <AlertTriangle className="size-3.5 text-serious" />}
                  {r.status === "out-of-order" && <Wrench className="size-3.5" />}
                </span>
              </button>
            );
          })}
          {visible.length === 0 && <p className="col-span-full py-6 text-center text-sm text-ink-2">No rooms match this filter.</p>}
        </div>

        <p className="mt-3 shrink-0 text-xs text-ink-3">
          Icons on each room: <User className="inline size-3.5" /> guest in room · <Snowflake className="inline size-3.5" /> A/C running ·{" "}
          <AlertTriangle className="inline size-3.5 text-serious" /> wasting energy · <Wrench className="inline size-3.5" /> out of order
        </p>
      </Card>
    </Page>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true">
          <button aria-label="Close" className="absolute inset-0 bg-black/40" onClick={() => setSelected(null)} />
          <div className="relative w-full max-w-md rounded-t-2xl bg-surface p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] sm:rounded-2xl">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-xs text-ink-2">Level {selected.floor}</div>
                <h3 className="text-lg font-semibold">Room {selected.id}</h3>
                <div className="text-sm text-ink-2">{roomStyle(selected).label}</div>
              </div>
              <button onClick={() => setSelected(null)} className="grid size-9 place-items-center rounded-lg hover:bg-surface-2" aria-label="Close">
                <X className="size-4" />
              </button>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
              {[
                ["Room temp", `${selected.temp}°C`],
                ["Setpoint", selected.acOn ? `${selected.setpoint}°C` : "Off"],
                ["Energy today", `${selected.kwhToday} kWh`],
                ["Last motion", selected.lastMotionMin < 60 ? `${selected.lastMotionMin} min ago` : `${Math.round(selected.lastMotionMin / 60)} h ago`],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-surface-2 p-3">
                  <dt className="text-xs text-ink-2">{k}</dt>
                  <dd className="mt-0.5 font-medium tabular">{v}</dd>
                </div>
              ))}
            </dl>
            {selected.waste && (
              <p className="mt-3 flex items-start gap-2 rounded-xl border border-serious/50 p-3 text-sm">
                <ThermometerSun className="mt-0.5 size-4 shrink-0 text-serious" />
                Vacant with A/C on. About {money(7.5 * settings.tariff, 2)} wasted per day.
              </p>
            )}
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Button onClick={() => act(selected, "housekeeping")}>Notify housekeeping</Button>
              <Button variant="primary" disabled={!selected.acOn} onClick={() => act(selected, "setback")}>
                Set A/C to 26°C
              </Button>
            </div>
            <p className="mt-2 text-center text-xs text-ink-3">Remote control needs smart thermostats (Phase 3).</p>
          </div>
        </div>
      )}
    </>
  );
}
