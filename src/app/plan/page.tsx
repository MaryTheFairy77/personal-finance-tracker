"use client";

import { useState } from "react";
import { GoalsSection } from "@/components/Goals";
import { ZakatCard } from "@/components/ZakatCard";
import { TripCard } from "@/components/TripCard";
import { type NewPlanItem, useFinance } from "@/components/FinanceProvider";
import { PlanRow, fmtDate } from "@/components/PlanRow";
import {
  DEFAULT_CATEGORIES,
  KIND_META,
  type Kind,
  type PlanItem,
  addMonths,
  allocationActuals,
  money,
  taxYear,
  tfsaContributions,
  todayISO,
} from "@/lib/finance";


export default function PlanPage() {
  const { planItems } = useFinance();
  const [adding, setAdding] = useState(false);
  const today = todayISO();
  const soon = addMonths(today, 1);
  const open = planItems.filter((p) => !p.done_on);
  const due = open.filter((p) => p.due_on <= today);
  const upcoming = open.filter((p) => p.due_on > today && p.due_on <= soon);
  const later = open.filter((p) => p.due_on > soon);
  const done = planItems.filter((p) => p.done_on).sort((a, b) => b.done_on!.localeCompare(a.done_on!));

  if (adding) return <PlanItemForm onDone={() => setAdding(false)} />;

  return (
    <div className="space-y-4 pt-2">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Plan</h1>
        <button onClick={() => setAdding(true)} className="text-sm text-ink-soft underline underline-offset-4">
          Add step
        </button>
      </div>
      <p className="text-sm text-ink-soft">
        Your broker&apos;s recurring investment does the buying. Tick each step here once it has gone through, and it&apos;s
        logged as a transaction.
      </p>

      <PlanList title="Due now" items={due} highlight empty="Nothing due. Nice." />
      {upcoming.length > 0 && <PlanList title="Next 30 days" items={upcoming} />}
      {later.length > 0 && <PlanList title="Later" items={later} />}

      <TripCard />
      <GoalsSection />
      <ZakatCard />
      <AllocationCard />
      <TfsaCard />

      {done.length > 0 && <PlanList title="Done" items={done.slice(0, 12)} />}
    </div>
  );
}

function PlanList({ title, items, highlight, empty }: { title: string; items: PlanItem[]; highlight?: boolean; empty?: string }) {
  return (
    <section className="card p-0" style={highlight && items.length ? { borderColor: KIND_META.investment.color } : undefined}>
      <h2 className="label px-4 pt-4 pb-1">{title}</h2>
      {items.length === 0 ? (
        <p className="px-4 pb-4 text-sm text-ink-soft">{empty}</p>
      ) : (
        <ul className="divide-y divide-line">
          {items.map((p) => (
            <PlanRow key={p.id} item={p} />
          ))}
        </ul>
      )}
    </section>
  );
}

function PlanItemForm({ onDone }: { onDone: () => void }) {
  const { savePlanItems } = useFinance();
  const [kind, setKind] = useState<Kind>("investment");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [amount, setAmount] = useState("");
  const [due, setDue] = useState(todayISO());
  const [repeat, setRepeat] = useState("1");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const n = Math.max(1, Math.min(36, Number(repeat) || 1));
  const valid = title.trim() && category.trim() && Number(amount) > 0;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) return;
    setBusy(true);
    const items: NewPlanItem[] = Array.from({ length: n }, (_, i) => ({
      title: title.trim(),
      kind,
      category: category.trim(),
      amount: Number(amount),
      due_on: addMonths(due, i),
    }));
    try {
      await savePlanItems(items);
      onDone();
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 pt-2">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">New plan step</h1>
        <button type="button" onClick={onDone} className="text-sm text-ink-soft underline underline-offset-4">
          Cancel
        </button>
      </div>
      <div className="grid grid-cols-2 gap-1 rounded-2xl border border-line bg-card p-1">
        {(["investment", "saving"] as const).map((k) => (
          <button
            type="button"
            key={k}
            onClick={() => setKind(k)}
            className="rounded-xl py-2 text-sm font-medium"
            style={k === kind ? { background: KIND_META[k].color, color: "white" } : undefined}
          >
            {KIND_META[k].label}
          </button>
        ))}
      </div>
      <label className="block">
        <span className="label">What</span>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Buy STXSHA" className="field mt-1" maxLength={80} />
      </label>
      <label className="block">
        <span className="label">Category or ticker</span>
        <input
          value={category}
          onChange={(e) => setCategory(e.target.value.slice(0, 40))}
          placeholder="e.g. STXSHA"
          list="plan-cats"
          className="field mt-1"
        />
        <datalist id="plan-cats">
          {DEFAULT_CATEGORIES[kind].map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </label>
      <div className="grid grid-cols-3 gap-3">
        <label className="block">
          <span className="label">Amount R</span>
          <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))} className="field mt-1" />
        </label>
        <label className="block">
          <span className="label">First due</span>
          <input type="date" value={due} onChange={(e) => setDue(e.target.value)} className="field mt-1 px-2" />
        </label>
        <label className="block">
          <span className="label">Months</span>
          <input inputMode="numeric" value={repeat} onChange={(e) => setRepeat(e.target.value.replace(/\D/g, ""))} className="field mt-1" />
        </label>
      </div>
      <p className="text-xs text-ink-soft">
        {n > 1 ? `Creates ${n} monthly steps, ${fmtDate(due)} to ${fmtDate(addMonths(due, n - 1))}.` : "One-off step."}
      </p>
      {err && <p className="text-sm text-danger">{err}</p>}
      <button disabled={!valid || busy} className="btn-primary w-full">
        {busy ? "Saving…" : "Save"}
      </button>
    </form>
  );
}

function AllocationCard() {
  const { transactions, allocations, saveAllocation, deleteAllocation } = useFinance();
  const [editing, setEditing] = useState(false);
  const [ticker, setTicker] = useState("");
  const [pct, setPct] = useState("");
  const [tfsa, setTfsa] = useState(true);
  const { total, rows } = allocationActuals(transactions, allocations);
  const targetSum = allocations.reduce((s, a) => s + a.target_pct, 0);

  return (
    <section className="card">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="label">Target vs actual</h2>
        <button onClick={() => setEditing(!editing)} className="text-sm text-ink-soft underline underline-offset-4">
          {editing ? "Done" : "Edit"}
        </button>
      </div>
      {rows.length === 0 && !editing && (
        <p className="text-sm text-ink-soft">Set target weights (e.g. STXWIS 60%, STXSHA 40%) to see how your buys compare.</p>
      )}
      <ul className="space-y-3">
        {rows.map(({ a, amount, pct: actual }) => (
          <li key={a.id}>
            <div className="flex items-baseline justify-between text-sm">
              <span className="font-medium">
                {a.ticker} {a.tfsa && <span className="text-xs font-normal text-ink-soft">TFSA</span>}
              </span>
              <span className="tabular-nums">
                {money(amount)} · {Math.round(actual)}% <span className="text-ink-soft">/ {a.target_pct}%</span>
                {editing && (
                  <button onClick={() => deleteAllocation(a.id)} className="ml-2 text-danger">
                    ✕
                  </button>
                )}
              </span>
            </div>
            <div className="relative mt-1 h-2.5 rounded-full" style={{ background: KIND_META.investment.soft }}>
              <div className="h-full rounded-full" style={{ width: `${Math.min(100, actual)}%`, background: KIND_META.investment.color }} />
              <div className="absolute top-[-3px] h-4 w-0.5 bg-ink" style={{ left: `${Math.min(100, a.target_pct)}%` }} title="Target" />
            </div>
          </li>
        ))}
      </ul>
      {rows.length > 0 && total > 0 && (
        <p className="mt-3 text-xs text-ink-soft">
          Black tick = target. {rebalanceHint(rows, total)}
        </p>
      )}
      {editing && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!ticker.trim() || !(Number(pct) >= 0)) return;
            const existing = allocations.find((x) => x.ticker === ticker.trim().toUpperCase());
            await saveAllocation({ ticker: ticker.trim().toUpperCase(), label: null, target_pct: Number(pct), tfsa }, existing?.id);
            setTicker("");
            setPct("");
          }}
          className="mt-4 space-y-2 border-t border-line pt-3"
        >
          <div className="flex gap-2">
            <input placeholder="Ticker" value={ticker} onChange={(e) => setTicker(e.target.value)} className="field flex-1 py-2" maxLength={20} />
            <input placeholder="%" inputMode="decimal" value={pct} onChange={(e) => setPct(e.target.value.replace(/[^0-9.]/g, ""))} className="field w-20 py-2" />
            <button className="btn-primary py-2">Save</button>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={tfsa} onChange={(e) => setTfsa(e.target.checked)} /> Held in my TFSA
          </label>
          <p className="text-xs text-ink-soft">
            Targets add up to {targetSum}%. Log buys with the ticker as the category so they count here.
          </p>
        </form>
      )}
    </section>
  );
}

function rebalanceHint(rows: { a: { ticker: string; target_pct: number }; amount: number; pct: number }[], total: number): string {
  const worst = [...rows].sort((x, y) => x.pct - x.a.target_pct - (y.pct - y.a.target_pct))[0];
  const gap = worst.a.target_pct - worst.pct;
  if (gap < 2) return "You're close to target.";
  return `${worst.a.ticker} is ${Math.round(gap)} points under target, about ${money((gap / 100) * total)} at today's totals. Tilt your next buy that way.`;
}

function TfsaCard() {
  const { transactions, allocations, settings, saveSettings } = useFinance();
  const [editing, setEditing] = useState(false);
  const [before, setBefore] = useState(String(settings.tfsa_used_before_app));
  const ty = taxYear();
  const contribs = tfsaContributions(transactions, allocations);
  const thisYear = contribs.filter((t) => t.occurred_on >= ty.start && t.occurred_on < ty.end).reduce((s, t) => s + t.amount, 0);
  const lifetime = settings.tfsa_used_before_app + contribs.reduce((s, t) => s + t.amount, 0);
  const bars = [
    { label: `Tax year ${ty.label}`, used: thisYear, limit: settings.tfsa_annual_limit },
    { label: "Lifetime", used: lifetime, limit: settings.tfsa_lifetime_limit },
  ];

  return (
    <section className="card">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="label">TFSA room</h2>
        <button onClick={() => setEditing(!editing)} className="text-sm text-ink-soft underline underline-offset-4">
          {editing ? "Close" : "Edit"}
        </button>
      </div>
      <ul className="space-y-3">
        {bars.map((b) => (
          <li key={b.label}>
            <div className="flex justify-between text-sm">
              <span>{b.label}</span>
              <span className="tabular-nums">
                {money(b.used)} <span className="text-ink-soft">/ {money(b.limit)}</span>
              </span>
            </div>
            <div className="mt-1 h-2.5 rounded-full" style={{ background: KIND_META.saving.soft }}>
              <div
                className="h-full rounded-full"
                style={{ width: `${Math.min(100, (b.used / b.limit) * 100)}%`, background: b.used > b.limit ? "var(--color-danger)" : KIND_META.saving.color }}
              />
            </div>
            <p className="mt-0.5 text-xs text-ink-soft">
              {b.used > b.limit ? `${money(b.used - b.limit)} over: SARS taxes the excess at 40%` : `${money(b.limit - b.used)} left`}
            </p>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-ink-soft">
        Counts investing or saving logged under a TFSA ticker or the &quot;TFSA&quot; category. Tax year runs 1 March to end February.
      </p>
      {editing && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await saveSettings({ ...settings, tfsa_used_before_app: Number(before) || 0 });
            setEditing(false);
          }}
          className="mt-3 flex items-end gap-2 border-t border-line pt-3"
        >
          <label className="flex-1">
            <span className="label">Used before this app (lifetime) R</span>
            <input inputMode="decimal" value={before} onChange={(e) => setBefore(e.target.value.replace(/[^0-9.]/g, ""))} className="field mt-1 py-2" />
          </label>
          <button className="btn-primary py-2">Save</button>
        </form>
      )}
    </section>
  );
}
