/**
 * Mock hotel energy data.
 *
 * Everything here is generated from a seeded PRNG and a fixed "now" so the
 * pages prerender identically on server and client. Replace these functions
 * with API calls (TimescaleDB / MQTT ingestion) when real meters come online.
 */

export const HOTEL = {
  name: "Grand Harbour Hotel",
  location: "Singapore",
  rooms: 200,
  floors: 10,
  roomsPerFloor: 20,
};

/** Fixed demo clock: 23 Dec 2026, 14:30 SGT. */
export const NOW = { year: 2026, month: 12, day: 23, hour: 14, minute: 30 };
export const NOW_LABEL = "Wed, 23 Dec 2026 · 14:30";

export const DEFAULT_SETTINGS = {
  tariff: 0.28, // S$ per kWh
  peakTariff: 0.31,
  offPeakTariff: 0.24,
  emissionFactor: 0.412, // kg CO2 per kWh (SG grid average)
  monthlyBudget: 82000, // S$
  waterTariff: 2.74, // S$ per m3
  vacantAcMinutes: 30,
  anomalyThreshold: 20, // % above baseline
  // Version 3 (Green Plan 2030 view). Estimates; confirm with the hotel.
  carbonPrice: 45, // S$ per tonne CO2e (SG carbon tax 2026–27), used as a shadow price
  waterEmission: 0.35, // kg CO2e per m³ supplied (estimate)
  wasteEmission: 0.45, // kg CO2e per kg general waste incinerated (estimate)
  wasteCostPerTonne: 160, // S$ per tonne collected
};
export type Settings = typeof DEFAULT_SETTINGS;

/* ------------------------------------------------------------------ */
/* PRNG                                                                */
/* ------------------------------------------------------------------ */

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rngFor = (...keys: number[]) =>
  mulberry32(keys.reduce((acc, k) => Math.imul(acc ^ k, 2654435761) >>> 0, 7));

const round = (n: number, d = 0) => {
  const f = 10 ** d;
  return Math.round(n * f) / f;
};

/* ------------------------------------------------------------------ */
/* Categories                                                          */
/* ------------------------------------------------------------------ */

export const CATEGORIES = [
  { key: "hvac", label: "Air-con & ventilation", short: "HVAC", color: "var(--s1)" },
  { key: "rooms", label: "Guest rooms", short: "Rooms", color: "var(--s2)" },
  { key: "lighting", label: "Lighting", short: "Lighting", color: "var(--s3)" },
  { key: "kitchen", label: "Kitchen & laundry", short: "Kitchen", color: "var(--s4)" },
  { key: "water", label: "Water heating & pumps", short: "Water", color: "var(--s5)" },
] as const;
export type CategoryKey = (typeof CATEGORIES)[number]["key"];

/** Average kW per category at a typical day. */
const SCALE: Record<CategoryKey, number> = {
  hvac: 250,
  rooms: 85,
  lighting: 55,
  kitchen: 55,
  water: 28,
};

const gauss = (x: number, mu: number, sigma: number) =>
  Math.exp(-((x - mu) ** 2) / (2 * sigma ** 2));

/** Relative hourly shape (≈1.0 average) per category. */
function shape(cat: CategoryKey, h: number): number {
  switch (cat) {
    case "hvac":
      return 0.68 + 0.62 * gauss(h, 14.5, 4.2);
    case "rooms":
      return 0.55 + 0.75 * gauss(h, 21, 2.6) + 0.45 * gauss(h, 7.5, 1.4);
    case "lighting":
      return 0.45 + 1.2 * gauss(h, 21, 2.8) + 0.2 * gauss(h, 6.5, 1.2);
    case "kitchen":
      return (
        0.35 +
        0.9 * gauss(h, 8, 1.4) +
        0.8 * gauss(h, 12.5, 1.3) +
        1.0 * gauss(h, 19.5, 1.6)
      );
    case "water":
      return 0.45 + 1.1 * gauss(h, 7.5, 1.5) + 0.9 * gauss(h, 20.5, 1.8);
  }
}

/* ------------------------------------------------------------------ */
/* Calendar helpers                                                    */
/* ------------------------------------------------------------------ */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function dayInfo(offset: number) {
  // offset 0 = today, -1 = yesterday ...
  const d = new Date(Date.UTC(NOW.year, NOW.month - 1, NOW.day + offset));
  return {
    date: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`,
    label: `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`,
    weekday: WEEKDAYS[d.getUTCDay()],
    weekend: d.getUTCDay() === 0 || d.getUTCDay() === 6,
    month: d.getUTCMonth() + 1,
  };
}

/** Occupancy (0–1) for a day offset. Festive season trending up. */
export function occupancy(offset: number) {
  const info = dayInfo(offset);
  const r = rngFor(11, offset + 1000)();
  const festive = info.month === 12 && offset > -12 ? 0.06 : 0;
  return Math.min(0.97, 0.74 + (info.weekend ? 0.08 : 0) + festive + r * 0.06);
}

/** Weather factor (hotter = more HVAC). */
function heat(offset: number) {
  return 0.93 + rngFor(23, offset + 1000)() * 0.14;
}

/* ------------------------------------------------------------------ */
/* Hourly series                                                       */
/* ------------------------------------------------------------------ */

export type HourPoint = { hour: number; label: string; total: number } & Record<CategoryKey, number>;

export function hourly(offset: number): HourPoint[] {
  const occ = occupancy(offset);
  const ht = heat(offset);
  const rand = rngFor(37, offset + 1000);
  return Array.from({ length: 24 }, (_, h) => {
    const point = { hour: h, label: `${String(h).padStart(2, "0")}:00`, total: 0 } as HourPoint;
    for (const c of CATEGORIES) {
      let factor = 1;
      if (c.key === "hvac") factor = ht * (0.82 + occ * 0.25);
      if (c.key === "rooms" || c.key === "water") factor = 0.35 + occ * 0.8;
      if (c.key === "kitchen") factor = 0.6 + occ * 0.5;
      // Floor 7 air-con waste pattern: extra overnight HVAC load
      if (c.key === "hvac" && (h < 6 || h > 22)) factor *= 1.06;
      const kw = SCALE[c.key] * shape(c.key, h) * factor * (0.95 + rand() * 0.1);
      point[c.key] = round(kw, 1);
      point.total += kw;
    }
    point.total = round(point.total, 1);
    return point;
  });
}

export const todayHourly = hourly(0);
export const yesterdayHourly = hourly(-1);

/** Today's curve: actual up to now, forecast after. */
export const todayCurve = todayHourly.map((p, i) => ({
  label: p.label,
  hour: p.hour,
  actual: p.hour <= NOW.hour ? p.total : null,
  forecast: p.hour >= NOW.hour ? round(p.total * 1.01, 1) : null,
  yesterday: yesterdayHourly[i].total,
}));

/* ------------------------------------------------------------------ */
/* Daily series (last 30 days incl. today)                             */
/* ------------------------------------------------------------------ */

export type DayPoint = {
  offset: number;
  date: string;
  label: string;
  weekday: string;
  occupancy: number;
  roomNights: number;
  total: number;
  cost: number;
  peakKw: number;
  waterM3: number;
} & Record<CategoryKey, number>;

function sumHours(hours: HourPoint[], uptoHour = 23) {
  const out = { total: 0, peak: 0 } as { total: number; peak: number } & Record<CategoryKey, number>;
  for (const c of CATEGORIES) out[c.key] = 0;
  for (const p of hours) {
    if (p.hour > uptoHour) break;
    for (const c of CATEGORIES) out[c.key] += p[c.key];
    out.total += p.total;
    out.peak = Math.max(out.peak, p.total);
  }
  return out;
}

export function buildDaily(days = 30, tariff = DEFAULT_SETTINGS.tariff): DayPoint[] {
  return Array.from({ length: days }, (_, i) => {
    const offset = i - (days - 1);
    const info = dayInfo(offset);
    const s = sumHours(hourly(offset), offset === 0 ? NOW.hour : 23);
    const occ = occupancy(offset);
    const p = {
      offset,
      date: info.date,
      label: info.label,
      weekday: info.weekday,
      occupancy: round(occ * 100, 1),
      roomNights: Math.round(occ * HOTEL.rooms),
      total: round(s.total),
      cost: round(s.total * tariff),
      peakKw: round(s.peak),
      waterM3: round((95 + occ * 70) * (0.96 + rngFor(41, offset + 1000)() * 0.08) * (offset === 0 ? (NOW.hour + 1) / 24 : 1), 1),
    } as DayPoint;
    for (const c of CATEGORIES) p[c.key] = round(s[c.key]);
    return p;
  });
}

/** Full history from 1 Jan 2026 to today (for custom-range reports). */
export const HISTORY_START = "2026-01-01";
export const TODAY_ISO = "2026-12-23";
const HISTORY_DAYS =
  (Date.UTC(NOW.year, NOW.month - 1, NOW.day) - Date.UTC(NOW.year, 0, 1)) / 86400000 + 1;
export const history = buildDaily(HISTORY_DAYS);

/** Last 30 days incl. today. */
export const daily = history.slice(-30);
export const today = daily[daily.length - 1];
export const yesterday = daily[daily.length - 2];

/** Month-to-date (1–23 Dec) */
export const mtd = (() => {
  const days = daily.filter((d) => d.date.startsWith("2026-12"));
  const total = days.reduce((a, d) => a + d.total, 0);
  const roomNights = days.reduce((a, d) => a + d.roomNights, 0);
  return { days: days.length, total: round(total), roomNights };
})();

/** Same-time-yesterday comparison for "today so far". */
export const yesterdaySameTime = round(sumHours(yesterdayHourly, NOW.hour).total);

/* ------------------------------------------------------------------ */
/* Heatmap: hour × weekday average kW over last 28 days                 */
/* ------------------------------------------------------------------ */

export const heatmap = (() => {
  const grid: Record<string, number[]> = {};
  const counts: Record<string, number> = {};
  for (let off = -28; off < 0; off++) {
    const wd = dayInfo(off).weekday;
    const hrs = hourly(off);
    grid[wd] ??= Array(24).fill(0);
    counts[wd] = (counts[wd] ?? 0) + 1;
    hrs.forEach((p, h) => (grid[wd][h] += p.total));
  }
  const order = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  return order.map((wd) => ({ weekday: wd, values: grid[wd].map((v) => round(v / counts[wd])) }));
})();

/* ------------------------------------------------------------------ */
/* Monthly: baseline vs actual (savings verification)                  */
/* ------------------------------------------------------------------ */

/** System went live (monitoring) Jul 2026, alerts on from Aug. */
export const monthly = MONTHS.map((m, i) => {
  const rand = rngFor(53, i);
  const seasonal = 1 + 0.06 * Math.sin(((i - 2) / 12) * Math.PI * 2);
  const baseline = round(370000 * seasonal * (0.98 + rand() * 0.04));
  const savingPct = i < 7 ? 0 : [0.05, 0.08, 0.1, 0.12, 0.13][i - 7];
  const actual = round(baseline * (1 - savingPct) * (0.99 + rand() * 0.02));
  const partial = i === 11 ? NOW.day / 31 : 1;
  return {
    month: m,
    baseline: round(baseline * partial),
    actual: round(actual * partial),
    live: i >= 6,
    partial: i === 11,
  };
});

/* ------------------------------------------------------------------ */
/* Floors & rooms                                                      */
/* ------------------------------------------------------------------ */

export type RoomStatus = "occupied" | "vacant" | "out-of-order";
export type Room = {
  id: string;
  floor: number;
  status: RoomStatus;
  acOn: boolean;
  setpoint: number;
  temp: number;
  kwhToday: number;
  lastMotionMin: number;
  waste: boolean;
};

export const rooms: Room[] = (() => {
  const out: Room[] = [];
  for (let f = 1; f <= HOTEL.floors; f++) {
    for (let r = 1; r <= HOTEL.roomsPerFloor; r++) {
      const rand = rngFor(61, f, r);
      const x = rand();
      // Level 7 (west-facing) sells less and guests leave A/C on at checkout.
      const occRate = f === 7 ? 0.7 : 0.84;
      const status: RoomStatus = x < 0.015 ? "out-of-order" : x < occRate ? "occupied" : "vacant";
      const wasteBias = f === 7 ? 0.85 : 0.22;
      const acOn = status === "occupied" ? rand() < 0.7 : status === "vacant" ? rand() < wasteBias : false;
      const setpoint = acOn ? Math.round(20 + rand() * 5) : 25;
      const waste = status === "vacant" && acOn;
      out.push({
        id: `${f}${String(r).padStart(2, "0")}`,
        floor: f,
        status,
        acOn,
        setpoint,
        temp: round(acOn ? setpoint + rand() * 1.5 : 27 + rand() * 2, 1),
        kwhToday: round((status === "occupied" ? 9 : waste ? 7.5 : 1.2) * (0.8 + rand() * 0.4), 1),
        lastMotionMin: status === "occupied" ? Math.round(rand() * 90) : Math.round(120 + rand() * 600),
        waste,
      });
    }
  }
  return out;
})();

export const floors = Array.from({ length: HOTEL.floors }, (_, i) => {
  const f = i + 1;
  const fr = rooms.filter((r) => r.floor === f);
  const occupied = fr.filter((r) => r.status === "occupied").length;
  const kwh = fr.reduce((a, r) => a + r.kwhToday, 0) + 38; // + corridor/common
  const waste = fr.filter((r) => r.waste).length;
  return {
    floor: f,
    name: `Level ${f}`,
    occupied,
    kwh: round(kwh),
    kwhPerOccRoom: round(kwh / Math.max(occupied, 1), 1),
    waste,
  };
});

/* ------------------------------------------------------------------ */
/* Devices                                                             */
/* ------------------------------------------------------------------ */

export type Device = {
  id: string;
  name: string;
  type: "Energy meter" | "Water meter" | "Occupancy" | "Temp/Humidity" | "Smart relay" | "Pressure" | "Gateway";
  location: string;
  protocol: "Modbus RTU" | "Modbus TCP" | "Wi-Fi" | "LoRaWAN" | "Zigbee" | "Ethernet";
  status: "online" | "offline" | "warning";
  battery: number | null;
  lastSeen: string;
  reading: string;
  firmware: string;
};

export const devices: Device[] = [
  { id: "GW-01", name: "Edge gateway – B1 plant room", type: "Gateway", location: "Basement 1", protocol: "Ethernet", status: "online", battery: null, lastSeen: "now", reading: "142 devices", firmware: "2.4.1" },
  { id: "EM-001", name: "Main incomer MSB-1", type: "Energy meter", location: "Basement 1", protocol: "Modbus TCP", status: "online", battery: null, lastSeen: "now", reading: `${todayHourly[NOW.hour].total} kW`, firmware: "1.8.0" },
  { id: "EM-010", name: "Chiller 1", type: "Energy meter", location: "Roof", protocol: "Modbus RTU", status: "online", battery: null, lastSeen: "now", reading: "118 kW", firmware: "1.8.0" },
  { id: "EM-011", name: "Chiller 2", type: "Energy meter", location: "Roof", protocol: "Modbus RTU", status: "warning", battery: null, lastSeen: "now", reading: "131 kW", firmware: "1.8.0" },
  { id: "EM-012", name: "Chiller 3 (standby)", type: "Energy meter", location: "Roof", protocol: "Modbus RTU", status: "online", battery: null, lastSeen: "now", reading: "0 kW", firmware: "1.8.0" },
  { id: "EM-020", name: "AHU lobby", type: "Energy meter", location: "Level 1", protocol: "Modbus RTU", status: "online", battery: null, lastSeen: "now", reading: "22 kW", firmware: "1.8.0" },
  { id: "EM-030", name: "Main kitchen DB", type: "Energy meter", location: "Level 1", protocol: "Modbus RTU", status: "online", battery: null, lastSeen: "now", reading: "41 kW", firmware: "1.8.0" },
  { id: "EM-031", name: "Laundry DB", type: "Energy meter", location: "Basement 1", protocol: "Modbus RTU", status: "online", battery: null, lastSeen: "now", reading: "19 kW", firmware: "1.8.0" },
  { id: "EM-040", name: "Lifts 1–4", type: "Energy meter", location: "Roof", protocol: "Modbus RTU", status: "online", battery: null, lastSeen: "now", reading: "14 kW", firmware: "1.8.0" },
  { id: "EM-050", name: "Pool & hot-water pumps", type: "Energy meter", location: "Level 4", protocol: "Modbus RTU", status: "online", battery: null, lastSeen: "now", reading: "11 kW", firmware: "1.8.0" },
  ...Array.from({ length: 10 }, (_, i): Device => ({
    id: `EM-1${String(i + 1).padStart(2, "0")}`,
    name: `Floor sub-meter L${i + 1}`,
    type: "Energy meter",
    location: `Level ${i + 1}`,
    protocol: "Wi-Fi",
    status: i === 5 ? "offline" : "online",
    battery: null,
    lastSeen: i === 5 ? "47 min ago" : "now",
    reading: i === 5 ? "—" : `${floors[i].kwh} kWh today`,
    firmware: i === 5 ? "1.2.3" : "1.3.0",
  })),
  { id: "WM-001", name: "Water main", type: "Water meter", location: "Basement 1", protocol: "LoRaWAN", status: "online", battery: 82, lastSeen: "2 min ago", reading: "6.4 m³/h", firmware: "3.0.2" },
  { id: "WM-003", name: "Water riser L3", type: "Water meter", location: "Level 3", protocol: "LoRaWAN", status: "warning", battery: 64, lastSeen: "4 min ago", reading: "0.9 m³/h", firmware: "3.0.2" },
  { id: "PS-001", name: "Booster pump pressure", type: "Pressure", location: "Basement 1", protocol: "LoRaWAN", status: "online", battery: 71, lastSeen: "1 min ago", reading: "3.8 bar", firmware: "1.1.0" },
  { id: "OC-7xx", name: "Room occupancy L7 (20)", type: "Occupancy", location: "Level 7", protocol: "Zigbee", status: "online", battery: 58, lastSeen: "now", reading: `${rooms.filter((r) => r.floor === 7 && r.status === "occupied").length}/20 occupied`, firmware: "2.0.5" },
  { id: "OC-2xx", name: "Room occupancy L2 (20)", type: "Occupancy", location: "Level 2", protocol: "Zigbee", status: "warning", battery: 14, lastSeen: "now", reading: `${rooms.filter((r) => r.floor === 2 && r.status === "occupied").length}/20 occupied`, firmware: "2.0.5" },
  { id: "TH-101", name: "Lobby temp/humidity", type: "Temp/Humidity", location: "Level 1", protocol: "Zigbee", status: "online", battery: 90, lastSeen: "now", reading: "23.4°C · 58%", firmware: "1.4.0" },
  { id: "SR-701", name: "Corridor lighting relay L7", type: "Smart relay", location: "Level 7", protocol: "Wi-Fi", status: "online", battery: null, lastSeen: "now", reading: "ON · 2.1 kW", firmware: "1.0.9" },
];

/* ------------------------------------------------------------------ */
/* Alerts                                                              */
/* ------------------------------------------------------------------ */

export type Severity = "critical" | "serious" | "warning" | "info";
export type Alert = {
  id: string;
  severity: Severity;
  title: string;
  detail: string;
  location: string;
  category: string;
  time: string;
  status: "open" | "acknowledged" | "resolved";
  source: "AI" | "Rule" | "Device";
  estCostPerDay?: number;
};

const vacantAcRooms = rooms.filter((r) => r.waste);

export const alerts: Alert[] = [
  {
    id: "AL-2041",
    severity: "critical",
    title: "Possible water leak – riser L3",
    detail: "Flow of 0.9 m³/h for 4 h between 01:00–05:00 with no occupancy on the riser zone. Normal night flow is under 0.1 m³/h.",
    location: "Level 3 riser",
    category: "Water",
    time: "05:12",
    status: "open",
    source: "AI",
    estCostPerDay: 59,
  },
  {
    id: "AL-2040",
    severity: "serious",
    title: `${vacantAcRooms.length} vacant rooms with air-con running`,
    detail: `PMS reports vacant, no motion for over 30 min: ${vacantAcRooms.slice(0, 6).map((r) => r.id).join(", ")}${vacantAcRooms.length > 6 ? "…" : ""}. Level 7 accounts for ${vacantAcRooms.filter((r) => r.floor === 7).length}.`,
    location: "Multiple floors",
    category: "HVAC",
    time: "14:05",
    status: "open",
    source: "Rule",
    estCostPerDay: round(vacantAcRooms.length * 7.5 * DEFAULT_SETTINGS.tariff),
  },
  {
    id: "AL-2039",
    severity: "serious",
    title: "Chiller 2 drawing 18% above baseline",
    detail: "kW per ton of cooling has risen steadily for 9 days. Likely fouled condenser coil. Suggest servicing.",
    location: "Roof plant",
    category: "HVAC",
    time: "11:40",
    status: "acknowledged",
    source: "AI",
    estCostPerDay: 64,
  },
  {
    id: "AL-2038",
    severity: "warning",
    title: "Kitchen combi oven on outside service hours",
    detail: "Combi oven 2 drew 9 kW from 02:10 to 04:30. No breakfast prep scheduled before 05:00.",
    location: "Main kitchen",
    category: "Kitchen",
    time: "04:31",
    status: "open",
    source: "AI",
    estCostPerDay: 6,
  },
  {
    id: "AL-2037",
    severity: "warning",
    title: "Floor sub-meter L6 offline",
    detail: "No data for 47 minutes. Check Wi-Fi signal or power at DB-L6.",
    location: "Level 6",
    category: "Device",
    time: "13:43",
    status: "open",
    source: "Device",
  },
  {
    id: "AL-2036",
    severity: "warning",
    title: "Occupancy sensor battery low (14%)",
    detail: "Zigbee occupancy sensors on Level 2 need batteries replaced within ~10 days.",
    location: "Level 2",
    category: "Device",
    time: "09:00",
    status: "open",
    source: "Device",
  },
  {
    id: "AL-2035",
    severity: "info",
    title: "Corridor lights on in daylight – L7",
    detail: "Corridor relay L7 stayed ON from 09:00 with daylight sensor above 800 lux.",
    location: "Level 7",
    category: "Lighting",
    time: "09:20",
    status: "resolved",
    source: "Rule",
    estCostPerDay: 4,
  },
  {
    id: "AL-2034",
    severity: "info",
    title: "December budget tracking 3% over",
    detail: "Forecast month-end spend is above the S$82,000 budget due to festive occupancy.",
    location: "Hotel",
    category: "Budget",
    time: "08:00",
    status: "acknowledged",
    source: "AI",
  },
];

/* ------------------------------------------------------------------ */
/* Water (hourly today)                                                */
/* ------------------------------------------------------------------ */

export const waterHourly = Array.from({ length: 24 }, (_, h) => {
  const rand = rngFor(71, h);
  const usage = 2.2 + 6.5 * gauss(h, 8, 1.6) + 5.5 * gauss(h, 20.5, 2) + 2 * gauss(h, 13, 2);
  const leak = h >= 1 && h <= 5 ? 0.9 : 0; // L3 leak
  return {
    label: `${String(h).padStart(2, "0")}:00`,
    hour: h,
    m3: h <= NOW.hour ? round(usage * (0.92 + rand() * 0.16) + leak, 2) : null,
  };
});

/* ------------------------------------------------------------------ */
/* AI                                                                  */
/* ------------------------------------------------------------------ */

export const recommendations = [
  {
    id: "R-11",
    title: "Auto-switch A/C to 26°C in vacant rooms after 30 min",
    detail: `Based on PMS + motion data, ${vacantAcRooms.length} rooms are vacant with A/C on right now. Linking key-card/PMS status to room thermostats removes this waste.`,
    saving: 3150,
    confidence: 92,
    effort: "Medium",
    category: "HVAC",
    status: "proposed" as const,
  },
  {
    id: "R-10",
    title: "Service Chiller 2 condenser coil",
    detail: "Efficiency has dropped 18% over 9 days. Restoring kW/ton to baseline saves electricity and extends compressor life.",
    saving: 1920,
    confidence: 87,
    effort: "Low",
    category: "HVAC",
    status: "approved" as const,
  },
  {
    id: "R-09",
    title: "Raise lobby & corridor setpoint from 22°C to 24°C, 23:00–06:00",
    detail: "Footfall in the lobby after 23:00 is under 5% of peak. Each 1°C raise cuts cooling load about 6%.",
    saving: 1240,
    confidence: 81,
    effort: "Low",
    category: "HVAC",
    status: "proposed" as const,
  },
  {
    id: "R-08",
    title: "Shift laundry tumble-dryer runs to off-peak (23:00–07:00)",
    detail: "62% of dryer kWh runs between 10:00 and 16:00. Moving to off-peak tariff saves on cost at no change in kWh.",
    saving: 860,
    confidence: 76,
    effort: "Low",
    category: "Kitchen",
    status: "proposed" as const,
  },
  {
    id: "R-07",
    title: "Fix water leak on L3 riser",
    detail: "Night-time flow pattern shows ~22 m³/day lost. Engineering ticket auto-created.",
    saving: 1780,
    confidence: 90,
    effort: "Low",
    category: "Water",
    status: "in-progress" as const,
  },
  {
    id: "R-06",
    title: "Daylight-linked corridor lighting on L5–L10",
    detail: "Same issue as L7 likely on other floors facing west. Install lux sensors on relays.",
    saving: 540,
    confidence: 68,
    effort: "Medium",
    category: "Lighting",
    status: "proposed" as const,
  },
];

export const workflows = [
  { name: "Vacant room A/C waste", trigger: "PMS vacant + no motion 30 min + A/C on", action: "Alert housekeeping → auto set 26°C (after approval)", runs: 412, savedKwh: 3820, enabled: true, mode: "Approve first" },
  { name: "Anomaly detection", trigger: "Equipment kW > baseline by 20%", action: "Alert engineering + create work order", runs: 37, savedKwh: 2410, enabled: true, mode: "Auto alert" },
  { name: "Night water leak", trigger: "Flow > 0.3 m³/h, 01:00–05:00, no occupancy", action: "Critical alert to duty engineer", runs: 3, savedKwh: 0, enabled: true, mode: "Auto alert" },
  { name: "Budget forecast", trigger: "Daily 08:00", action: "Forecast month-end cost, warn if > budget", runs: 23, savedKwh: 0, enabled: true, mode: "Auto report" },
  { name: "Monthly AI report", trigger: "1st of month 07:00", action: "LLM writes management summary + PDF to GM", runs: 5, savedKwh: 0, enabled: true, mode: "Auto report" },
  { name: "Predictive maintenance", trigger: "Efficiency trend down 10% over 7 days", action: "Schedule servicing ticket", runs: 6, savedKwh: 1290, enabled: true, mode: "Approve first" },
  { name: "Auto lighting off (daylight)", trigger: "Lux > 800 + corridor relay ON", action: "Switch relay OFF", runs: 0, savedKwh: 0, enabled: false, mode: "Auto control" },
];

/* ------------------------------------------------------------------ */
/* Formatting                                                          */
/* ------------------------------------------------------------------ */

export const fmt = (n: number, d = 0) =>
  n.toLocaleString("en-SG", { minimumFractionDigits: d, maximumFractionDigits: d });
export const money = (n: number, d = 0) => `S$${fmt(n, d)}`;
export const pct = (n: number, d = 1) => `${n > 0 ? "+" : ""}${fmt(n, d)}%`;
