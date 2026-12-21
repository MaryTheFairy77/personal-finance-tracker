"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { useFinance } from "@/components/FinanceProvider";
import { DEFAULT_CATEGORIES, KIND_META, KINDS, type Kind, type Transaction, todayISO } from "@/lib/finance";

export default function AddPage() {
  return (
    <Suspense>
      <AddRoute />
    </Suspense>
  );
}

function AddRoute() {
  const params = useSearchParams();
  const { transactions, loading } = useFinance();
  const id = params.get("id");
  const existing = id ? transactions.find((t) => t.id === id) : undefined;
  if (id && !existing) {
    return <p className="pt-10 text-center text-sm text-ink-soft">{loading ? "Loading…" : "Entry not found."}</p>;
  }
  const kindParam = params.get("kind");
  const initialKind = KINDS.includes(kindParam as Kind) ? (kindParam as Kind) : "expense";
  return <AddForm key={id ?? "new"} existing={existing} initialKind={initialKind} />;
}

function AddForm({ existing, initialKind }: { existing?: Transaction; initialKind: Kind }) {
  const router = useRouter();
  const { transactions, saveTransaction, deleteTransaction } = useFinance();

  const [kind, setKind] = useState<Kind>(existing?.kind ?? initialKind);
  const [amount, setAmount] = useState(existing ? String(existing.amount) : "");
  const [category, setCategory] = useState(existing?.category ?? "");
  const [custom, setCustom] = useState("");
  const [date, setDate] = useState(existing?.occurred_on ?? todayISO());
  const [note, setNote] = useState(existing?.note ?? "");
  const [excluded, setExcluded] = useState(existing?.exclude_from_stats ?? false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const categories = useMemo(() => {
    const used = transactions.filter((t) => t.kind === kind).map((t) => t.category);
    const all = [...DEFAULT_CATEGORIES[kind], ...used];
    if (existing?.kind === kind) all.push(existing.category);
    return [...new Set(all)];
  }, [transactions, kind, existing]);

  const meta = KIND_META[kind];
  const parsed = Number(amount.replace(/\s/g, "").replace(",", "."));
  const chosenCategory = (custom.trim() || category || "Other").slice(0, 40);
  const valid = Number.isFinite(parsed) && parsed > 0;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) return;
    setBusy(true);
    setErr(null);
    try {
      await saveTransaction(
        { kind, amount: Math.round(parsed * 100) / 100, category: chosenCategory, note: note.trim() || null, occurred_on: date, exclude_from_stats: excluded },
        existing?.id,
      );
      router.push(existing ? "/history" : "/");
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }

  async function remove() {
    if (!existing || !window.confirm("Delete this entry?")) return;
    setBusy(true);
    await deleteTransaction(existing.id);
    router.push("/history");
  }

  return (
    <form onSubmit={save} className="space-y-5 pt-2">
      <h1 className="text-2xl font-semibold tracking-tight">{existing ? "Edit entry" : "Add entry"}</h1>

      <div className="grid grid-cols-4 gap-1 rounded-2xl border border-line bg-card p-1">
        {KINDS.map((k) => (
          <button
            type="button"
            key={k}
            onClick={() => {
              setKind(k);
              setCategory("");
              setCustom("");
            }}
            className="rounded-xl py-2 text-sm font-medium"
            style={k === kind ? { background: KIND_META[k].color, color: "white" } : undefined}
          >
            {KIND_META[k].label}
          </button>
        ))}
      </div>

      <label className="block">
        <span className="label">Amount</span>
        <div className="mt-1 flex items-baseline gap-2 border-b-2 pb-1" style={{ borderColor: meta.color }}>
          <span className="text-3xl font-semibold text-ink-soft">R</span>
          <input
            autoFocus={!existing}
            inputMode="decimal"
            placeholder="0"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^0-9.,\s]/g, ""))}
            className="w-full bg-transparent text-4xl font-semibold tabular-nums outline-none"
          />
        </div>
      </label>

      <div>
        <span className="label">Category</span>
        <div className="mt-2 flex flex-wrap gap-2">
          {categories.map((c) => {
            const on = !custom && category === c;
            return (
              <button
                type="button"
                key={c}
                onClick={() => {
                  setCategory(c);
                  setCustom("");
                }}
                className="chip"
                style={on ? { background: meta.color, borderColor: meta.color, color: "white" } : undefined}
              >
                {c}
              </button>
            );
          })}
        </div>
        <input
          placeholder="Or type a new category"
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          className="field mt-2"
          maxLength={40}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="label">Date</span>
          <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="field mt-1" />
        </label>
        <label className="block">
          <span className="label">Note</span>
          <input placeholder="Optional" value={note} onChange={(e) => setNote(e.target.value)} className="field mt-1" maxLength={200} />
        </label>
      </div>

      <label className="flex items-center gap-2 text-sm text-ink-soft">
        <input type="checkbox" checked={excluded} onChange={(e) => setExcluded(e.target.checked)} />
        Leave out of charts and totals (still shows in History)
      </label>

      {err && <p className="text-sm text-danger">{err}</p>}

      <button disabled={!valid || busy} className="btn-primary w-full" style={{ background: meta.color, color: "white" }}>
        {busy ? "Saving…" : `${existing ? "Save" : meta.verb} ${valid ? `R${parsed.toLocaleString("en-ZA")}` : ""}`}
      </button>
      {existing && (
        <button type="button" onClick={remove} disabled={busy} className="btn-ghost w-full text-danger">
          Delete entry
        </button>
      )}
    </form>
  );
}
