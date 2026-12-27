"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, BellRing, CheckCircle2, DoorOpen, Droplets, LogIn, LogOut, ShieldCheck, User, UserPlus, Wrench, X, Zap } from "lucide-react";
import { Button } from "@/components/ui";
import { fmt, money, type Settings } from "@/lib/data";
import { EXTRA_PERSON, PER_GUEST_DAY, ROOMS_LIVE, roomFlag, type RoomDoorEvent, type RoomFlag, type RoomLive } from "@/lib/v3";

const sgTime = () => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Singapore", hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(new Date());

/** Extra people in a room: more than checked in, or anyone in a room that is not checked in. */
const extraIn = (r: RoomLive) => (r.outOfOrder ? 0 : r.occupied ? Math.max(0, r.detected - r.registered) : r.detected);

/**
 * Live room state. The initial state is fixed (same on server and client); after
 * mounting, a timer simulates guests coming and going in rooms that match their
 * check-in, as the real door sensors would report.
 */
export function useLiveRooms() {
  const [rooms, setRooms] = useState<RoomLive[]>(ROOMS_LIVE);
  const [updated, setUpdated] = useState<string | null>(null);
  const [notified, setNotified] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    let tick = 0;
    const id = setInterval(() => {
      tick++;
      setRooms((rs) => {
        const candidates = rs.filter((r) => r.occupied && r.detected <= r.registered && r.registered > 0);
        const r = candidates[(tick * 37) % candidates.length];
        const leaving = r.detected > 0 && tick % 2 === 0;
        const detected = leaving ? r.detected - 1 : Math.min(r.registered, r.detected + 1);
        if (detected === r.detected) return rs;
        const t = sgTime().slice(0, 5);
        const ev: RoomDoorEvent = { time: t, dir: leaving ? "out" : "in", count: 1, inside: detected };
        return rs.map((x) => (x.id === r.id ? { ...x, detected, log: [ev, ...x.log] } : x));
      });
      setUpdated(sgTime());
    }, 4000);
    return () => clearInterval(id);
  }, []);

  /** Front office adds the extra people to the booking: the room then matches. */
  const addToBooking = (id: string) => setRooms((rs) => rs.map((r) => (r.id === id ? { ...r, occupied: true, registered: Math.max(r.registered, r.detected) } : r)));
  const notify = (id: string) => setNotified((s) => new Set(s).add(id));

  const summary = useMemo(() => {
    const flagged = rooms.filter((r) => extraIn(r) > 0);
    return { flagged, rooms: flagged.length, people: flagged.reduce((a, r) => a + extraIn(r), 0) };
  }, [rooms]);

  return { rooms, updated, notified, notify, addToBooking, summary };
}

export type LiveRooms = ReturnType<typeof useLiveRooms>;

const FLAG: Record<RoomFlag, { label: string; tile: string; icon: React.ComponentType<{ className?: string }> }> = {
  extra: { label: "More people than checked in", tile: "border-warning bg-[color-mix(in_srgb,var(--warning)_22%,var(--surface))]", icon: UserPlus },
  "vacant-in-use": { label: "People in a room not checked in", tile: "border-serious bg-[color-mix(in_srgb,var(--serious)_24%,var(--surface))]", icon: AlertTriangle },
  ok: { label: "Matches check-in", tile: "border-transparent bg-brand-soft", icon: User },
  vacant: { label: "Vacant", tile: "border-transparent bg-surface-2 text-ink-3", icon: DoorOpen },
  "out-of-order": { label: "Out of order", tile: "border-dashed border-line bg-surface text-ink-3", icon: Wrench },
};

export function extraCostPerNight(people: number, s: Settings) {
  return people * (EXTRA_PERSON.kwh * s.tariff + (EXTRA_PERSON.litres / 1000) * s.waterTariff);
}

export function RoomOccupancy({ live, settings }: { live: LiveRooms; settings: Settings }) {
  const { rooms, notified, summary } = live;
  const byFloor = useMemo(() => {
    const m = new Map<number, RoomLive[]>();
    for (const r of rooms) m.set(r.floor, [...(m.get(r.floor) ?? []), r]);
    return m;
  }, [rooms]);
  const floors = [...byFloor.keys()];
  const busiest = floors.reduce((best, f) => (byFloor.get(f)!.filter((r) => extraIn(r) > 0).length > byFloor.get(best)!.filter((r) => extraIn(r) > 0).length ? f : best), floors[0]);
  const [floor, setFloor] = useState(busiest);
  const [openId, setOpenId] = useState<string | null>(null);
  const open = openId ? rooms.find((r) => r.id === openId) ?? null : null;

  return (
    <>
      {/* Floors: zoomed out, with the number of rooms that need a check */}
      <div role="tablist" aria-label="Floor" className="-mt-1.5 flex shrink-0 gap-1.5 overflow-x-auto pb-1 pr-1 pt-1.5 scrollbar-none">
        {floors.map((f) => {
          const n = byFloor.get(f)!.filter((r) => extraIn(r) > 0).length;
          return (
            <button
              key={f}
              role="tab"
              aria-selected={floor === f}
              onClick={() => setFloor(f)}
              className={`relative shrink-0 rounded-lg px-2.5 py-1.5 text-sm font-medium tabular transition ${floor === f ? "bg-brand text-white" : "bg-surface-2 text-ink-2 hover:text-ink"}`}
            >
              L{f}
              {n > 0 && (
                <span className="absolute -right-1 -top-1 grid min-w-4 place-items-center rounded-full bg-warning px-1 text-[10px] font-bold leading-4 text-black" aria-label={`${n} rooms to check`}>
                  {n}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <ul className="mt-2 flex shrink-0 flex-wrap gap-x-3 gap-y-1 text-xs text-ink-2">
        {(["ok", "extra", "vacant-in-use", "vacant"] as RoomFlag[]).map((k) => {
          const F = FLAG[k];
          return (
            <li key={k} className="flex items-center gap-1.5">
              <span className={`grid size-4 place-items-center rounded border ${F.tile}`}>
                <F.icon className="size-2.5" />
              </span>
              {F.label}
            </li>
          );
        })}
      </ul>

      {/* Rooms on the chosen floor: click to zoom in */}
      <div className="mt-2 grid grid-cols-4 gap-1.5 sm:grid-cols-5 fit:min-h-min fit:flex-1 fit:auto-rows-fr">
        {byFloor.get(floor)!.map((r) => {
          const flag = roomFlag(r);
          const F = FLAG[flag];
          const alert = flag === "extra" || flag === "vacant-in-use";
          return (
            <button
              key={r.id}
              onClick={() => setOpenId(r.id)}
              aria-label={`Room ${r.id}: ${F.label}, ${r.detected} people inside, ${r.registered} booked`}
              className={`relative flex min-h-16 flex-col justify-between rounded-lg border-2 px-2 py-1.5 text-left transition hover:brightness-95 ${F.tile}`}
            >
              <span className="flex items-center justify-between gap-1 text-xs font-semibold">
                {r.id}
                {notified.has(r.id) ? <BellRing className="size-3.5" aria-label="Front office notified" /> : alert ? <F.icon className="size-3.5" /> : null}
              </span>
              {r.outOfOrder ? (
                <span className="text-xs">Out of order</span>
              ) : !r.occupied && r.detected === 0 ? (
                <span className="text-xs">Vacant</span>
              ) : (
                <span className="leading-none">
                  <span className="text-xl font-bold tabular">{r.detected}</span>
                  <span className="text-xs text-ink-2"> / {r.registered} booked</span>
                </span>
              )}
            </button>
          );
        })}
      </div>

      <p className="mt-2 shrink-0 text-xs text-ink-2">
        Hotel-wide: <span className="font-semibold text-ink">{summary.people} extra people in {summary.rooms} rooms</span> · about{" "}
        {money(extraCostPerNight(summary.people, settings))} a night in power and water not covered by a booking. Tiles show people inside / guests booked.
      </p>

      {open && createPortal(<RoomDetail room={open} live={live} settings={settings} onClose={() => setOpenId(null)} />, document.body)}
    </>
  );
}

function RoomDetail({ room: r, live, settings, onClose }: { room: RoomLive; live: LiveRooms; settings: Settings; onClose: () => void }) {
  const flag = roomFlag(r);
  const extra = extraIn(r);
  const people = Math.max(r.registered, 1);
  const typical = { kwh: 2.4 + people * PER_GUEST_DAY.kwh * 0.65, litres: people * PER_GUEST_DAY.litres * 0.65 };
  const vs = (a: number, b: number) => Math.round(((a - b) / b) * 100);

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={`Room ${r.id}`}>
      <button aria-label="Close" className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-surface p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] sm:rounded-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-sm text-ink-2">Level {r.floor}</div>
            <h3 className="text-2xl font-semibold">Room {r.id}</h3>
          </div>
          <button onClick={onClose} className="grid size-9 place-items-center rounded-lg hover:bg-surface-2" aria-label="Close">
            <X className="size-4" />
          </button>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-surface-2 p-3">
            <div className="flex items-center gap-1.5 text-sm text-ink-2">
              <LogIn className="size-4" /> Checked in (PMS)
            </div>
            <div className="mt-1 text-3xl font-bold tabular">{r.registered}</div>
            <div className="text-xs text-ink-2">{r.occupied ? `Since ${r.checkIn} · ${r.nights} night${r.nights === 1 ? "" : "s"}` : "Room not checked in"}</div>
          </div>
          <div className={`rounded-xl border-2 p-3 ${FLAG[flag].tile}`}>
            <div className="flex items-center gap-1.5 text-sm text-ink-2">
              <span className="live-dot inline-flex size-2 rounded-full bg-good" /> Inside now (sensor)
            </div>
            <div className="mt-1 text-3xl font-bold tabular">{r.detected}</div>
            <div className="text-xs text-ink-2">Door people-counter</div>
          </div>
        </div>

        <div className={`mt-2 flex items-start gap-2 rounded-xl p-3 text-sm ${extra > 0 ? "bg-[color-mix(in_srgb,var(--warning)_18%,transparent)]" : "bg-surface-2"}`}>
          {extra > 0 ? <AlertTriangle className="mt-0.5 size-4 shrink-0" /> : <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-good-text" />}
          <span>
            {flag === "extra" && (
              <>
                <b>{extra} more {extra === 1 ? "person" : "people"} than checked in.</b> If they stay overnight that is about {money(extraCostPerNight(extra, settings), 2)} a night in power and water, and possibly an extra-person charge.
              </>
            )}
            {flag === "vacant-in-use" && (
              <>
                <b>{extra} {extra === 1 ? "person" : "people"} in a room that is not checked in.</b> Check for a late check-in not yet in the PMS, or unauthorised use.
              </>
            )}
            {flag === "ok" && <>People inside match the check-in. Guests out of the room is normal.</>}
            {flag === "vacant" && <>Vacant and empty.</>}
            {flag === "out-of-order" && <>Out of order.</>}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
          {[
            { icon: Zap, label: "Electricity today", v: `${fmt(r.kwhToday, 1)} kWh`, d: vs(r.kwhToday, typical.kwh) },
            { icon: Droplets, label: "Water today", v: `${fmt(r.litresToday)} L`, d: vs(r.litresToday, typical.litres) },
          ].map((m) => (
            <div key={m.label} className="rounded-xl border border-line p-3">
              <div className="flex items-center gap-1.5 text-ink-2">
                <m.icon className="size-4" /> {m.label}
              </div>
              <div className="mt-0.5 text-lg font-semibold tabular">{m.v}</div>
              {r.occupied && (
                <div className={`text-xs font-medium ${m.d > 15 ? "text-critical" : "text-ink-2"}`}>
                  {m.d > 0 ? "+" : ""}
                  {m.d}% vs usual for {people} guest{people === 1 ? "" : "s"}
                </div>
              )}
            </div>
          ))}
        </div>

        <h4 className="mt-4 text-sm font-semibold">Door log today</h4>
        {r.log.length === 0 ? (
          <p className="mt-1 text-sm text-ink-2">No movement today.</p>
        ) : (
          <ol className="mt-1.5 grid gap-1">
            {r.log.map((e, i) => (
              <li key={i} className="flex items-center gap-2.5 rounded-lg bg-surface-2 px-3 py-1.5 text-sm">
                <span className="w-11 shrink-0 font-medium tabular">{e.time}</span>
                {e.dir === "in" ? <LogIn className="size-4 shrink-0 text-brand" /> : e.dir === "out" ? <LogOut className="size-4 shrink-0 text-ink-2" /> : <ShieldCheck className="size-4 shrink-0 text-ink-3" />}
                <span className="min-w-0 flex-1">{e.dir === "staff" ? e.note : `${e.count} ${e.dir === "in" ? "in" : "out"}`}</span>
                {e.dir !== "staff" && <span className="shrink-0 text-ink-2 tabular">{e.inside} inside</span>}
              </li>
            ))}
          </ol>
        )}

        {extra > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => live.notify(r.id)} disabled={live.notified.has(r.id)}>
              <BellRing className="size-4" /> {live.notified.has(r.id) ? "Front office notified" : "Notify front office"}
            </Button>
            <Button onClick={() => live.addToBooking(r.id)}>
              <UserPlus className="size-4" /> Add {extra} to booking
            </Button>
          </div>
        )}

        <p className="mt-4 text-xs text-ink-3">
          Privacy: the sensor only counts bodies passing the door (no camera, no images, no names). Staff entering with a staff key card are not counted.
        </p>
      </div>
    </div>
  );
}
