"use client";

import { useState } from "react";
import {
  Bot,
  Check,
  CheckCircle2,
  ClipboardList,
  LifeBuoy,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Undo2,
  UserCheck,
  X,
  XCircle,
} from "lucide-react";
import { Button, Card, Kpi, Page, PageHeader, Segmented } from "@/components/ui";
import { APPROVALS, AUDIT, FALLBACK_RULES, POLICIES, type Approval, type AuditEntry, type Impact, type Policy } from "@/lib/v2";

type Autonomy = "suggest" | "low" | "guarded";

const AUTONOMY: Record<Autonomy, string> = {
  suggest: "The agent only suggests. People make every change.",
  low: "The agent makes low-impact changes itself. Medium and high impact wait for approval.",
  guarded: "The agent acts on low and medium impact within guardrails. High impact always waits for approval.",
};

const AUTONOMY_LABEL: Record<Autonomy, string> = { suggest: "Suggest only", low: "Act on low impact", guarded: "Act with guardrails" };

const RESULT: Record<AuditEntry["result"], { icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>; color: string }> = {
  Done: { icon: CheckCircle2, color: "var(--good)" },
  Rejected: { icon: XCircle, color: "var(--critical)" },
  Fallback: { icon: LifeBuoy, color: "var(--warning)" },
  Undone: { icon: Undo2, color: "var(--text-3)" },
};

function ImpactTag({ impact }: { impact: Impact }) {
  const bars = impact === "Low" ? 1 : impact === "Medium" ? 2 : 3;
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5 text-xs font-medium text-ink" title={`${impact} impact`}>
      <span className="flex items-end gap-px" aria-hidden>
        {[1, 2, 3].map((b) => (
          <span key={b} className={`w-[3px] rounded-sm ${b <= bars ? "bg-ink" : "bg-line"}`} style={{ height: 3 + b * 3 }} />
        ))}
      </span>
      {impact}
    </span>
  );
}

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative h-6 w-10 shrink-0 rounded-full transition-colors ${on ? "bg-brand" : "bg-line"}`}
    >
      <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${on ? "left-[18px]" : "left-0.5"}`} />
    </button>
  );
}

/** Very small "drafting" heuristic: the real agent would propose guardrails with an LLM. */
function draftPolicy(goal: string, n: number): Policy {
  const g = goal.toLowerCase();
  const high = /chiller|valve|shut|setpoint|lobby|plant|generator/.test(g);
  const medium = /water|battery|pump|peak|lighting|light/.test(g);
  const impact: Impact = high ? "High" : medium ? "Medium" : "Low";
  const guardrails = [
    "Stay within comfort limits (23–26 °C in occupied areas)",
    high ? "Every change needs approval by the Chief Engineer" : "Changes are logged and can be undone",
    /room|guest/.test(g) ? "Only rooms the PMS shows as vacant" : "Never touch life-safety or kitchen supply",
    "If unsure (confidence < 70%), use the fallback rules",
  ];
  return { id: `new-${n}`, goal: goal.trim().replace(/^./, (c) => c.toUpperCase()), impact, guardrails, on: false, actions7d: 0 };
}

export default function AgentPage() {
  const [autonomy, setAutonomy] = useState<Autonomy>("guarded");
  const [policies, setPolicies] = useState<Policy[]>(POLICIES);
  const [approvals, setApprovals] = useState<Approval[]>(APPROVALS);
  const [audit, setAudit] = useState<AuditEntry[]>(AUDIT);
  const [goal, setGoal] = useState("");
  const [drafted, setDrafted] = useState<string | null>(null);

  const actions7d = policies.reduce((a, p) => a + p.actions7d, 0);

  const decide = (a: Approval, ok: boolean) => {
    setApprovals((xs) => xs.filter((x) => x.id !== a.id));
    setAudit((xs) => [
      { t: "Just now", action: a.action, policy: a.policy, decidedBy: ok ? "Approved · You" : "Rejected · You", result: ok ? "Done" : "Rejected", impact: a.impact },
      ...xs,
    ]);
  };
  const undo = (i: number) =>
    setAudit((xs) => {
      const e = xs[i];
      const next = xs.map((x, j) => (j === i ? { ...x, result: "Undone" as const } : x));
      return [{ t: "Just now", action: `Undo: ${e.action}`, policy: e.policy, decidedBy: "You", result: "Done", impact: e.impact }, ...next];
    });
  const addGoal = () => {
    if (!goal.trim()) return;
    const p = draftPolicy(goal, policies.length + 1);
    setPolicies((ps) => [p, ...ps]);
    setDrafted(p.id);
    setGoal("");
  };

  return (
    <Page>
      <PageHeader
        title="AI agent"
        subtitle={`Give the agent goals, not flowcharts. ${AUTONOMY[autonomy]} Every action is logged, and fixed fallback rules take over if it is offline or unsure.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-xs font-medium">
              <span className="size-2 rounded-full bg-good" /> Agent online
            </span>
            <Segmented
              ariaLabel="Autonomy level"
              value={autonomy}
              onChange={setAutonomy}
              options={(Object.keys(AUTONOMY_LABEL) as Autonomy[]).map((k) => ({ value: k, label: AUTONOMY_LABEL[k] }))}
            />
          </div>
        }
      />

      <div className="grid shrink-0 grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Actions in 7 days" value={String(actions7d)} icon={Bot} tone="var(--s1)" note={`Mode: ${AUTONOMY_LABEL[autonomy]}`} />
        <Kpi label="Waiting for your approval" value={String(approvals.length)} icon={UserCheck} tone="var(--s2)" note="High-impact changes never run on their own" />
        <Kpi label="Saved by the agent (7 days)" value="S$1,284" icon={Sparkles} tone="var(--s3)" note="Measured against the same days last month" />
        <Kpi label="Fallback rules used" value="1" icon={LifeBuoy} tone="var(--s4)" note="6 min today at 02:00 (agent update)" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2 fit:min-h-0 fit:flex-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,1.1fr)] fit:grid-rows-[minmax(0,1.15fr)_minmax(0,1fr)]">
        {/* 1. Approval queue */}
        <Card title="Needs your approval" subtitle="High-impact changes the agent wants to make">
          {approvals.length === 0 ? (
            <div className="grid flex-1 place-items-center py-6 text-center text-sm text-ink-2">
              <span>
                <CheckCircle2 className="mx-auto mb-1 size-6 text-good" /> Nothing waiting. Decisions are in the audit log.
              </span>
            </div>
          ) : (
            <ul className="grid gap-2">
              {approvals.map((a) => (
                <li key={a.id} className="rounded-xl border border-line p-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-semibold leading-snug">{a.action}</span>
                    <ImpactTag impact={a.impact} />
                  </div>
                  <p className="mt-1 text-xs text-ink-2">{a.why}</p>
                  <div className="mt-1 text-xs text-ink-2">
                    Saves <span className="font-medium text-ink">{a.saving}</span> · confidence {a.confidence}% · {a.when}
                  </div>
                  <div className="mt-2 flex gap-2">
                    <Button variant="primary" className="flex-1 py-1.5" onClick={() => decide(a, true)}>
                      <Check className="size-4" /> Approve
                    </Button>
                    <Button className="flex-1 py-1.5" onClick={() => decide(a, false)}>
                      <X className="size-4" /> Reject
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* 2. Goals & guardrails */}
        <Card className="lg:row-span-2" title="Goals and guardrails" subtitle="What the agent works towards, and the limits it must respect">
          <form
            className="flex shrink-0 gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              addGoal();
            }}
          >
            <input
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="New goal, e.g. Dim corridor lights after midnight"
              className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-brand"
            />
            <Button variant="primary" type="submit" disabled={!goal.trim()}>
              <Send className="size-4" /> Draft
            </Button>
          </form>
          <ul className="mt-3 grid gap-2">
            {policies.map((p) => (
              <li key={p.id} className={`rounded-xl border p-3 ${drafted === p.id ? "border-brand bg-brand-soft" : "border-line"}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold leading-snug">{p.goal}</div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-ink-2">
                      <ImpactTag impact={p.impact} />
                      {p.actions7d > 0 ? `${p.actions7d} actions in 7 days` : drafted === p.id ? "Draft: check the guardrails, then switch on" : "Not started"}
                    </div>
                  </div>
                  <Toggle on={p.on} label={`Goal: ${p.goal}`} onChange={(v) => setPolicies((ps) => ps.map((x) => (x.id === p.id ? { ...x, on: v } : x)))} />
                </div>
                <ul className="mt-2 flex flex-wrap gap-1">
                  {p.guardrails.map((g) => (
                    <li key={g} className="inline-flex items-center gap-1 rounded-md bg-surface-2 px-2 py-0.5 text-xs text-ink-2">
                      <ShieldCheck className="size-3" /> {g}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </Card>

        {/* 3. Audit log */}
        <Card className="lg:row-span-2" title="Audit log" subtitle="Every action: who decided, why, and the result. Undo any change.">
          <ul className="grid gap-1.5">
            {audit.map((e, i) => {
              const r = RESULT[e.result];
              const Icon = r.icon;
              return (
                <li key={`${e.t}-${i}`} className="rounded-lg border border-line px-3 py-2">
                  <div className="flex items-start gap-2">
                    <Icon className="mt-0.5 size-4 shrink-0" style={{ color: r.color }} aria-label={e.result} />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm leading-snug">{e.action}</div>
                      <div className="text-xs text-ink-3">
                        {e.t} · {e.decidedBy} · {e.result}
                      </div>
                    </div>
                    {e.result === "Done" && !e.action.startsWith("Undo") && e.t !== "Just now" && (
                      <button onClick={() => undo(i)} className="inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-1 text-xs text-ink-2 hover:bg-surface-2 hover:text-ink">
                        <RotateCcw className="size-3.5" /> Undo
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>

        {/* 4. Fallback rules */}
        <Card title="Fallback rules" subtitle="Fixed rules that run when the agent is offline or unsure">
          <p className="text-xs text-ink-2">{FALLBACK_RULES[0]}</p>
          <ol className="mt-2 grid gap-1.5">
            {FALLBACK_RULES.slice(1).map((r, i) => (
              <li key={r} className="flex items-start gap-2 text-sm">
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-surface-2 text-xs font-semibold">{i + 1}</span>
                {r}
              </li>
            ))}
          </ol>
          <p className="mt-2 flex items-center gap-1.5 text-xs text-ink-3">
            <ClipboardList className="size-3.5" /> Fallback actions are logged like agent actions.
          </p>
        </Card>
      </div>
    </Page>
  );
}
