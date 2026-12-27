/**
 * Version 2 data: sub-metering coverage, energy mix (solar / battery / genset),
 * water leaks & charges, latency SLAs, occupancy-normalised cost, data
 * dictionary and the AI agent. Mock values; deterministic for prerendering.
 */
import { DEFAULT_SETTINGS, NOW, todayHourly, yesterday } from "./data";

export const APP_NAME = "Hospitality Energy & Sustainability Platform";
export const APP_SHORT = "HESP";
export const VERSION = { current: "3.0", released: "26 Dec 2026" };
/**
 * Show versions 1.0 and 2.0 (version switcher, login buttons, /versions page).
 * Off: only version 3.0 is shown and /v1, /v2 and /versions redirect to "/".
 * Keep in step with SHOW_OLD_VERSIONS in next.config.ts.
 */
export const SHOW_OLD_VERSIONS = false;
/** All versions, kept side by side in the app so they can be compared. */
export const VERSIONS = [
  { id: "1.0", released: "23 Dec 2026", home: "/v1", name: "EnergyLens", sub: "Original dashboard" },
  { id: "2.0", released: "26 Dec 2026", home: "/v2", name: "HESP", sub: "Reviewer upgrade" },
  { id: "3.0", released: "26 Dec 2026", home: "/", name: "HESP", sub: "Management · Green Plan 2030" },
] as const;
export type VersionId = (typeof VERSIONS)[number]["id"];

const round = (n: number, d = 0) => Math.round(n * 10 ** d) / 10 ** d;
const gauss = (x: number, mu: number, s: number) => Math.exp(-((x - mu) ** 2) / (2 * s * s));

/* ------------------------------------------------------------------ */
/* 1. Multi-utility data schema (future-proof)                         */
/* ------------------------------------------------------------------ */

export type Utility = "electricity" | "water" | "gas" | "chilled-water" | "solar" | "battery" | "genset";

/** One reading from any meter, any utility. Stored in a single time-series table. */
export type UtilityReading = {
  ts: string; // ISO time, UTC
  meterId: string;
  utility: Utility;
  quantity: "power" | "energy" | "flow" | "volume" | "state-of-charge" | "pressure";
  value: number;
  unit: "kW" | "kWh" | "m³/h" | "m³" | "%" | "bar";
  asset: string; // e.g. "Chiller 2", "Riser L3"
  quality: "measured" | "estimated" | "missing";
};

export const SCHEMA_FIELDS: { field: keyof UtilityReading; example: string; note: string }[] = [
  { field: "ts", example: "2026-12-26T06:30:03Z", note: "Reading time (UTC); shown in SGT" },
  { field: "meterId", example: "EM-011", note: "Links to the device register" },
  { field: "utility", example: "electricity | water | gas | chilled-water | solar | battery | genset", note: "New utilities need no schema change" },
  { field: "quantity", example: "power | energy | flow | volume | state-of-charge", note: "What is measured" },
  { field: "value", example: "131.4", note: "Numeric value" },
  { field: "unit", example: "kW | kWh | m³/h | m³ | %", note: "Unit of the value" },
  { field: "asset", example: "Chiller 2", note: "Asset the meter belongs to (for breakdowns)" },
  { field: "quality", example: "measured | estimated | missing", note: "Flags gaps and estimated (blind-spot) values" },
];

/* ------------------------------------------------------------------ */
/* 2. Sub-metering coverage & blind spots                              */
/* ------------------------------------------------------------------ */

export type CoverageStatus = "metered" | "partial" | "unmetered";
export type AssetLoad = {
  asset: string;
  group: "HVAC" | "Lighting" | "Kitchen & laundry" | "Guest rooms" | "Lifts & pumps" | "Back-of-house";
  kw: number;
  status: CoverageStatus;
  meters: string;
  phase: "Installed" | "Phase 1 (MVP)" | "Phase 2";
  action?: string;
  cost?: number; // S$ to meter
  share?: number; // metered share when partial (0–1)
};

export const ASSET_LOADS: AssetLoad[] = [
  { asset: "Chillers 1–3", group: "HVAC", kw: 249, status: "metered", meters: "EM-010, EM-011, EM-012", phase: "Installed" },
  { asset: "AHU lobby", group: "HVAC", kw: 22, status: "metered", meters: "EM-020", phase: "Installed" },
  { asset: "AHUs 2–4 (ballroom, F&B, gym)", group: "HVAC", kw: 34, status: "unmetered", meters: "—", phase: "Phase 1 (MVP)", action: "3 × CT energy meters on AHU starters", cost: 2400 },
  { asset: "Cooling tower fans & condenser pumps", group: "HVAC", kw: 26, status: "unmetered", meters: "—", phase: "Phase 1 (MVP)", action: "1 × multi-circuit meter at plant MCC", cost: 1800 },
  { asset: "Guest floors L1–L10 (FCU, sockets)", group: "Guest rooms", kw: 96, status: "partial", meters: "EM-101…EM-110 (L6 offline)", phase: "Installed", action: "Repair L6 meter (offline 47 min)", share: 0.9 },
  { asset: "Corridor & lobby lighting", group: "Lighting", kw: 19, status: "partial", meters: "SR-701 (L7 only)", phase: "Phase 1 (MVP)", action: "Lighting DB meter per floor (10 ×)", cost: 6500, share: 0.1 },
  { asset: "Façade & landscape lighting", group: "Lighting", kw: 9, status: "unmetered", meters: "—", phase: "Phase 2", action: "Smart relay with metering", cost: 900 },
  { asset: "Main kitchen", group: "Kitchen & laundry", kw: 41, status: "metered", meters: "EM-030", phase: "Installed" },
  { asset: "Laundry", group: "Kitchen & laundry", kw: 19, status: "metered", meters: "EM-031", phase: "Installed" },
  { asset: "Lifts 1–4", group: "Lifts & pumps", kw: 14, status: "metered", meters: "EM-040", phase: "Installed" },
  { asset: "Pool & hot-water pumps", group: "Lifts & pumps", kw: 11, status: "metered", meters: "EM-050", phase: "Installed" },
  { asset: "Back-of-house (offices, IT room, staff areas)", group: "Back-of-house", kw: 18, status: "unmetered", meters: "—", phase: "Phase 1 (MVP)", action: "1 × meter on BOH distribution board", cost: 1200 },
];

export const MAIN_INCOMER_KW = ASSET_LOADS.reduce((a, x) => a + x.kw, 0);
/** kW actually measured by sub-meters (partial assets count by their metered share). */
export const meteredKw = (list: AssetLoad[]) =>
  list.reduce((a, x) => a + (x.status === "metered" ? x.kw : x.status === "partial" ? x.kw * (x.share ?? 0.5) : 0), 0);

/** Metered share per load-profile category, used to split out the estimated (blind-spot) load. */
export const CATEGORY_COVERAGE = { hvac: 0.82, rooms: 0.9, lighting: 0.25, kitchen: 1, water: 1 } as const;
export const COVERAGE_NOW = round((meteredKw(ASSET_LOADS) / MAIN_INCOMER_KW) * 100);
export const COVERAGE_AFTER_PHASE1 = round(
  (meteredKw(ASSET_LOADS.map((x) => (x.phase === "Phase 1 (MVP)" ? { ...x, status: "metered" as const } : x))) / MAIN_INCOMER_KW) * 100,
);
export const PHASE1_COST = ASSET_LOADS.filter((x) => x.phase === "Phase 1 (MVP)").reduce((a, x) => a + (x.cost ?? 0), 0);

/* ------------------------------------------------------------------ */
/* 3. Energy mix: grid, rooftop solar, battery, standby genset          */
/* ------------------------------------------------------------------ */

export const ENERGY_ASSETS = {
  solarKwp: 120,
  batteryKwh: 200,
  batteryKw: 100,
  gensetKva: 500,
};

export const energyMix = todayHourly.map((p) => {
  const h = p.hour;
  const solar = round(ENERGY_ASSETS.solarKwp * 0.82 * gauss(h, 13, 2.6) * (h >= 7 && h <= 19 ? 1 : 0), 1);
  // Battery: charge off-peak 00–05 (negative = charging), discharge in the evening peak 18–21.
  const battery = h <= 5 ? -33 : h >= 18 && h <= 21 ? 80 : 0;
  const genset = 0;
  const grid = round(p.total - solar - battery - genset, 1);
  return { label: p.label, hour: h, load: p.total, solar, battery, grid, genset, actual: h <= NOW.hour };
});

const sumTo = (key: "load" | "solar" | "grid", upto = NOW.hour) => energyMix.filter((x) => x.hour <= upto).reduce((a, x) => a + x[key], 0);
export const MIX_TODAY = (() => {
  const load = sumTo("load");
  const solar = sumTo("solar");
  const grid = sumTo("grid");
  const battDischarge = energyMix.filter((x) => x.hour <= NOW.hour && x.battery > 0).reduce((a, x) => a + x.battery, 0);
  const battCharge = -energyMix.filter((x) => x.hour <= NOW.hour && x.battery < 0).reduce((a, x) => a + x.battery, 0);
  return {
    load: round(load),
    solar: round(solar),
    grid: round(grid),
    battDischarge: round(battDischarge),
    battCharge: round(battCharge),
    renewableShare: round((solar / load) * 100, 1),
    co2AvoidedKg: round(solar * DEFAULT_SETTINGS.emissionFactor),
    netCo2Kg: round(grid * DEFAULT_SETTINGS.emissionFactor),
    soc: 64,
  };
})();

export const INTEGRATIONS: { system: string; vendors: string; protocol: string; data: string; status: "Supported" | "Planned" | "Needs vendor API key" }[] = [
  { system: "Solar inverters", vendors: "SMA, Huawei, SolarEdge, Fronius", protocol: "Modbus TCP (SunSpec) or vendor cloud API", data: "kW, kWh, inverter faults", status: "Supported" },
  { system: "Battery storage (BESS)", vendors: "Most BMS / PCS controllers", protocol: "Modbus TCP", data: "Charge/discharge kW, state of charge, alarms", status: "Supported" },
  { system: "Standby generator", vendors: "ComAp, Deep Sea controllers", protocol: "Modbus RTU via gateway", data: "Run hours, kW, fuel level, test runs", status: "Planned" },
  { system: "Utility smart meter (grid)", vendors: "SP Group meter data", protocol: "Daily file / API", data: "Billing kWh, 30-min intervals", status: "Needs vendor API key" },
  { system: "EV chargers", vendors: "OCPP 1.6 / 2.0.1 chargers", protocol: "OCPP", data: "Sessions, kWh", status: "Planned" },
];

/* ------------------------------------------------------------------ */
/* 4. Water: charges, leaks and savings                                */
/* ------------------------------------------------------------------ */

/** Illustrative split of the S$2.74/m³ all-in water price. */
export const WATER_CHARGES = [
  { item: "Water tariff", perM3: 1.43 },
  { item: "Water conservation tax", perM3: 0.71 },
  { item: "Used water fee (sewerage)", perM3: 0.6 },
];

export type LeakStatus = "detected" | "verified" | "repairing" | "fixed";
export type Leak = {
  id: string;
  location: string;
  how: string;
  detected: string;
  lossM3Day: number;
  status: LeakStatus;
  fix: string;
  ticket: string;
  fixedDaysAgo?: number;
};

export const LEAKS: Leak[] = [
  {
    id: "LK-031",
    location: "Riser L3 (guest floor supply)",
    how: "Night flow stayed 0.9 m³/h above normal, 01:00–05:00, no occupancy",
    detected: "21 Dec 02:10",
    lossM3Day: 21.6,
    status: "repairing",
    fix: "Replace failed float valve in the L3 break tank. Plumber booked 27 Dec.",
    ticket: "WO-2288",
  },
  {
    id: "LK-033",
    location: "Room 714 toilet cistern",
    how: "Room water meter flowing while room empty for 6 h",
    detected: "Today 03:40",
    lossM3Day: 0.9,
    status: "verified",
    fix: "Housekeeping to replace flapper valve during next turn-down.",
    ticket: "WO-2302",
  },
  {
    id: "LK-027",
    location: "Pool balance tank overflow",
    how: "Pool make-up flow 3× normal after backwash",
    detected: "9 Dec 06:00",
    lossM3Day: 6.4,
    status: "fixed",
    fix: "Re-seated overflow valve and adjusted level sensor.",
    ticket: "WO-2241",
    fixedDaysAgo: 14,
  },
  {
    id: "LK-019",
    location: "Kitchen pre-rinse spray valve",
    how: "Continuous flow between 23:00 and 05:00",
    detected: "28 Nov 23:30",
    lossM3Day: 1.8,
    status: "fixed",
    fix: "Replaced with low-flow self-closing valve.",
    ticket: "WO-2199",
    fixedDaysAgo: 25,
  },
];

/* ------------------------------------------------------------------ */
/* 5. Data freshness / latency SLAs                                    */
/* ------------------------------------------------------------------ */

export const LATENCY = [
  { stream: "Operational alerts", detail: "A/C waste, leaks, power spikes", sla: "≤ 5 s", actual: "1.8 s", ok: true },
  { stream: "Live monitor", detail: "Main incomer and sub-meters", sla: "≤ 3 s", actual: "3 s", ok: true },
  { stream: "Equipment health", detail: "Chiller kW/RT, degradation trends", sla: "≤ 1 min", actual: "1 min", ok: true },
  { stream: "Water meters (LoRaWAN)", detail: "Battery meters, 15-min uplinks", sla: "≤ 15 min", actual: "16 min", ok: false },
  { stream: "Dashboards & reports", detail: "Charts, rankings, heatmaps", sla: "≤ 15 min", actual: "4 min", ok: true },
  { stream: "Financial roll-ups", detail: "Cost, budget, cost per room night", sla: "Daily 02:00 · monthly 1st", actual: "Ran today 02:00", ok: true },
];

/* ------------------------------------------------------------------ */
/* 6. Occupancy-normalised cost (CPOR)                                 */
/* ------------------------------------------------------------------ */

export const CPOR = (() => {
  const elec = yesterday.cost;
  const water = round(yesterday.waterM3 * DEFAULT_SETTINGS.waterTariff);
  const nights = yesterday.roomNights;
  return { elec, water, nights, value: round((elec + water) / nights, 2), date: yesterday.label };
})();
export const PMS = { name: "Property Management System (PMS)", status: "Connected", lastSync: "5 min ago", feed: "Occupied rooms, check-ins/outs, out-of-order rooms" };

/* ------------------------------------------------------------------ */
/* 7. Data dictionary (sign-off before sprint commitment)              */
/* ------------------------------------------------------------------ */

export type Term = {
  term: string;
  definition: string;
  options?: string;
  proposed: string;
  owner: string;
  status: "Signed off" | "Pending hotel sign-off" | "Blocker";
};

export const DICTIONARY: Term[] = [
  {
    term: "Live",
    definition: "How fresh a reading must be to be called live.",
    options: "Sub-second · 3 s · 1 min · 15-min interval · billing cycle",
    proposed: "≤ 3 s for the Live monitor and alerts; 15 min for dashboards; daily for finance.",
    owner: "Chief Engineer",
    status: "Blocker",
  },
  {
    term: "Rooms",
    definition: "Which spaces the Rooms & floors view and room KPIs cover.",
    options: "Billable guest rooms only · + suites · + out-of-order rooms · + common / back-of-house",
    proposed: "All 200 keys incl. suites. Out-of-order rooms shown but excluded from occupancy. Common/BOH reported separately.",
    owner: "Director of Rooms",
    status: "Blocker",
  },
  {
    term: "Occupied room night",
    definition: "One guest room sold and occupied for one night, from the PMS night audit.",
    proposed: "PMS night-audit count; complimentary rooms included, house-use excluded.",
    owner: "Revenue Manager",
    status: "Pending hotel sign-off",
  },
  {
    term: "Utility cost per occupied room night",
    definition: "Main occupancy-normalised cost KPI.",
    proposed: "(Electricity cost + water cost) ÷ occupied room nights, per day and month.",
    owner: "Director of Finance",
    status: "Pending hotel sign-off",
  },
  {
    term: "Blind spot",
    definition: "Load that is not measured by any sub-meter and is estimated from the main incomer.",
    proposed: "Main incomer − sum of sub-meters; target < 10% after Phase 1.",
    owner: "Chief Engineer",
    status: "Signed off",
  },
  {
    term: "Net usage",
    definition: "Energy drawn from the grid after on-site solar and battery.",
    proposed: "Building load − solar − battery discharge + battery charge.",
    owner: "Sustainability Manager",
    status: "Pending hotel sign-off",
  },
  {
    term: "Emission factor",
    definition: "kg CO₂ per kWh of grid electricity used for carbon reporting.",
    proposed: "0.412 kg/kWh (Singapore grid average, updated yearly).",
    owner: "Sustainability Manager",
    status: "Signed off",
  },
  {
    term: "High-impact action (AI agent)",
    definition: "Any automatic change that needs human approval before it runs.",
    proposed: "Setpoint change > 2 °C, chiller staging, valve shut-off, anything affecting an occupied room.",
    owner: "General Manager",
    status: "Pending hotel sign-off",
  },
];

/* ------------------------------------------------------------------ */
/* 8. AI agent: policies, approvals, audit log, fallback rules          */
/* ------------------------------------------------------------------ */

export type Impact = "Low" | "Medium" | "High";
export type Policy = { id: string; goal: string; impact: Impact; guardrails: string[]; on: boolean; actions7d: number };

export const POLICIES: Policy[] = [
  {
    id: "p1",
    goal: "Stop cooling empty guest rooms",
    impact: "Low",
    guardrails: ["Only rooms the PMS shows as vacant", "No motion for 30 min", "Never below 26 °C", "Restore comfort on check-in"],
    on: true,
    actions7d: 96,
  },
  {
    id: "p2",
    goal: "Run the chiller plant at the best kW per RT",
    impact: "High",
    guardrails: ["Lobby must stay ≤ 24 °C", "Max 1 staging change per 30 min", "Approval by Chief Engineer"],
    on: true,
    actions7d: 6,
  },
  {
    id: "p3",
    goal: "Catch and contain water leaks",
    impact: "Medium",
    guardrails: ["Alert duty engineer immediately", "Shutting a riser valve needs approval", "Never shut fire or kitchen supply"],
    on: true,
    actions7d: 3,
  },
  {
    id: "p4",
    goal: "Shave the evening peak with the battery",
    impact: "Medium",
    guardrails: ["Keep ≥ 20% charge for backup", "Only 18:00–22:00", "Stop if grid outage"],
    on: true,
    actions7d: 7,
  },
  {
    id: "p5",
    goal: "Set up new devices automatically",
    impact: "Low",
    guardrails: ["Place on the right dashboard by type", "Default settings only", "Unknown devices go to engineering"],
    on: true,
    actions7d: 2,
  },
];

export type Approval = { id: string; when: string; action: string; why: string; impact: Impact; confidence: number; saving: string; policy: string };
export const APPROVALS: Approval[] = [
  {
    id: "a1",
    when: "2 min ago",
    action: "Stage down Chiller 2 and raise chilled-water setpoint 6.5 → 7.0 °C",
    why: "Load fell to 58% of plant capacity; Chiller 2 is 10% less efficient than Chiller 1.",
    impact: "High",
    confidence: 88,
    saving: "≈ 14 kWh/h · S$3.90/h",
    policy: "Run the chiller plant at the best kW per RT",
  },
  {
    id: "a2",
    when: "9 min ago",
    action: "Close isolation valve on riser L3 from 01:00–05:00 tonight",
    why: "Leak LK-031 loses 21.6 m³/day; floor L3 has no occupied rooms overnight.",
    impact: "Medium",
    confidence: 81,
    saving: "≈ 4 m³ tonight · S$11",
    policy: "Catch and contain water leaks",
  },
];

export type AuditEntry = { t: string; action: string; policy: string; decidedBy: string; result: "Done" | "Rejected" | "Fallback" | "Undone"; impact: Impact };
export const AUDIT: AuditEntry[] = [
  { t: "26 Dec 08:41", action: "Room 707 A/C set to 26 °C (empty 42 min)", policy: "Stop cooling empty guest rooms", decidedBy: "Agent (auto)", result: "Done", impact: "Low" },
  { t: "26 Dec 08:12", action: "Battery set to charge 33 kW (off-peak)", policy: "Shave the evening peak", decidedBy: "Agent (auto)", result: "Done", impact: "Medium" },
  { t: "26 Dec 06:05", action: "Stage up Chiller 2 for breakfast load", policy: "Run the chiller plant at the best kW per RT", decidedBy: "Approved · Chief Engineer", result: "Done", impact: "High" },
  { t: "26 Dec 03:40", action: "Leak alert: Room 714 cistern, ticket WO-2302", policy: "Catch and contain water leaks", decidedBy: "Agent (auto)", result: "Done", impact: "Medium" },
  { t: "26 Dec 02:00", action: "Agent offline 6 min (update). Rule: vacant room A/C → 26 °C", policy: "Fallback rule", decidedBy: "Fallback rule", result: "Fallback", impact: "Low" },
  { t: "25 Dec 22:18", action: "Lower lobby setpoint to 22 °C", policy: "Run the chiller plant at the best kW per RT", decidedBy: "Rejected · Duty manager", result: "Rejected", impact: "High" },
  { t: "25 Dec 19:02", action: "Room 910 A/C restored to 23 °C on check-in", policy: "Stop cooling empty guest rooms", decidedBy: "Agent (auto)", result: "Undone", impact: "Low" },
];

export const FALLBACK_RULES = [
  "If the agent is offline or unsure (confidence < 70%), use these fixed rules instead.",
  "Vacant room with A/C on for 60 min → set 26 °C.",
  "Night flow > 0.5 m³/h on any riser → alert duty engineer (no valve action).",
  "Any setpoint change > 2 °C or chiller staging → always ask for approval.",
  "Grid outage → battery reserved for backup, generator starts by its own controller.",
];
