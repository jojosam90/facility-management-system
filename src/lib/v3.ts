/**
 * Version 3: simple management view aligned to the Singapore Green Plan 2030.
 * Period = complete days this month (1–22 Dec 2026). Mock, deterministic data.
 * Everything money- or carbon-related is computed from Settings so the hotel can
 * change tariffs, carbon price and emission factors.
 */
import { CATEGORIES, HOTEL, daily, type Settings } from "./data";
import { LEAKS, energyMix } from "./v2";

const round = (n: number, d = 0) => Math.round(n * 10 ** d) / 10 ** d;
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
/** Deterministic 0–1 value per (seed, i). */
const hash = (seed: number, i: number) => {
  const x = Math.sin(seed * 9301 + i * 49297) * 233280;
  return x - Math.floor(x);
};

/* ------------------------------------------------------------------ */
/* Period                                                              */
/* ------------------------------------------------------------------ */

const days = daily.filter((d) => d.date.startsWith("2026-12") && d.offset < 0);
export const PERIOD = { label: `1–${days.length} Dec 2026`, short: "This month", days: days.length };

/* ------------------------------------------------------------------ */
/* Guests (persons, not rooms)                                         */
/* ------------------------------------------------------------------ */

const guestsPerRoom = days.map((_, i) => 1.72 + hash(7, i) * 0.22);
const guestNightsByDay = days.map((d, i) => Math.round(d.roomNights * guestsPerRoom[i]));
export const GUEST_NIGHTS = guestNightsByDay.reduce((a, b) => a + b, 0);
export const ROOM_NIGHTS = days.reduce((a, d) => a + d.roomNights, 0);

export const GUESTS_TODAY = {
  occupiedRooms: 163,
  guests: 301,
  checkIns: 58,
  checkOuts: 61,
  arrivingTonight: 22,
  source: "Hotel PMS",
  lastSync: "5 min ago",
};

/** Door people-counters (in / out today). */
export const DOOR_COUNTERS = [
  { door: "Main lobby", in: 642, out: 598 },
  { door: "Car park lifts", in: 388, out: 351 },
  { door: "Restaurant street entrance", in: 214, out: 190 },
  { door: "Staff entrance", in: 140, out: 118 },
];
export const PEOPLE_INSIDE_NOW = 486;
export const STAFF_ON_SITE = 132;

export type VisitorEntry = { id: string; date: string; type: string; count: number; by: string };
export const VISITOR_TYPES = ["Restaurant & bar", "Ballroom / event", "Meeting rooms", "Spa & gym day pass", "Other"] as const;
export const VISITORS: VisitorEntry[] = [
  { id: "v1", date: "23 Dec", type: "Ballroom / event", count: 320, by: "Events team" },
  { id: "v2", date: "23 Dec", type: "Restaurant & bar", count: 240, by: "F&B manager" },
  { id: "v3", date: "23 Dec", type: "Meeting rooms", count: 60, by: "Events team" },
  { id: "v4", date: "22 Dec", type: "Restaurant & bar", count: 265, by: "F&B manager" },
  { id: "v5", date: "22 Dec", type: "Spa & gym day pass", count: 35, by: "Spa" },
];
export const VISITORS_MONTH = 5_940;

/* ------------------------------------------------------------------ */
/* Energy                                                              */
/* ------------------------------------------------------------------ */

const solarFullDay = energyMix.reduce((a, h) => a + h.solar, 0);
const solarByDay = days.map((_, i) => solarFullDay * (0.72 + hash(11, i) * 0.45));
export const ENERGY = (() => {
  const load = days.reduce((a, d) => a + d.total, 0);
  const solar = solarByDay.reduce((a, b) => a + b, 0);
  const byUse = CATEGORIES.map((c) => ({ key: c.key, label: c.label, color: c.color, kwh: days.reduce((a, d) => a + d[c.key], 0) }));
  return { load: round(load), solar: round(solar), grid: round(load - solar), byUse, solarShare: round((solar / load) * 100, 1) };
})();
/** Share of electricity measured by sub-meters (rest is estimated). */
export const MEASURED_SHARE = 80;

/* ------------------------------------------------------------------ */
/* Water: used, wasted (leaks), saved (leaks fixed)                    */
/* ------------------------------------------------------------------ */

export const WATER = (() => {
  const metered = days.reduce((a, d) => a + d.waterM3, 0);
  // Leak losses inside the period and water avoided after each fix (1–22 Dec)
  const wasted = 21.6 * 2 /* LK-031 since 21 Dec */ + 6.4 * 3 /* LK-027 9–12 Dec */;
  const saved = 6.4 * 10 /* LK-027 fixed 12 Dec */ + 1.8 * 22 /* LK-019 fixed 30 Nov */;
  const openLossPerDay = LEAKS.filter((l) => l.status !== "fixed").reduce((a, l) => a + l.lossM3Day, 0);
  return {
    metered: round(metered),
    used: round(metered - wasted),
    wasted: round(wasted, 1),
    saved: round(saved, 1),
    openLossPerDay: round(openLossPerDay, 1),
    openLossPerHour: round(openLossPerDay / 24, 2),
    worstLeak: LEAKS.find((l) => l.status !== "fixed")!,
  };
})();

/* ------------------------------------------------------------------ */
/* Waste                                                               */
/* ------------------------------------------------------------------ */

export type WasteGroup = "Recyclable" | "Food waste" | "E-waste" | "Not recyclable";
export const WASTE_GROUPS: { group: WasteGroup; color: string; how: string }[] = [
  { group: "Recyclable", color: "var(--s1)", how: "Collected by licensed recycler" },
  { group: "Food waste", color: "var(--s2)", how: "On-site food waste digester" },
  { group: "E-waste", color: "var(--s3)", how: "Licensed e-waste collector (EPR scheme)" },
  { group: "Not recyclable", color: "var(--s5)", how: "Incinerated (NEA waste-to-energy)" },
];
export type WasteStream = { stream: string; group: WasteGroup; kg: number; examples: string };
export const WASTE_STREAMS: WasteStream[] = [
  { stream: "Food waste", group: "Food waste", kg: 4350, examples: "Kitchen prep, buffet and plate waste" },
  { stream: "Paper & cardboard", group: "Recyclable", kg: 1600, examples: "Boxes, office paper, newspapers" },
  { stream: "Plastics (PET, HDPE)", group: "Recyclable", kg: 690, examples: "Water bottles, amenity bottles, containers" },
  { stream: "Glass & metal", group: "Recyclable", kg: 800, examples: "Wine bottles, cans, tins" },
  { stream: "E-waste", group: "E-waste", kg: 110, examples: "Lamps, batteries, old TVs and phones" },
  { stream: "PVC & composite / synthetic plastics", group: "Not recyclable", kg: 520, examples: "PVC sheets, laminated packaging, synthetic linen blends" },
  { stream: "General waste", group: "Not recyclable", kg: 3330, examples: "Mixed and contaminated waste" },
];

/* ------------------------------------------------------------------ */
/* Baselines and targets aligned to Green Plan 2030 pillars             */
/* ------------------------------------------------------------------ */

export const BASE_YEAR = 2022;
export const REPORT_YEAR = 2026;
export const GOAL_YEAR = 2030;
export type GreenGoal = {
  area: "Energy" | "Water" | "Waste" | "Carbon";
  pillar: string;
  goal: string;
  short: string;
  unit: string;
  /** Decimal places for values. */
  dp: number;
  base: number;
  nowN: number;
  targetN: number;
  national: string;
  /** 0–100: share of the way from the 2022 baseline to the 2030 goal. */
  progress: number;
  /** Progress expected by now on a straight line to 2030. */
  expected: number;
  onTrack: boolean;
  milestones: { year: number; value: number; pct: number; met: boolean }[];
};

export const BASELINE_2022 = { kwhPerGuest: 40, litresPerGuest: 620, disposedKgPerGuest: 0.72, co2KgPerGuest: 16.5 };

/** Full summary for the current settings. */
export function summarize(s: Settings, wasteStreams: WasteStream[] = WASTE_STREAMS) {
  const wasteByGroup = WASTE_GROUPS.map((g) => ({ ...g, kg: wasteStreams.filter((w) => w.group === g.group).reduce((a, w) => a + w.kg, 0) }));
  const wasteTotal = wasteByGroup.reduce((a, g) => a + g.kg, 0);
  const disposed = wasteByGroup.find((g) => g.group === "Not recyclable")!.kg;
  const diverted = wasteTotal - disposed;

  const cost = {
    electricity: ENERGY.grid * s.tariff,
    water: WATER.metered * s.waterTariff,
    waste: (wasteTotal / 1000) * s.wasteCostPerTonne,
  };
  const costTotal = cost.electricity + cost.water + cost.waste;

  const co2 = {
    electricity: (ENERGY.grid * s.emissionFactor) / 1000,
    water: (WATER.metered * s.waterEmission) / 1000,
    waste: (disposed * s.wasteEmission) / 1000,
  };
  const co2Total = co2.electricity + co2.water + co2.waste;
  const avoided = {
    solar: (ENERGY.solar * s.emissionFactor) / 1000,
    water: (WATER.saved * s.waterEmission) / 1000,
    recycling: (diverted * s.wasteEmission) / 1000,
  };
  const avoidedTotal = avoided.solar + avoided.water + avoided.recycling;

  const perGuest = {
    cost: costTotal / GUEST_NIGHTS,
    kwh: ENERGY.load / GUEST_NIGHTS,
    litres: (WATER.metered * 1000) / GUEST_NIGHTS,
    wasteKg: wasteTotal / GUEST_NIGHTS,
    disposedKg: disposed / GUEST_NIGHTS,
    co2Kg: (co2Total * 1000) / GUEST_NIGHTS,
  };

  // Eco score: each part scored 0–10 between a "poor" and an "excellent" value.
  const part = (actual: number, poor: number, best: number) => round(10 * clamp01((poor - actual) / (poor - best)), 1);
  const ECO = [
    { key: "energy", label: "Energy use", weight: 0.3, score: part(perGuest.kwh, 45, 20), detail: `${round(perGuest.kwh, 1)} kWh per guest night (excellent ≤ 20)` },
    { key: "solar", label: "Solar share", weight: 0.15, score: part(-ENERGY.solarShare, 0, -20), detail: `${ENERGY.solarShare}% solar (excellent ≥ 20%)` },
    { key: "water", label: "Water use", weight: 0.2, score: part(perGuest.litres, 800, 300), detail: `${Math.round(perGuest.litres)} L per guest night (excellent ≤ 300)` },
    { key: "leaks", label: "Leaks", weight: 0.1, score: part((WATER.wasted / WATER.metered) * 100, 10, 0), detail: `${round((WATER.wasted / WATER.metered) * 100, 1)}% of water (excellent 0%)` },
    { key: "waste", label: "Recycling", weight: 0.25, score: part(-(diverted / wasteTotal) * 100, -20, -80), detail: `${Math.round((diverted / wasteTotal) * 100)}% (excellent ≥ 80%)` },
  ];
  const ecoScore = round(ECO.reduce((a, p) => a + p.score * p.weight, 0), 1);
  const ecoGrade = ecoScore >= 8 ? "Excellent" : ecoScore >= 6.5 ? "Good" : ecoScore >= 5 ? "Fair" : "Needs work";

  // Hotel goals for 2030, in line with the Green Plan pillars. Progress runs from the
  // 2022 baseline (0%) to the 2030 goal (100%); milestones are a straight line between.
  const goal = (g: Omit<GreenGoal, "progress" | "expected" | "onTrack" | "milestones">): GreenGoal => {
    const progress = Math.round(100 * clamp01((g.base - g.nowN) / (g.base - g.targetN)));
    const expected = Math.round((100 * (REPORT_YEAR - BASE_YEAR)) / (GOAL_YEAR - BASE_YEAR));
    const milestones = Array.from({ length: GOAL_YEAR - REPORT_YEAR + 1 }, (_, i) => {
      const year = REPORT_YEAR + i;
      const share = (year - BASE_YEAR) / (GOAL_YEAR - BASE_YEAR);
      const value = g.base + (g.targetN - g.base) * share;
      const met = g.targetN < g.base ? g.nowN <= value + 1e-9 : g.nowN >= value - 1e-9;
      return { year, value, pct: Math.round(share * 100), met };
    });
    return { ...g, progress, expected, onTrack: progress >= expected, milestones };
  };
  const GREEN_PLAN: GreenGoal[] = [
    goal({
      area: "Energy",
      pillar: "Energy Reset",
      goal: "Cut energy per guest night 20% vs 2022",
      short: "Energy per guest night",
      unit: "kWh",
      dp: 1,
      base: BASELINE_2022.kwhPerGuest,
      nowN: perGuest.kwh,
      targetN: BASELINE_2022.kwhPerGuest * 0.8,
      national: "80% of buildings green (BCA Green Mark) by 2030",
    }),
    goal({
      area: "Energy",
      pillar: "Energy Reset",
      goal: "Solar provides 15% of electricity",
      short: "Solar share of electricity",
      unit: "%",
      dp: 1,
      base: 0,
      nowN: ENERGY.solarShare,
      targetN: 15,
      national: "2 GWp of solar in Singapore by 2030",
    }),
    goal({
      area: "Waste",
      pillar: "Sustainable Living",
      goal: "Cut waste sent for disposal per guest 30% vs 2022",
      short: "Waste disposed per guest night",
      unit: "kg",
      dp: 2,
      base: BASELINE_2022.disposedKgPerGuest,
      nowN: perGuest.disposedKg,
      targetN: BASELINE_2022.disposedKgPerGuest * 0.7,
      national: "30% less waste to landfill per person by 2030",
    }),
    goal({
      area: "Water",
      pillar: "Sustainable Living",
      goal: "Water per guest night down to 500 L",
      short: "Water per guest night",
      unit: "L",
      dp: 0,
      base: BASELINE_2022.litresPerGuest,
      nowN: perGuest.litres,
      targetN: 500,
      national: "Households: 130 L per person per day by 2030",
    }),
    goal({
      area: "Carbon",
      pillar: "Green Economy",
      goal: "Cut carbon per guest night 25% vs 2022",
      short: "Carbon per guest night",
      unit: "kg CO₂e",
      dp: 1,
      base: BASELINE_2022.co2KgPerGuest,
      nowN: perGuest.co2Kg,
      targetN: BASELINE_2022.co2KgPerGuest * 0.75,
      national: `Carbon tax S$${s.carbonPrice}/t; net zero by 2050`,
    }),
  ];

  return {
    cost,
    costTotal,
    co2,
    co2Total,
    avoided,
    avoidedTotal,
    carbonValue: co2Total * s.carbonPrice,
    avoidedValue: avoidedTotal * s.carbonPrice,
    recs: Math.floor(ENERGY.solar / 1000),
    perGuest,
    wasteByGroup,
    wasteTotal,
    disposed,
    diverted,
    recycleRate: (diverted / wasteTotal) * 100,
    waterCost: {
      used: WATER.used * s.waterTariff,
      wasted: WATER.wasted * s.waterTariff,
      saved: WATER.saved * s.waterTariff,
    },
    ECO,
    ecoScore,
    ecoGrade,
    GREEN_PLAN,
  };
}

export const DEFINITIONS = [
  { term: "Cost per guest night", text: "(Electricity + water + waste cost) ÷ guest nights. One guest night = one person staying one night (from the PMS). Visitors are shown separately." },
  { term: "Cost per occupied room night", text: "Same cost ÷ occupied room nights. Kept for finance and hotel benchmarks (HCMI)." },
  { term: "Live", text: "Water and energy alerts within 5 seconds; dashboard figures refresh every 15 minutes; money and carbon totals are finalised daily at 02:00." },
  { term: "Rooms", text: `All ${HOTEL.rooms} keys incl. suites. Out-of-order rooms are excluded from occupancy. Common and back-of-house areas are counted in the hotel totals, not per room.` },
  { term: "Visitors", text: "Non-staying people (restaurant, events, meetings, spa), declared daily by each department." },
  { term: "Carbon value", text: "Tonnes of CO₂e × Singapore carbon tax price. The hotel is below the 25,000 t tax threshold, so this is a shadow price that shows what carbon is worth, not a bill." },
  { term: "Renewable Energy Certificate (REC)", text: "1 REC = 1 MWh of solar generated. RECs can be kept to lower reported (Scope 2) emissions, or sold." },
];

/* ------------------------------------------------------------------ */
/* Live room occupancy: door people-counter in each room vs PMS        */
/* ------------------------------------------------------------------ */

/**
 * Each guest room has an anonymous people-counter above the door (thermal /
 * time-of-flight, no camera). It counts people in and out; staff entering with
 * a staff key card are not counted. The live count is compared with the number
 * of guests checked in to the room in the PMS.
 */
export type RoomDoorEvent = { time: string; dir: "in" | "out" | "staff"; count: number; inside: number; note?: string };
export type RoomLive = {
  id: string;
  floor: number;
  /** Booked and checked in, per the PMS. */
  occupied: boolean;
  outOfOrder: boolean;
  registered: number;
  detected: number;
  checkIn?: string;
  nights?: number;
  kwhToday: number;
  litresToday: number;
  log: RoomDoorEvent[];
};

/** Rough extra use per person per night that is not checked in. */
export const EXTRA_PERSON = { kwh: 3, litres: 150 };
/** Typical use per checked-in guest per day, to compare a room against. */
export const PER_GUEST_DAY = { kwh: 4.6, litres: 240 };

// Rooms with more people than checked in (room → [people detected, guests booked]), and vacant rooms with people inside.
const EXTRA: Record<string, [number, number]> = {
  "714": [4, 2], "302": [3, 2], "509": [4, 2], "711": [3, 1], "716": [5, 2], "905": [3, 2], "118": [3, 1], "620": [3, 2], "408": [2, 1],
};
const VACANT_IN_USE: Record<string, number> = { "707": 2, "812": 1 };
const pad2 = (n: number) => String(n).padStart(2, "0");

export const ROOMS_LIVE: RoomLive[] = (() => {
  const out: RoomLive[] = [];
  for (let f = 1; f <= HOTEL.floors; f++) {
    for (let r = 1; r <= HOTEL.roomsPerFloor; r++) {
      const id = `${f}${pad2(r)}`;
      const h = (k: number) => hash(500 + k, f * 100 + r);
      const outOfOrder = id === "615" || id === "1010";
      let occupied = !outOfOrder && (id in EXTRA || h(1) < (f === 7 ? 0.72 : 0.84));
      if (id in VACANT_IN_USE) occupied = false;
      const registered = id in EXTRA ? EXTRA[id][1] : occupied ? (h(2) < 0.22 ? 1 : h(2) < 0.86 ? 2 : 3) : 0;
      let detected: number;
      if (id in EXTRA) detected = EXTRA[id][0];
      else if (id in VACANT_IN_USE) detected = VACANT_IN_USE[id];
      else if (!occupied) detected = 0;
      else detected = h(3) < 0.45 ? 0 : Math.min(registered, 1 + Math.floor(h(4) * registered)); // many guests are out at 14:30

      // Door log for today, ending at the live count.
      const log: RoomDoorEvent[] = [];
      if (occupied || detected > 0) {
        let inside = 0;
        const steps: { t: number; dir: "in" | "out" | "staff"; n: number }[] = [];
        if (occupied) {
          inside = registered;
          steps.push({ t: 7 * 60 + 40 + Math.floor(h(5) * 60), dir: "out", n: registered });
          steps.push({ t: 9 * 60 + 30 + Math.floor(h(6) * 40), dir: "staff", n: 1 });
          if (detected > 0) steps.push({ t: 12 * 60 + Math.floor(h(7) * 60), dir: "in", n: Math.min(detected, registered) });
          if (detected > registered) steps.push({ t: 13 * 60 + 20 + Math.floor(h(8) * 60), dir: "in", n: detected - registered });
        } else {
          steps.push({ t: 11 * 60 + Math.floor(h(9) * 60), dir: "staff", n: 1 });
          steps.push({ t: 13 * 60 + 10 + Math.floor(h(10) * 70), dir: "in", n: detected });
        }
        for (const st of steps) {
          if (st.dir === "out") inside -= st.n;
          if (st.dir === "in") inside += st.n;
          log.push({
            time: `${pad2(Math.floor(st.t / 60))}:${pad2(st.t % 60)}`,
            dir: st.dir,
            count: st.n,
            inside: Math.max(0, inside),
            note: st.dir === "staff" ? "Housekeeping (staff card), not counted" : undefined,
          });
        }
        log.reverse();
      }

      const people = Math.max(registered, detected);
      const nights = occupied ? 1 + Math.floor(h(11) * 5) : undefined;
      out.push({
        id,
        floor: f,
        occupied,
        outOfOrder,
        registered,
        detected,
        checkIn: occupied ? `${23 - Math.floor(h(12) * 3)} Dec` : undefined,
        nights,
        kwhToday: round(people > 0 ? 2.4 + people * PER_GUEST_DAY.kwh * (0.55 + h(13) * 0.25) : 1.1 + h(13) * 0.4, 1),
        litresToday: Math.round(people > 0 ? people * PER_GUEST_DAY.litres * (0.5 + h(14) * 0.3) : 0),
        log,
      });
    }
  }
  return out;
})();

export type RoomFlag = "extra" | "vacant-in-use" | "ok" | "vacant" | "out-of-order";
export function roomFlag(r: Pick<RoomLive, "occupied" | "outOfOrder" | "registered" | "detected">): RoomFlag {
  if (r.outOfOrder) return "out-of-order";
  if (!r.occupied) return r.detected > 0 ? "vacant-in-use" : "vacant";
  return r.detected > r.registered ? "extra" : "ok";
}
