"use client";

import { useState } from "react";
import { BedDouble, CheckCircle2, LogIn, Plus, UserPlus, Users } from "lucide-react";
import { Button, Card, Kpi, Page, PageHeader } from "@/components/ui";
import { Donut } from "@/components/donut";
import { RoomOccupancy, extraCostPerNight, useLiveRooms } from "@/components/room-occupancy";
import { useApp } from "@/components/providers";
import { fmt, money } from "@/lib/data";
import {
  GUESTS_TODAY,
  GUEST_NIGHTS,
  PEOPLE_INSIDE_NOW,
  ROOM_NIGHTS,
  STAFF_ON_SITE,
  VISITORS,
  VISITORS_MONTH,
  VISITOR_TYPES,
  summarize,
  type VisitorEntry,
} from "@/lib/v3";

const TODAY = "23 Dec";

export default function GuestsPage() {
  const { settings } = useApp();
  const s = summarize(settings);
  const [visitors, setVisitors] = useState<VisitorEntry[]>(VISITORS);
  const [type, setType] = useState<string>(VISITOR_TYPES[0]);
  const [count, setCount] = useState("");
  const [by, setBy] = useState("");
  const visitorsToday = visitors.filter((v) => v.date === TODAY).reduce((a, v) => a + v.count, 0);
  const live = useLiveRooms();
  const perRoom = GUESTS_TODAY.guests / GUESTS_TODAY.occupiedRooms;

  const declare = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Math.round(Number(count));
    if (!n || n <= 0) return;
    setVisitors((xs) => [{ id: `n${xs.length + 1}`, date: TODAY, type, count: n, by: by.trim() || "You" }, ...xs]);
    setCount("");
  };

  return (
    <Page className="fit:min-h-[44rem]">
      <PageHeader
        title="Guests & visitors"
        subtitle={`Who is in the hotel: staying guests from the ${GUESTS_TODAY.source} (synced ${GUESTS_TODAY.lastSync}), live people counts at each room door, and visitors declared by each department`}
      />

      <div className="grid shrink-0 grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Guests staying tonight" value={fmt(GUESTS_TODAY.guests)} icon={BedDouble} tone="var(--s1)" note={`${GUESTS_TODAY.occupiedRooms} rooms · ${perRoom.toFixed(2)} guests per room`} />
        <Kpi label="Check-ins / check-outs today" value={`${GUESTS_TODAY.checkIns} / ${GUESTS_TODAY.checkOuts}`} icon={LogIn} tone="var(--s2)" note={`${GUESTS_TODAY.arrivingTonight} more arriving tonight`} />
        <Kpi label="Extra people in rooms (live)" value={fmt(live.summary.people)} icon={UserPlus} tone="var(--s3)" note={`In ${live.summary.rooms} rooms, not on the booking · ~${money(extraCostPerNight(live.summary.people, settings))}/night`} />
        <Kpi label="Cost per guest night" value={money(s.perGuest.cost, 2)} icon={Users} tone="var(--s5)" note={`This month: ${fmt(GUEST_NIGHTS)} guest nights in ${fmt(ROOM_NIGHTS)} room nights`} />
      </div>

      <div className="grid gap-4 md:grid-cols-2 fit:min-h-0 fit:flex-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.55fr)_minmax(0,1fr)] fit:grid-rows-1">
        <Card title="People in the hotel today" subtitle={`Guests, visitors and staff · ${fmt(PEOPLE_INSIDE_NOW)} in the building now`}>
          <Donut
            format={(v) => `${fmt(v)} people`}
            center={fmt(GUESTS_TODAY.guests + visitorsToday + STAFF_ON_SITE)}
            centerLabel="people today"
            data={[
              { label: "Staying guests", value: GUESTS_TODAY.guests, color: "var(--s1)", note: "From the PMS" },
              { label: "Visitors (declared)", value: visitorsToday, color: "var(--s2)", note: "Restaurant, events, meetings, spa" },
              { label: "Staff on site", value: STAFF_ON_SITE, color: "var(--s3)", note: "Staff entrance counter" },
            ]}
          />
          <p className="mt-3 rounded-xl bg-surface-2 p-3 text-xs text-ink-2">
            <span className="font-semibold text-ink">Cost per guest night</span> = (electricity + water + waste cost) ÷ guest nights. One guest night is one person staying one night. Visitors are counted separately ({fmt(VISITORS_MONTH)} this month).
          </p>
        </Card>

        <Card
          className="md:col-span-2 xl:col-span-1"
          title="Live room occupancy"
          subtitle="People counted at each room door vs guests checked in. Click a room to zoom in."
          action={
            <span className="flex items-center gap-1.5 text-xs text-ink-2" aria-live="polite">
              <span className="live-dot inline-flex size-2 rounded-full bg-good" />
              {live.updated ? `Live · ${live.updated}` : "Live"}
            </span>
          }
        >
          <RoomOccupancy live={live} settings={settings} />
        </Card>

        <Card title="Declare visitors" subtitle="Each department enters its non-staying visitors">
          <form onSubmit={declare} className="grid shrink-0 gap-2">
            <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-2">
              <select
                aria-label="Visitor type"
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-brand"
              >
                {VISITOR_TYPES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
              <input
                aria-label="Number of visitors"
                inputMode="numeric"
                value={count}
                onChange={(e) => setCount(e.target.value.replace(/\D/g, ""))}
                placeholder="How many"
                className="rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-brand"
              />
            </div>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
              <input
                aria-label="Declared by"
                value={by}
                onChange={(e) => setBy(e.target.value)}
                placeholder="Department (e.g. F&B)"
                className="rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-brand"
              />
              <Button variant="primary" type="submit" disabled={!Number(count)}>
                <Plus className="size-4" /> Declare
              </Button>
            </div>
          </form>
          <ul className="mt-3 grid gap-1.5">
            {visitors.map((v, i) => (
              <li key={v.id} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm">
                {i === 0 && v.id.startsWith("n") ? <CheckCircle2 className="size-4 shrink-0 text-good" /> : <UserPlus className="size-4 shrink-0 text-ink-3" />}
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{v.type}</span>
                  <span className="block text-xs text-ink-3">
                    {v.date} · {v.by}
                  </span>
                </span>
                <span className="font-semibold tabular">{fmt(v.count)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </Page>
  );
}
