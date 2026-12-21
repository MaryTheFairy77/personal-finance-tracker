"use client";

import { useState } from "react";
import { useFinance } from "@/components/FinanceProvider";
import { GoalBar } from "@/components/ui";
import { DEFAULT_CATEGORIES, KIND_META, KINDS, type Goal, type Kind, goalProgress, monthKey, todayISO } from "@/lib/finance";

type Draft = Omit<Goal, "id" | "created_at">;

const PRESETS: { label: string; draft: Partial<Draft> }[] = [
  { label: "Monthly spending cap", draft: { name: "Monthly spending", kind: "expense", period: "monthly" } },
  { label: "Monthly savings", draft: { name: "Save every month", kind: "saving", period: "monthly" } },
  { label: "Monthly investing", draft: { name: "Invest every month", kind: "investment", period: "monthly" } },
  { label: "Monthly earnings", draft: { name: "Earn every month", kind: "income", period: "monthly" } },
  { label: "Emergency fund", draft: { name: "Emergency fund", kind: "saving", period: "total", category: "Emergency fund" } },
  { label: "Category budget", draft: { name: "Eating out budget", kind: "expense", period: "monthly", category: "Eating out" } },
];

const blank = (): Draft => ({
  name: "",
  kind: "saving",
  period: "monthly",
  category: null,
  target: 0,
  start_date: todayISO(),
  deadline: null,
});

export function GoalsSection() {
  const { goals, statTransactions: transactions, saveGoal, deleteGoal } = useFinance();
  const [editing, setEditing] = useState<{ id?: string; draft: Draft } | null>(null);
  const month = monthKey(new Date());

  if (editing) {
    return (
      <GoalForm
        initial={editing.draft}
        isEdit={!!editing.id}
        onCancel={() => setEditing(null)}
        onSave={async (d) => {
          await saveGoal(d, editing.id);
          setEditing(null);
        }}
        onDelete={
          editing.id
            ? async () => {
                if (!window.confirm("Delete this goal?")) return;
                await deleteGoal(editing.id!);
                setEditing(null);
              }
            : undefined
        }
      />
    );
  }

  return (
    <div className="space-y-4 pt-2">
      <h2 className="text-lg font-semibold tracking-tight">Goals and caps</h2>

      {goals.length > 0 && (
        <section className="card space-y-5">
          {goals.map((g) => (
            <GoalBar
              key={g.id}
              p={goalProgress(g, transactions, month)}
              onClick={() => {
                const { id, created_at, ...draft } = g;
                void created_at;
                setEditing({ id, draft });
              }}
            />
          ))}
          <p className="text-xs text-ink-soft">
            The thin line on a monthly bar is even pace: where you&apos;d be if the month went smoothly. Tap a goal to edit it.
          </p>
        </section>
      )}

      <section>
        <h2 className="label mb-2">New goal</h2>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button key={p.label} onClick={() => setEditing({ draft: { ...blank(), ...p.draft } })} className="chip">
              {p.label}
            </button>
          ))}
          <button onClick={() => setEditing({ draft: blank() })} className="chip">
            Custom…
          </button>
        </div>
      </section>
    </div>
  );
}

function GoalForm({
  initial,
  isEdit,
  onSave,
  onCancel,
  onDelete,
}: {
  initial: Draft;
  isEdit: boolean;
  onSave: (d: Draft) => Promise<void>;
  onCancel: () => void;
  onDelete?: () => Promise<void>;
}) {
  const [d, setD] = useState<Draft>(initial);
  const [target, setTarget] = useState(initial.target ? String(initial.target) : "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));
  const parsed = Number(target.replace(/\s/g, "").replace(",", "."));
  const valid = d.name.trim() && parsed > 0;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) return;
    setBusy(true);
    try {
      await onSave({ ...d, name: d.name.trim(), target: parsed, deadline: d.period === "total" ? d.deadline : null });
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }

  const cap = d.kind === "expense";

  return (
    <form onSubmit={submit} className="space-y-4 pt-2">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">{isEdit ? "Edit goal" : "New goal"}</h1>
        <button type="button" onClick={onCancel} className="text-sm text-ink-soft underline underline-offset-4">
          Cancel
        </button>
      </div>

      <label className="block">
        <span className="label">Name</span>
        <input value={d.name} onChange={(e) => set("name", e.target.value)} className="field mt-1" maxLength={60} required />
      </label>

      <div>
        <span className="label">Tracks</span>
        <div className="mt-1 grid grid-cols-4 gap-1 rounded-2xl border border-line bg-card p-1">
          {KINDS.map((k) => (
            <button
              type="button"
              key={k}
              onClick={() => setD((x) => ({ ...x, kind: k as Kind, category: null }))}
              className="rounded-xl py-2 text-sm font-medium"
              style={k === d.kind ? { background: KIND_META[k].color, color: "white" } : undefined}
            >
              {KIND_META[k].label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <span className="label">Type</span>
        <div className="mt-1 grid grid-cols-2 gap-2">
          {(["monthly", "total"] as const).map((p) => (
            <button
              type="button"
              key={p}
              onClick={() => set("period", p)}
              className={`rounded-xl border px-3 py-2.5 text-left text-sm ${d.period === p ? "border-ink" : "border-line"}`}
            >
              <span className="block font-medium">{p === "monthly" ? "Every month" : "Running total"}</span>
              <span className="text-xs text-ink-soft">
                {p === "monthly" ? (cap ? "Stay under each month" : "Reach each month") : "Build up to an amount"}
              </span>
            </button>
          ))}
        </div>
      </div>

      <label className="block">
        <span className="label">Category (optional)</span>
        <select value={d.category ?? ""} onChange={(e) => set("category", e.target.value || null)} className="field mt-1">
          <option value="">All {KIND_META[d.kind].label.toLowerCase()}</option>
          {DEFAULT_CATEGORIES[d.kind].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>

      <label className="block">
        <span className="label">{cap ? "Limit" : "Target"} (R)</span>
        <input inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value.replace(/[^0-9.,\s]/g, ""))} className="field mt-1" placeholder="0" />
      </label>

      {d.period === "total" && (
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="label">Counting from</span>
            <input type="date" value={d.start_date} onChange={(e) => set("start_date", e.target.value)} className="field mt-1" />
          </label>
          <label className="block">
            <span className="label">Deadline</span>
            <input type="date" value={d.deadline ?? ""} onChange={(e) => set("deadline", e.target.value || null)} className="field mt-1" />
          </label>
        </div>
      )}

      {err && <p className="text-sm text-danger">{err}</p>}
      <button disabled={!valid || busy} className="btn-primary w-full">
        {busy ? "Saving…" : "Save goal"}
      </button>
      {onDelete && (
        <button type="button" onClick={onDelete} className="btn-ghost w-full text-danger">
          Delete goal
        </button>
      )}
    </form>
  );
}
