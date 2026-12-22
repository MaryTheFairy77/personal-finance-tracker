"use client";

import { useState } from "react";
import { money, todayISO } from "@/lib/finance";
import { addDays, iso, toDate } from "@/lib/strata";
import { useFinance } from "./FinanceProvider";

const RATE = 0.025;
const num = (s: string) => Number(s.replace(/\s/g, "").replace(",", "."));

/** Zakat paid in the current lunar year against what you owe. Only the "Zakat" category counts. */
export function ZakatCard() {
  const { statTransactions, zakat, saveZakat } = useFinance();
  const [editing, setEditing] = useState(false);
  const [wealth, setWealth] = useState("");
  const [due, setDue] = useState("");
  const [from, setFrom] = useState(zakat?.from ?? todayISO());
  const [err, setErr] = useState<string | null>(null);

  // A lunar year is about 354 days.
  const end = zakat ? iso(addDays(toDate(zakat.from), 354)) : "";
  const given = statTransactions.filter((t) => t.kind === "expense" && ["Zakat", "Charity", "Sadaqah"].includes(t.category));
  const paid = zakat ? given.filter((t) => t.category === "Zakat" && t.occurred_on >= zakat.from && t.occurred_on < end).reduce((n, t) => n + t.amount, 0) : 0;
  const thisYear = given.filter((t) => t.occurred_on >= `${todayISO().slice(0, 4)}-01-01`).reduce((n, t) => n + t.amount, 0);
  const pct = zakat && zakat.due > 0 ? Math.min(100, (paid / zakat.due) * 100) : 0;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const amount = due.trim() ? num(due) : wealth.trim() ? num(wealth) * RATE : (zakat?.due ?? NaN);
    if (!Number.isFinite(amount) || amount < 0 || !from) return setErr("Enter your zakatable wealth or the amount due.");
    try {
      await saveZakat({ due: Math.round(amount * 100) / 100, from });
      setEditing(false);
      setErr(null);
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  return (
    <section className="card">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="label">Zakat and charity</h2>
        <button onClick={() => setEditing(!editing)} className="text-sm underline underline-offset-4">
          {editing ? "Close" : zakat ? "Edit" : "Set up"}
        </button>
      </div>
      {zakat ? (
        <>
          <div className="flex justify-between text-sm">
            <span>Zakat paid</span>
            <span className="tabular-nums">{money(paid)} <span className="text-ink-soft">/ {money(zakat.due)}</span></span>
          </div>
          <div className="mt-1 h-2.5 rounded-full bg-line">
            <div className="h-full rounded-full" style={{ width: `${pct}%`, background: "var(--color-give)" }} />
          </div>
          <p className="mt-1 text-xs text-ink-soft">
            {paid >= zakat.due ? "Met for this zakat year." : `${money(zakat.due - paid)} still to give`} · year {zakat.from} to {end}
          </p>
        </>
      ) : (
        <p className="text-sm text-ink-soft">Set what you owe to track it through your zakat year.</p>
      )}
      <p className="mt-2 text-xs text-ink-soft">All charity logged this calendar year: {money(thisYear)}</p>
      {editing && (
        <form onSubmit={submit} className="mt-3 space-y-3 border-t border-line pt-3">
          <label className="block">
            <span className="label">Zakat year started</span>
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="field mt-1 py-2" />
          </label>
          <label className="block">
            <span className="label">Zakatable wealth R (we take 2.5%)</span>
            <input inputMode="decimal" value={wealth} onChange={(e) => setWealth(e.target.value)} className="field mt-1 py-2" />
          </label>
          <label className="block">
            <span className="label">Or the amount due R</span>
            <input inputMode="decimal" value={due} onChange={(e) => setDue(e.target.value)} className="field mt-1 py-2" />
          </label>
          <p className="text-xs text-ink-soft">
            This is only a calculator. It does not check the nisab threshold or which assets count, so confirm those with a scholar or a zakat body.
            Log payments with the category &quot;Zakat&quot;. Other charity is not counted towards it.
          </p>
          <button className="btn-primary w-full py-2">Save</button>
          {err && <p className="text-sm text-danger">{err}</p>}
        </form>
      )}
    </section>
  );
}
