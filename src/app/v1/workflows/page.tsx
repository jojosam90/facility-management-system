"use client";

import { useRef, useState } from "react";
import {
  AlertOctagon,
  Bell,
  CheckCircle2,
  ClipboardList,
  Clock3,
  FileText,
  GitBranch,
  Hourglass,
  LayoutDashboard,
  PauseCircle,
  PencilLine,
  Play,
  Plus,
  Power,
  Save,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  UserCheck,
  X,
  XCircle,
  Zap,
} from "lucide-react";
import { Button, Card, Page, PageHeader, Segmented } from "@/components/ui";
import { fmt } from "@/lib/data";

/* ------------------------------------------------------------------ */
/* Model                                                               */
/* ------------------------------------------------------------------ */

type Op = "is" | "is not" | ">" | "<" | "≥" | "contains";
type Cond = { id: string; field: string; op: Op; value: string };
type ActionType = "dashboard" | "setting" | "alert" | "workorder" | "approval" | "relay" | "log";
type Act = { id: string; type: ActionType; a: string; b: string };
type Branch = { id: string; kind: "if" | "elseif" | "else"; join: "AND" | "OR"; conds: Cond[]; acts: Act[] };
type Def = { trigger: string; detail: string; branches: Branch[] };
type WfStatus = "running" | "paused" | "draft" | "error";
type Run = { t: string; outcome: "ok" | "waiting" | "failed"; branch: string; text: string };
type Wf = {
  id: string;
  name: string;
  mode: "auto" | "approve";
  status: WfStatus;
  runs30: number;
  success: number;
  lastRun: string;
  savedKwh: number;
  spark: number[];
  def: Def;
  log: Run[];
};

let seq = 0;
const nid = () => `n${++seq}`;
const c = (field: string, op: Op, value: string): Cond => ({ id: nid(), field, op, value });
const a = (type: ActionType, a1 = "", b = ""): Act => ({ id: nid(), type, a: a1, b });
const br = (kind: Branch["kind"], conds: Cond[], acts: Act[], join: Branch["join"] = "AND"): Branch => ({ id: nid(), kind, join, conds, acts });

const TRIGGERS = [
  "A new device connects to the gateway",
  "A sensor reading changes",
  "A room status changes (PMS)",
  "On a schedule",
  "A device goes offline",
];

const FIELDS = [
  "Device type",
  "Location",
  "Protocol",
  "Room status",
  "No motion for (min)",
  "A/C",
  "Power vs normal (%)",
  "Night flow (m³/h)",
  "Time",
  "Battery (%)",
  "Daylight (lux)",
  "Month-end forecast vs budget (%)",
];
const OPS: Op[] = ["is", "is not", ">", "<", "≥", "contains"];

const DASH_PAGES = ["Overview", "Live monitor", "Rooms & floors", "Water", "Devices"];
const ACTIONS: Record<
  ActionType,
  { label: string; icon: React.ComponentType<{ className?: string }>; aOpts?: string[]; aPh?: string; bOpts?: string[]; bPh?: string }
> = {
  dashboard: { label: "Add to dashboard", icon: LayoutDashboard, aOpts: DASH_PAGES, bPh: "Section, e.g. Cooling plant" },
  setting: {
    label: "Set device setting",
    icon: SlidersHorizontal,
    aOpts: ["Reporting interval", "A/C setpoint", "Alert threshold", "Motion timeout", "Night mode", "Firmware auto-update"],
    bPh: "Value, e.g. 3 s",
  },
  alert: {
    label: "Send alert",
    icon: Bell,
    aOpts: ["Engineering", "Housekeeping", "Duty manager", "Front office", "General manager"],
    bOpts: ["App push", "Email", "WhatsApp", "SMS"],
  },
  workorder: { label: "Create work order", icon: ClipboardList, aOpts: ["Engineering", "Housekeeping", "Vendor"], bOpts: ["Low", "Normal", "High"] },
  approval: { label: "Ask for approval", icon: UserCheck, aOpts: ["Duty manager", "Chief engineer", "General manager"], bPh: "Wait up to, e.g. 10 min" },
  relay: { label: "Switch device", icon: Power, aPh: "Device, e.g. Corridor lights L7", bOpts: ["OFF", "ON"] },
  log: { label: "Just log it", icon: FileText },
};

const STATUS: Record<WfStatus, { label: string; color: string; icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }> }> = {
  running: { label: "Running", color: "var(--good)", icon: CheckCircle2 },
  paused: { label: "Paused", color: "var(--text-3)", icon: PauseCircle },
  draft: { label: "Draft", color: "var(--s1)", icon: PencilLine },
  error: { label: "Needs attention", color: "var(--critical)", icon: AlertOctagon },
};

const spark = (seed: number, scale: number) =>
  Array.from({ length: 14 }, (_, i) => Math.max(0, Math.round(scale * (0.55 + 0.45 * Math.abs(Math.sin(i * 1.7 + seed))))));

/* ------------------------------------------------------------------ */
/* Starting workflows                                                  */
/* ------------------------------------------------------------------ */

const INITIAL: Wf[] = [
  {
    id: "wf-devices",
    name: "New device onboarding",
    mode: "auto",
    status: "running",
    runs30: 18,
    success: 94,
    lastRun: "12 min ago",
    savedKwh: 0,
    spark: spark(1, 2),
    def: {
      trigger: "A new device connects to the gateway",
      detail: "Gateway GW-01 · any protocol",
      branches: [
        br(
          "if",
          [c("Device type", "is", "Energy meter"), c("Location", "contains", "Roof")],
          [a("dashboard", "Live monitor", "Cooling plant"), a("setting", "Reporting interval", "3 s"), a("setting", "Alert threshold", "20% above normal")],
        ),
        br("elseif", [c("Device type", "is", "Occupancy")], [a("dashboard", "Rooms & floors", "By room number"), a("setting", "Motion timeout", "30 min")]),
        br("elseif", [c("Device type", "is", "Water meter")], [a("dashboard", "Water", "Where the water goes"), a("setting", "Reporting interval", "15 min")]),
        br("else", [], [a("dashboard", "Devices", "Unassigned"), a("alert", "Engineering", "App push")]),
      ],
    },
    log: [
      { t: "12 min ago", outcome: "ok", branch: "ELSE", text: "TH-305 Temp/Humidity · Level 3 listed under Devices; engineering asked to assign it" },
      { t: "3 h ago", outcome: "ok", branch: "IF", text: "EM-013 Energy meter · Roof added to Live monitor › Cooling plant, reporting every 3 s" },
      { t: "Yesterday 16:25", outcome: "ok", branch: "ELSE IF", text: "OC-3xx Occupancy (20 rooms) · Level 3 added to Rooms & floors" },
      { t: "Yesterday 08:47", outcome: "failed", branch: "IF", text: "EM-014 did not answer on Modbus ID 14. Retried 3 times, then flagged to engineering" },
      { t: "2 days ago", outcome: "ok", branch: "ELSE IF", text: "WM-004 Water meter · Level 4 added to Water, reporting every 15 min" },
    ],
  },
  {
    id: "wf-vacant",
    name: "Vacant room A/C waste",
    mode: "approve",
    status: "running",
    runs30: 412,
    success: 99,
    lastRun: "4 min ago",
    savedKwh: 3820,
    spark: spark(2, 16),
    def: {
      trigger: "A room status changes (PMS)",
      detail: "Property Management System + room motion sensors",
      branches: [
        br(
          "if",
          [c("Room status", "is", "Vacant"), c("No motion for (min)", "≥", "30"), c("A/C", "is", "On")],
          [a("approval", "Duty manager", "10 min"), a("setting", "A/C setpoint", "26 °C"), a("alert", "Housekeeping", "App push")],
        ),
        br("else", [], [a("log")]),
      ],
    },
    log: [
      { t: "4 min ago", outcome: "waiting", branch: "IF", text: "Room 707 empty 42 min with A/C on. Waiting for duty manager approval" },
      { t: "18 min ago", outcome: "ok", branch: "IF", text: "Room 702 set to 26 °C after approval; housekeeping notified" },
      { t: "26 min ago", outcome: "ok", branch: "ELSE", text: "Room 515 guest returned (motion detected), no action" },
      { t: "1 h ago", outcome: "ok", branch: "IF", text: "Room 910 set to 26 °C after approval" },
    ],
  },
  {
    id: "wf-anomaly",
    name: "Equipment power spike",
    mode: "auto",
    status: "running",
    runs30: 37,
    success: 100,
    lastRun: "1 h ago",
    savedKwh: 2410,
    spark: spark(3, 3),
    def: {
      trigger: "A sensor reading changes",
      detail: "All energy meters · every 3 s",
      branches: [
        br("if", [c("Power vs normal (%)", ">", "20")], [a("alert", "Engineering", "WhatsApp"), a("workorder", "Engineering", "High")]),
        br("else", [], [a("log")]),
      ],
    },
    log: [
      { t: "1 h ago", outcome: "ok", branch: "IF", text: "Chiller 2 drawing 11% above Chiller 1 for 2 h. Work order WO-2291 created" },
      { t: "Yesterday 15:10", outcome: "ok", branch: "IF", text: "Main kitchen 28% above normal. Engineering alerted on WhatsApp" },
    ],
  },
  {
    id: "wf-leak",
    name: "Night water leak",
    mode: "auto",
    status: "running",
    runs30: 3,
    success: 100,
    lastRun: "Today 05:00",
    savedKwh: 0,
    spark: spark(4, 1),
    def: {
      trigger: "A sensor reading changes",
      detail: "Water meters · every 15 min",
      branches: [
        br("if", [c("Night flow (m³/h)", ">", "0.3"), c("Time", "is", "01:00–05:00")], [a("alert", "Duty manager", "SMS"), a("workorder", "Engineering", "High")]),
        br("else", [], [a("log")]),
      ],
    },
    log: [{ t: "Today 05:00", outcome: "ok", branch: "IF", text: "Riser L3 flow 0.9 m³/h above normal overnight. Work order WO-2288 created" }],
  },
  {
    id: "wf-battery",
    name: "Low sensor battery",
    mode: "auto",
    status: "running",
    runs30: 9,
    success: 100,
    lastRun: "Yesterday",
    savedKwh: 0,
    spark: spark(5, 1),
    def: {
      trigger: "A sensor reading changes",
      detail: "Battery-powered sensors · daily",
      branches: [br("if", [c("Battery (%)", "<", "20")], [a("workorder", "Engineering", "Normal")]), br("else", [], [a("log")])],
    },
    log: [{ t: "Yesterday", outcome: "ok", branch: "IF", text: "OC-2xx Level 2 battery 14%. Battery swap work order created" }],
  },
  {
    id: "wf-offline",
    name: "Device offline",
    mode: "auto",
    status: "error",
    runs30: 6,
    success: 67,
    lastRun: "47 min ago",
    savedKwh: 0,
    spark: spark(6, 1),
    def: {
      trigger: "A device goes offline",
      detail: "Any device · offline for 15 min",
      branches: [br("if", [c("Location", "contains", "Level")], [a("alert", "Engineering", "Email")]), br("else", [], [a("alert", "Duty manager", "App push")])],
    },
    log: [
      { t: "47 min ago", outcome: "failed", branch: "IF", text: "Floor sub-meter L6 offline. Email not sent: mail server rejected the message" },
      { t: "3 days ago", outcome: "ok", branch: "ELSE", text: "Gateway uplink dropped for 2 min. Duty manager notified" },
    ],
  },
  {
    id: "wf-budget",
    name: "Budget forecast",
    mode: "auto",
    status: "running",
    runs30: 23,
    success: 100,
    lastRun: "Today 08:00",
    savedKwh: 0,
    spark: spark(7, 1),
    def: {
      trigger: "On a schedule",
      detail: "Every day at 08:00",
      branches: [br("if", [c("Month-end forecast vs budget (%)", ">", "0")], [a("alert", "General manager", "Email")]), br("else", [], [a("log")])],
    },
    log: [{ t: "Today 08:00", outcome: "ok", branch: "ELSE", text: "December forecast within budget. Logged" }],
  },
  {
    id: "wf-lights",
    name: "Corridor lights off in daylight",
    mode: "auto",
    status: "paused",
    runs30: 0,
    success: 0,
    lastRun: "Never",
    savedKwh: 0,
    spark: Array(14).fill(0),
    def: {
      trigger: "A sensor reading changes",
      detail: "Corridor light sensors · every 5 min",
      branches: [br("if", [c("Daylight (lux)", ">", "800")], [a("relay", "Corridor lights L1–L10", "OFF")]), br("else", [], [a("relay", "Corridor lights L1–L10", "ON")])],
    },
    log: [],
  },
];

/* ------------------------------------------------------------------ */
/* "AI" drafting (rule-based for now; swap for an LLM call)            */
/* ------------------------------------------------------------------ */

const EXAMPLES = [
  "When a new device connects, add it to the right dashboard and set its default settings",
  "If a room is empty for 30 min and the A/C is on, set it to 26°C, otherwise do nothing",
  "If any chiller uses 20% more power than normal, alert engineering and open a work order",
];

function draftFromPrompt(prompt: string): { name: string; mode: Wf["mode"]; def: Def } {
  const d = draftTemplate(prompt);
  // Respect an interval the user typed, e.g. "every 15 min" / "report every 30 s"
  const m = prompt.match(/(\d+)\s*(s|sec|seconds?|min|mins|minutes?)\b/i);
  if (m) {
    const val = `${m[1]} ${m[2].toLowerCase().startsWith("s") ? "s" : "min"}`;
    d.def.branches.forEach((b) => b.acts.forEach((x) => x.type === "setting" && x.a === "Reporting interval" && (x.b = val)));
  }
  return d;
}

function draftTemplate(prompt: string): { name: string; mode: Wf["mode"]; def: Def } {
  const p = prompt.toLowerCase();
  if (/device|sensor|meter|onboard|connect/.test(p)) {
    return {
      name: "Onboard new devices",
      mode: "auto",
      def: {
        trigger: "A new device connects to the gateway",
        detail: "Gateway GW-01 · any protocol",
        branches: [
          br("if", [c("Device type", "is", "Energy meter")], [a("dashboard", "Live monitor", "Sub-meters"), a("setting", "Reporting interval", "3 s")]),
          br("elseif", [c("Device type", "is", "Occupancy")], [a("dashboard", "Rooms & floors", "By room number"), a("setting", "Motion timeout", "30 min")]),
          br("elseif", [c("Device type", "is", "Water meter")], [a("dashboard", "Water", "Where the water goes"), a("setting", "Reporting interval", "15 min")]),
          br("else", [], [a("dashboard", "Devices", "Unassigned"), a("alert", "Engineering", "App push")]),
        ],
      },
    };
  }
  if (/room|vacant|empty|a\/c|aircon|air-con/.test(p)) {
    return {
      name: "Empty room A/C saver",
      mode: "approve",
      def: {
        trigger: "A room status changes (PMS)",
        detail: "Property Management System + room motion sensors",
        branches: [
          br(
            "if",
            [c("Room status", "is", "Vacant"), c("No motion for (min)", "≥", "30"), c("A/C", "is", "On")],
            [a("approval", "Duty manager", "10 min"), a("setting", "A/C setpoint", "26 °C")],
          ),
          br("else", [], [a("log")]),
        ],
      },
    };
  }
  if (/chiller|power|spike|anomal|kw/.test(p)) {
    return {
      name: "Chiller power watch",
      mode: "auto",
      def: {
        trigger: "A sensor reading changes",
        detail: "Chiller energy meters · every 3 s",
        branches: [
          br("if", [c("Power vs normal (%)", ">", "20")], [a("alert", "Engineering", "WhatsApp"), a("workorder", "Engineering", "High")]),
          br("else", [], [a("log")]),
        ],
      },
    };
  }
  if (/water|leak|flow/.test(p)) {
    return {
      name: "Water leak watch",
      mode: "auto",
      def: {
        trigger: "A sensor reading changes",
        detail: "Water meters · every 15 min",
        branches: [
          br("if", [c("Night flow (m³/h)", ">", "0.3"), c("Time", "is", "01:00–05:00")], [a("alert", "Duty manager", "SMS")]),
          br("else", [], [a("log")]),
        ],
      },
    };
  }
  if (/light|lux|daylight/.test(p)) {
    return {
      name: "Daylight lighting control",
      mode: "auto",
      def: {
        trigger: "A sensor reading changes",
        detail: "Light sensors · every 5 min",
        branches: [br("if", [c("Daylight (lux)", ">", "800")], [a("relay", "Corridor lights", "OFF")]), br("else", [], [a("relay", "Corridor lights", "ON")])],
      },
    };
  }
  return {
    name: "My new workflow",
    mode: "approve",
    def: { trigger: TRIGGERS[1], detail: "Choose which devices to watch", branches: [br("if", [c(FIELDS[0], "is", "")], [a("alert", "Engineering", "App push")]), br("else", [], [a("log")])] },
  };
}

const clone = (d: Def): Def => JSON.parse(JSON.stringify(d));

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

const field = "min-w-0 rounded-lg border border-line bg-surface px-2 py-1.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-[var(--brand)]";

export default function WorkflowPage() {
  const [list, setList] = useState<Wf[]>(INITIAL);
  const [selId, setSelId] = useState(INITIAL[0].id);
  const [draft, setDraft] = useState<{ name: string; mode: Wf["mode"]; def: Def }>(() => ({
    name: INITIAL[0].name,
    mode: INITIAL[0].mode,
    def: clone(INITIAL[0].def),
  }));
  const [dirty, setDirty] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [aiStep, setAiStep] = useState<string | null>(null);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [test, setTest] = useState<{ lines: string[]; done: boolean } | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const sel = list.find((w) => w.id === selId);
  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  const open = (w: Wf) => {
    clearTimers();
    setSelId(w.id);
    setDraft({ name: w.name, mode: w.mode, def: clone(w.def) });
    setDirty(false);
    setAiNote(null);
    setAiStep(null);
    setTest(null);
    setSaved(null);
  };

  const newBlank = () => {
    clearTimers();
    setSelId("new");
    setDraft({ name: "My new workflow", mode: "approve", def: draftFromPrompt("").def });
    setDirty(true);
    setAiNote(null);
    setTest(null);
    setSaved(null);
  };

  const generate = (text: string) => {
    const q = text.trim();
    if (!q) return;
    clearTimers();
    setPrompt(q);
    setTest(null);
    setSaved(null);
    const steps = ["Reading your request…", "Choosing the trigger…", "Writing IF / ELSE rules…", "Picking actions and device settings…"];
    steps.forEach((s, i) => timers.current.push(setTimeout(() => setAiStep(s), i * 450)));
    timers.current.push(
      setTimeout(() => {
        const d = draftFromPrompt(q);
        setSelId("new");
        setDraft(d);
        setDirty(true);
        setAiStep(null);
        setAiNote(q);
      }, steps.length * 450),
    );
  };

  const edit = (fn: (d: Def) => void) => {
    setDraft((cur) => {
      const def = clone(cur.def);
      fn(def);
      return { ...cur, def };
    });
    setDirty(true);
    setSaved(null);
  };

  const save = (turnOn: boolean) => {
    const status: WfStatus = turnOn ? "running" : "draft";
    if (selId === "new") {
      const id = `wf-${Date.now()}`;
      const w: Wf = { id, name: draft.name || "Untitled workflow", mode: draft.mode, status, runs30: 0, success: 0, lastRun: "Never", savedKwh: 0, spark: Array(14).fill(0), def: clone(draft.def), log: [] };
      setList((l) => [w, ...l]);
      setSelId(id);
    } else {
      setList((l) =>
        l.map((w) => (w.id === selId ? { ...w, name: draft.name, mode: draft.mode, def: clone(draft.def), status: turnOn ? "running" : w.status === "running" ? "running" : "draft" } : w)),
      );
    }
    setDirty(false);
    setAiNote(null);
    setSaved(turnOn ? "Saved and switched on" : "Saved as draft");
  };

  const toggle = (id: string) =>
    setList((l) => l.map((w) => (w.id === id ? { ...w, status: w.status === "running" ? "paused" : "running" } : w)));

  const runTest = () => {
    clearTimers();
    const b = draft.def.branches[0];
    const lines = [
      `Trigger: ${draft.def.trigger.toLowerCase()} (simulated)`,
      `Checking ${b.conds.length} condition${b.conds.length === 1 ? "" : "s"}: ${b.conds.map((x) => `${x.field} ${x.op} ${x.value || "…"}`).join(` ${b.join} `)}`,
      `Matched → took the IF branch`,
      ...b.acts.map((x) => `✓ ${ACTIONS[x.type].label}${x.a ? `: ${x.a}` : ""}${x.b ? ` · ${x.b}` : ""}`),
      `Test finished. Nothing was changed on real devices.`,
    ];
    setTest({ lines: [], done: false });
    lines.forEach((ln, i) =>
      timers.current.push(
        setTimeout(() => setTest((t) => ({ lines: [...(t?.lines ?? []), ln], done: i === lines.length - 1 })), (i + 1) * 380),
      ),
    );
  };

  const running = list.filter((w) => w.status === "running").length;
  const attention = list.filter((w) => w.status === "error").length;
  const waiting = list.reduce((n, w) => n + w.log.filter((r) => r.outcome === "waiting").length, 0);

  return (
    <Page>
      <PageHeader
        title="AI workflow"
        subtitle="Automate the building without code. Describe what you want, AI drafts the IF / ELSE rules, you check them and switch them on. Use it to onboard new devices, change device settings and react to waste."
        actions={
          <Button onClick={newBlank}>
            <Plus className="size-4" /> New workflow
          </Button>
        }
      />

      <div className="grid gap-4 fit:min-h-0 fit:flex-1 xl:grid-cols-[minmax(280px,320px)_minmax(0,1fr)_minmax(280px,340px)] fit:grid-rows-1">
        {/* ---------- Left: workflow list with status ---------- */}
        <Card title="Your workflows" subtitle={`${list.length} workflows`}>
          <div className="mb-3 grid shrink-0 grid-cols-3 gap-2 text-center">
            {[
              ["Running", running, "var(--good)"],
              ["Waiting approval", waiting, "var(--warning)"],
              ["Need attention", attention, "var(--critical)"],
            ].map(([k, v, col]) => (
              <div key={k as string} className="rounded-xl bg-surface-2 px-2 py-2">
                <div className="text-xl font-semibold tabular" style={{ color: (v as number) > 0 && k !== "Running" ? undefined : undefined }}>
                  {v as number}
                </div>
                <div className="flex items-center justify-center gap-1 text-[11px] leading-tight text-ink-2">
                  <span className="size-1.5 shrink-0 rounded-full" style={{ background: col as string }} />
                  {k as string}
                </div>
              </div>
            ))}
          </div>
          <ul className="-mx-2 space-y-1">
            {selId === "new" && (
              <li className="rounded-xl border border-dashed border-[var(--brand)] bg-surface-2 px-3 py-2.5 text-sm">
                <div className="font-medium">{draft.name}</div>
                <div className="text-xs text-ink-2">Unsaved draft</div>
              </li>
            )}
            {list.map((w) => {
              const s = STATUS[w.status];
              const Icon = s.icon;
              const active = w.id === selId;
              return (
                <li key={w.id}>
                  <div
                    className={`flex items-center gap-2 rounded-xl px-3 py-2.5 transition-colors ${active ? "bg-[color-mix(in_srgb,var(--brand)_10%,transparent)] ring-1 ring-[color-mix(in_srgb,var(--brand)_35%,transparent)]" : "hover:bg-surface-2"}`}
                  >
                    <button onClick={() => open(w)} className="min-w-0 flex-1 text-left">
                      <div className="truncate text-sm font-medium">{w.name}</div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-2">
                        <Icon className="size-3.5 shrink-0" style={{ color: s.color }} />
                        <span>{s.label}</span>
                        <span className="text-ink-3">·</span>
                        <span className="truncate">{w.lastRun === "Never" ? "Not run yet" : w.lastRun}</span>
                      </div>
                    </button>
                    <Switch on={w.status === "running"} onChange={() => toggle(w.id)} label={`Turn ${w.name} ${w.status === "running" ? "off" : "on"}`} />
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>

        {/* ---------- Middle: AI + low-code builder ---------- */}
        <Card
          title={
            <span className="flex items-center gap-2">
              <GitBranch className="size-4 text-[var(--brand)]" /> Workflow builder
            </span>
          }
          subtitle="Each step reads like a sentence: WHEN something happens → IF conditions → THEN do actions, ELSE do something else"
        >
          {/* AI prompt */}
          <div className="shrink-0 rounded-2xl border border-line bg-[linear-gradient(135deg,color-mix(in_srgb,var(--s1)_10%,transparent),color-mix(in_srgb,var(--s5)_10%,transparent))] p-3">
            <label htmlFor="ai-prompt" className="flex items-center gap-1.5 text-sm font-semibold">
              <Sparkles className="size-4 text-[var(--s5)]" /> Ask AI to build it
            </label>
            <form
              className="mt-2 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                generate(prompt);
              }}
            >
              <input
                id="ai-prompt"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="e.g. When a new water meter connects, add it to the Water page and report every 15 min"
                className={`${field} flex-1 py-2`}
              />
              <Button variant="primary" type="submit" disabled={!prompt.trim() || !!aiStep}>
                <Sparkles className="size-4" /> {aiStep ? "Building…" : "Build"}
              </Button>
            </form>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {EXAMPLES.map((ex) => (
                <button
                  key={ex}
                  onClick={() => generate(ex)}
                  className="rounded-full border border-line bg-surface px-2.5 py-1 text-left text-xs text-ink-2 hover:border-[var(--brand)] hover:text-ink"
                >
                  {ex}
                </button>
              ))}
            </div>
            {aiStep && (
              <div className="mt-2 flex items-center gap-2 text-xs text-ink-2" role="status">
                <span className="live-dot size-2 rounded-full bg-[var(--s5)]" /> {aiStep}
              </div>
            )}
          </div>

          {aiNote && (
            <div className="mt-3 flex shrink-0 items-start gap-2 rounded-xl border border-[color-mix(in_srgb,var(--s5)_40%,transparent)] px-3 py-2 text-xs text-ink-2">
              <Sparkles className="mt-0.5 size-3.5 shrink-0 text-[var(--s5)]" />
              <span className="flex-1">
                AI drafted this from <span className="font-medium text-ink">&ldquo;{aiNote}&rdquo;</span>. Check each step, change anything you like, then run a test.
              </span>
              <button aria-label="Dismiss" onClick={() => setAiNote(null)} className="text-ink-3 hover:text-ink">
                <X className="size-3.5" />
              </button>
            </div>
          )}

          {/* Name + mode */}
          <div className="mt-3 flex shrink-0 flex-wrap items-center gap-2">
            <input
              aria-label="Workflow name"
              value={draft.name}
              onChange={(e) => {
                setDraft((d) => ({ ...d, name: e.target.value }));
                setDirty(true);
              }}
              className={`${field} min-w-[200px] flex-1 py-2 font-semibold`}
            />
            <Segmented
              ariaLabel="How it runs"
              value={draft.mode}
              onChange={(m) => {
                setDraft((d) => ({ ...d, mode: m }));
                setDirty(true);
              }}
              options={[
                { value: "auto", label: "Run automatically" },
                { value: "approve", label: "Ask me first" },
              ]}
            />
          </div>

          {/* Flow */}
          <div className="mt-3 space-y-0">
            <Step tag="WHEN" tone="var(--s1)" icon={Zap}>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Trigger"
                  value={draft.def.trigger}
                  onChange={(e) => edit((d) => void (d.trigger = e.target.value))}
                  className={`${field} flex-1`}
                >
                  {TRIGGERS.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
                <input
                  aria-label="Trigger detail"
                  value={draft.def.detail}
                  onChange={(e) => edit((d) => void (d.detail = e.target.value))}
                  className={`${field} flex-1 text-ink-2`}
                />
              </div>
            </Step>

            {draft.def.branches.map((b, bi) => (
              <BranchBlock
                key={b.id}
                b={b}
                canRemove={b.kind === "elseif"}
                onRemove={() => edit((d) => void d.branches.splice(bi, 1))}
                onJoin={(j) => edit((d) => void (d.branches[bi].join = j))}
                onCond={(ci, patch) => edit((d) => void Object.assign(d.branches[bi].conds[ci], patch))}
                onAddCond={() => edit((d) => void d.branches[bi].conds.push(c(FIELDS[0], "is", "")))}
                onDelCond={(ci) => edit((d) => void d.branches[bi].conds.splice(ci, 1))}
                onAct={(ai, patch) => edit((d) => void Object.assign(d.branches[bi].acts[ai], patch))}
                onAddAct={() => edit((d) => void d.branches[bi].acts.push(a("alert", "Engineering", "App push")))}
                onDelAct={(ai) => edit((d) => void d.branches[bi].acts.splice(ai, 1))}
              />
            ))}

            <div className="flex flex-wrap gap-2 pl-11 pt-2">
              <button
                onClick={() =>
                  edit((d) => {
                    const at = d.branches.findIndex((x) => x.kind === "else");
                    d.branches.splice(at < 0 ? d.branches.length : at, 0, br("elseif", [c(FIELDS[0], "is", "")], [a("log")]));
                  })
                }
                className="inline-flex items-center gap-1 rounded-lg border border-dashed border-line px-2.5 py-1.5 text-xs font-medium text-ink-2 hover:border-[var(--brand)] hover:text-ink"
              >
                <Plus className="size-3.5" /> Add ELSE IF
              </button>
              {!draft.def.branches.some((x) => x.kind === "else") && (
                <button
                  onClick={() => edit((d) => void d.branches.push(br("else", [], [a("log")])))}
                  className="inline-flex items-center gap-1 rounded-lg border border-dashed border-line px-2.5 py-1.5 text-xs font-medium text-ink-2 hover:border-[var(--brand)] hover:text-ink"
                >
                  <Plus className="size-3.5" /> Add ELSE
                </button>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="sticky -bottom-4 -mx-4 -mb-4 mt-4 flex flex-wrap items-center gap-2 border-t border-line bg-surface px-4 py-3 md:-mx-5 md:px-5">
            <span className="text-xs text-ink-2">{saved ? <span className="text-good-text">✓ {saved}</span> : dirty ? "Unsaved changes" : "No changes"}</span>
            <div className="ml-auto flex flex-wrap gap-2">
              <Button onClick={runTest}>
                <Play className="size-4" /> Test run
              </Button>
              <Button onClick={() => save(false)} disabled={!dirty}>
                <Save className="size-4" /> Save draft
              </Button>
              <Button variant="primary" onClick={() => save(true)}>
                <CheckCircle2 className="size-4" /> Save & switch on
              </Button>
            </div>
          </div>
        </Card>

        {/* ---------- Right: status & runs ---------- */}
        <Card title="Status & runs" subtitle={sel ? sel.name : "New workflow (not saved yet)"}>
          {test && (
            <div className="mb-3 shrink-0 rounded-xl border border-line bg-surface-2 p-3 font-mono text-xs leading-relaxed">
              <div className="mb-1 flex items-center gap-1.5 font-sans text-sm font-semibold">
                {test.done ? <CheckCircle2 className="size-4 text-good" /> : <span className="live-dot size-2 rounded-full bg-[var(--s1)]" />}
                Test run {test.done ? "passed" : "running…"}
              </div>
              {test.lines.map((l, i) => (
                <div key={i} className="text-ink-2">
                  {l}
                </div>
              ))}
            </div>
          )}

          {sel ? (
            <>
              <div className="flex shrink-0 items-center justify-between gap-2">
                <StatusBadge status={sel.status} />
                <span className="text-xs text-ink-2">{sel.mode === "auto" ? "Runs automatically" : "Asks for approval first"}</span>
              </div>
              <dl className="mt-3 grid shrink-0 grid-cols-2 gap-2">
                {[
                  ["Runs (30 days)", fmt(sel.runs30)],
                  ["Success rate", sel.runs30 ? `${sel.success}%` : "—"],
                  ["Last run", sel.lastRun],
                  ["Energy saved", sel.savedKwh ? `${fmt(sel.savedKwh)} kWh` : "—"],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-surface-2 px-3 py-2">
                    <dt className="text-xs text-ink-2">{k}</dt>
                    <dd className="font-semibold tabular">{v}</dd>
                  </div>
                ))}
              </dl>

              <div className="mt-3 shrink-0">
                <div className="mb-1 flex justify-between text-xs text-ink-2">
                  <span>Runs per day, last 14 days</span>
                  <span className="tabular">{sel.spark.reduce((x, y) => x + y, 0)} total</span>
                </div>
                <div className="flex h-12 items-end gap-[3px]" role="img" aria-label="Runs per day">
                  {sel.spark.map((v, i) => {
                    const max = Math.max(1, ...sel.spark);
                    return (
                      <div
                        key={i}
                        title={`${v} runs`}
                        className="flex-1 rounded-t-[3px]"
                        style={{ height: `${Math.max(6, (v / max) * 100)}%`, background: v ? "var(--s1)" : "var(--border)" }}
                      />
                    );
                  })}
                </div>
              </div>

              <h3 className="mt-4 shrink-0 text-sm font-semibold">Recent runs</h3>
              {sel.log.length === 0 ? (
                <p className="mt-2 text-sm text-ink-2">No runs yet. Switch it on, or press Test run to try it safely.</p>
              ) : (
                <ol className="mt-2 space-y-2">
                  {sel.log.map((r, i) => (
                    <li key={i} className="flex gap-2.5 rounded-xl border border-line p-2.5">
                      <RunIcon outcome={r.outcome} />
                      <div className="min-w-0 text-xs">
                        <div className="flex flex-wrap items-center gap-x-1.5 text-ink-2">
                          <span className="font-semibold text-ink">{r.outcome === "ok" ? "Completed" : r.outcome === "waiting" ? "Waiting for approval" : "Failed"}</span>
                          <span>·</span>
                          <span>{r.t}</span>
                          <span className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] text-ink-2">{r.branch}</span>
                        </div>
                        <p className="mt-0.5 leading-snug text-ink-2">{r.text}</p>
                        {r.outcome === "waiting" && (
                          <div className="mt-1.5 flex gap-1.5">
                            <Button variant="primary" className="!px-2 !py-1 text-xs">
                              Approve
                            </Button>
                            <Button className="!px-2 !py-1 text-xs">Reject</Button>
                          </div>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </>
          ) : (
            <p className="text-sm text-ink-2">Save this workflow to start tracking its runs. Press Test run to try it first. Nothing changes on real devices during a test.</p>
          )}
        </Card>
      </div>
    </Page>
  );
}

/* ------------------------------------------------------------------ */
/* Pieces                                                              */
/* ------------------------------------------------------------------ */

function Switch({ on, onChange, label }: { on: boolean; onChange: () => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onChange}
      className={`relative h-6 w-10 shrink-0 rounded-full transition-colors ${on ? "bg-[var(--brand)]" : "bg-[var(--border)]"}`}
    >
      <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-[left] ${on ? "left-[18px]" : "left-0.5"}`} />
    </button>
  );
}

function StatusBadge({ status }: { status: WfStatus }) {
  const s = STATUS[status];
  const Icon = s.icon;
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-medium"
      style={{ background: `color-mix(in srgb, ${s.color} 14%, transparent)` }}
    >
      <Icon className="size-4" style={{ color: s.color }} />
      {s.label}
    </span>
  );
}

function RunIcon({ outcome }: { outcome: Run["outcome"] }) {
  if (outcome === "ok") return <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-good" />;
  if (outcome === "waiting") return <Hourglass className="mt-0.5 size-4 shrink-0 text-warning" />;
  return <XCircle className="mt-0.5 size-4 shrink-0 text-critical" />;
}

function Step({
  tag,
  tone,
  icon: Icon,
  children,
  aside,
}: {
  tag: string;
  tone: string;
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
  aside?: React.ReactNode;
}) {
  return (
    <div className="relative flex gap-3 pb-3 last:pb-0">
      {/* connector */}
      <span className="absolute bottom-0 left-4 top-9 w-px bg-[var(--border)]" aria-hidden />
      <span
        className="relative z-10 grid size-8 shrink-0 place-items-center rounded-xl"
        style={{ background: `color-mix(in srgb, ${tone} 16%, var(--surface))`, color: tone }}
      >
        <Icon className="size-4" />
      </span>
      <div className="min-w-0 flex-1 rounded-xl border border-line p-3">
        <div className="mb-2 flex items-center gap-2">
          <span className="rounded-md px-1.5 py-0.5 font-mono text-[11px] font-bold tracking-wide" style={{ background: `color-mix(in srgb, ${tone} 16%, transparent)`, color: tone }}>
            {tag}
          </span>
          {aside}
        </div>
        {children}
      </div>
    </div>
  );
}

function BranchBlock({
  b,
  canRemove,
  onRemove,
  onJoin,
  onCond,
  onAddCond,
  onDelCond,
  onAct,
  onAddAct,
  onDelAct,
}: {
  b: Branch;
  canRemove: boolean;
  onRemove: () => void;
  onJoin: (j: Branch["join"]) => void;
  onCond: (i: number, patch: Partial<Cond>) => void;
  onAddCond: () => void;
  onDelCond: (i: number) => void;
  onAct: (i: number, patch: Partial<Act>) => void;
  onAddAct: () => void;
  onDelAct: (i: number) => void;
}) {
  const tag = b.kind === "if" ? "IF" : b.kind === "elseif" ? "ELSE IF" : "ELSE";
  const tone = b.kind === "else" ? "var(--text-2)" : "var(--s5)";
  return (
    <Step
      tag={tag}
      tone={tone}
      icon={GitBranch}
      aside={
        <>
          {b.kind !== "else" && b.conds.length > 1 && (
            <Segmented
              ariaLabel="Match"
              value={b.join}
              onChange={onJoin}
              options={[
                { value: "AND", label: "All must match" },
                { value: "OR", label: "Any can match" },
              ]}
            />
          )}
          {b.kind === "else" && <span className="text-xs text-ink-2">when none of the above match</span>}
          {canRemove && (
            <button onClick={onRemove} aria-label="Remove this branch" className="ml-auto text-ink-3 hover:text-critical">
              <Trash2 className="size-4" />
            </button>
          )}
        </>
      }
    >
      {b.kind !== "else" && (
        <div className="space-y-1.5">
          {b.conds.map((cd, i) => (
            <div key={cd.id} className="flex flex-wrap items-center gap-1.5">
              {i > 0 && <span className="w-9 text-center font-mono text-[11px] font-bold text-ink-2">{b.join}</span>}
              <select aria-label="Field" value={cd.field} onChange={(e) => onCond(i, { field: e.target.value })} className={`${field} flex-[2]`}>
                {FIELDS.map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
              <select aria-label="Operator" value={cd.op} onChange={(e) => onCond(i, { op: e.target.value as Op })} className={`${field} w-24`}>
                {OPS.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
              <input aria-label="Value" value={cd.value} placeholder="value" onChange={(e) => onCond(i, { value: e.target.value })} className={`${field} flex-[1.5]`} />
              <button aria-label="Remove condition" onClick={() => onDelCond(i)} className="p-1 text-ink-3 hover:text-critical">
                <X className="size-4" />
              </button>
            </div>
          ))}
          <button onClick={onAddCond} className="inline-flex items-center gap-1 text-xs font-medium text-[var(--brand)] hover:underline">
            <Plus className="size-3.5" /> Add condition
          </button>
        </div>
      )}

      <div className={`${b.kind !== "else" ? "mt-3 border-t border-line pt-3" : ""} space-y-1.5`}>
        <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-2">
          <Clock3 className="size-3.5" /> {b.kind === "else" ? "Do this" : "THEN do this"}
        </div>
        {b.acts.map((ac, i) => {
          const meta = ACTIONS[ac.type];
          const Icon = meta.icon;
          return (
            <div key={ac.id} className="flex flex-wrap items-center gap-1.5 rounded-lg bg-surface-2 p-1.5">
              <span className="grid size-7 shrink-0 place-items-center rounded-md bg-surface text-ink-2">
                <Icon className="size-4" />
              </span>
              <select
                aria-label="Action"
                value={ac.type}
                onChange={(e) => {
                  const t = e.target.value as ActionType;
                  const m = ACTIONS[t];
                  onAct(i, { type: t, a: m.aOpts?.[0] ?? "", b: m.bOpts?.[0] ?? "" });
                }}
                className={`${field} flex-[1.4]`}
              >
                {(Object.keys(ACTIONS) as ActionType[]).map((t) => (
                  <option key={t} value={t}>
                    {ACTIONS[t].label}
                  </option>
                ))}
              </select>
              {(meta.aOpts || meta.aPh) &&
                (meta.aOpts ? (
                  <select aria-label="Target" value={ac.a} onChange={(e) => onAct(i, { a: e.target.value })} className={`${field} flex-[1.4]`}>
                    {meta.aOpts.map((o) => (
                      <option key={o}>{o}</option>
                    ))}
                  </select>
                ) : (
                  <input aria-label="Target" value={ac.a} placeholder={meta.aPh} onChange={(e) => onAct(i, { a: e.target.value })} className={`${field} flex-[1.4]`} />
                ))}
              {(meta.bOpts || meta.bPh) &&
                (meta.bOpts ? (
                  <select aria-label="Option" value={ac.b} onChange={(e) => onAct(i, { b: e.target.value })} className={`${field} flex-1`}>
                    {meta.bOpts.map((o) => (
                      <option key={o}>{o}</option>
                    ))}
                  </select>
                ) : (
                  <input aria-label="Option" value={ac.b} placeholder={meta.bPh} onChange={(e) => onAct(i, { b: e.target.value })} className={`${field} flex-1`} />
                ))}
              <button aria-label="Remove action" onClick={() => onDelAct(i)} className="p-1 text-ink-3 hover:text-critical">
                <X className="size-4" />
              </button>
            </div>
          );
        })}
        <button onClick={onAddAct} className="inline-flex items-center gap-1 text-xs font-medium text-[var(--brand)] hover:underline">
          <Plus className="size-3.5" /> Add action
        </button>
      </div>
    </Step>
  );
}
