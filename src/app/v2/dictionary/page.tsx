"use client";

import { useState } from "react";
import { AlertOctagon, CheckCircle2, Clock, Database, Download, FileSignature, ShieldAlert } from "lucide-react";
import { Button, Card, Kpi, Page, PageHeader, Segmented } from "@/components/ui";
import { DICTIONARY, LATENCY, SCHEMA_FIELDS, type Term } from "@/lib/v2";

const STATUS: Record<Term["status"], { icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>; color: string }> = {
  Blocker: { icon: AlertOctagon, color: "var(--critical)" },
  "Pending hotel sign-off": { icon: Clock, color: "var(--warning)" },
  "Signed off": { icon: CheckCircle2, color: "var(--good)" },
};

type Filter = "all" | "open" | "signed";

export default function DictionaryPage() {
  const [terms, setTerms] = useState<(Term & { signedBy?: string })[]>(DICTIONARY);
  const [filter, setFilter] = useState<Filter>("all");
  const blockers = terms.filter((t) => t.status === "Blocker").length;
  const pending = terms.filter((t) => t.status === "Pending hotel sign-off").length;
  const signed = terms.filter((t) => t.status === "Signed off").length;
  const shown = terms.filter((t) => (filter === "all" ? true : filter === "signed" ? t.status === "Signed off" : t.status !== "Signed off"));

  const signOff = (term: string) =>
    setTerms((ts) => ts.map((t) => (t.term === term ? { ...t, status: "Signed off", signedBy: `${t.owner} · just now` } : t)));

  const exportCsv = () => {
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const rows = [
      ["Term", "Definition", "Options considered", "Proposed definition", "Owner", "Status"],
      ...terms.map((t) => [t.term, t.definition, t.options ?? "", t.proposed, t.owner, t.status]),
    ];
    const blob = new Blob([rows.map((r) => r.map(esc).join(",")).join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "hesp-data-dictionary.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <Page>
      <PageHeader
        title="Data dictionary"
        subtitle="One shared meaning for every number on the platform. Terms marked Blocker must be signed off by the hotel before the sprint is committed."
        actions={
          <Button onClick={exportCsv}>
            <Download className="size-4" /> Export for sign-off (CSV)
          </Button>
        }
      />

      <div className="grid shrink-0 grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Blockers" value={String(blockers)} icon={ShieldAlert} tone="var(--s2)" note={blockers ? "“Live” and “Rooms” must be agreed first" : "None: ready for sprint"} />
        <Kpi label="Waiting for hotel sign-off" value={String(pending)} icon={Clock} tone="var(--s4)" note="Owner named for each term" />
        <Kpi label="Signed off" value={`${signed} / ${terms.length}`} icon={FileSignature} tone="var(--s3)" note="Locked definitions" />
        <Kpi label="Data schema" value="1 table" icon={Database} tone="var(--s1)" note="All utilities, one reading format" />
      </div>

      <div className="grid gap-4 fit:min-h-0 fit:flex-1 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] fit:grid-rows-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card
          className="xl:row-span-2"
          title="Terms and definitions"
          subtitle="Proposed definition, options considered, owner and status"
          action={
            <Segmented
              ariaLabel="Filter terms"
              value={filter}
              onChange={setFilter}
              options={[
                { value: "all", label: "All" },
                { value: "open", label: "Open" },
                { value: "signed", label: "Signed off" },
              ]}
            />
          }
        >
          <ul className="grid gap-2">
            {shown.map((t) => {
              const s = STATUS[t.status];
              const Icon = s.icon;
              return (
                <li
                  key={t.term}
                  className={`rounded-xl border p-3 ${t.status === "Blocker" ? "border-critical/50" : "border-line"}`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold">{t.term}</div>
                      <div className="text-xs text-ink-2">{t.definition}</div>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5 text-xs font-medium">
                      <Icon className="size-3.5" style={{ color: s.color }} /> {t.status}
                    </span>
                  </div>
                  {t.options && (
                    <div className="mt-2 text-xs text-ink-2">
                      <span className="font-medium text-ink">Options: </span>
                      {t.options}
                    </div>
                  )}
                  <div className="mt-1 text-sm">
                    <span className="font-medium">Proposed: </span>
                    {t.proposed}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-2">
                    <span>Owner: {t.signedBy ?? t.owner}</span>
                    {t.status !== "Signed off" && (
                      <button onClick={() => signOff(t.term)} className="rounded-md border border-line px-2 py-1 font-medium text-ink hover:bg-surface-2">
                        Mark signed off
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>

        <Card title="Refresh rates by data stream" subtitle="What “Live” means for each part of the platform">
          <table className="w-full text-sm">
            <thead className="text-xs text-ink-2">
              <tr>
                <th className="border-b border-line py-1.5 pr-2 text-left font-medium">Stream</th>
                <th className="border-b border-line py-1.5 pr-2 text-left font-medium">Target</th>
                <th className="border-b border-line py-1.5 text-left font-medium">Today</th>
              </tr>
            </thead>
            <tbody>
              {LATENCY.map((l) => (
                <tr key={l.stream} className="border-b border-line last:border-0">
                  <td className="py-1.5 pr-2">{l.stream}</td>
                  <td className="py-1.5 pr-2 tabular">{l.sla}</td>
                  <td className="py-1.5">
                    <span className="inline-flex items-center gap-1 text-xs">
                      {l.ok ? <CheckCircle2 className="size-3.5 text-good" /> : <AlertOctagon className="size-3.5 text-serious" />}
                      {l.actual}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <section id="schema" className="contents">
          <Card title="Multi-utility data schema" subtitle="Every meter reading, any utility, one format: adding gas or EV chargers needs no redesign">
            <table className="w-full text-sm">
              <thead className="text-xs text-ink-2">
                <tr>
                  <th className="border-b border-line py-1.5 pr-2 text-left font-medium">Field</th>
                  <th className="border-b border-line py-1.5 text-left font-medium">Example · purpose</th>
                </tr>
              </thead>
              <tbody>
                {SCHEMA_FIELDS.map((f) => (
                  <tr key={f.field} className="border-b border-line align-top last:border-0">
                    <td className="py-1.5 pr-2 font-mono text-xs font-medium">{f.field}</td>
                    <td className="py-1.5 text-xs">
                      <span className="block font-mono text-ink">{f.example}</span>
                      <span className="block text-ink-2">{f.note}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </section>
      </div>
    </Page>
  );
}
