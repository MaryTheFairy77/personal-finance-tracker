"use client";

import Link from "next/link";
import { useState } from "react";
import { money, todayISO } from "@/lib/finance";
import { addDays, iso, toDate } from "@/lib/strata";
import { tripStatus } from "@/lib/trip";
import { useFinance } from "./FinanceProvider";

/** A trip's own budget: what is left and what that means per day. */
export function TripCard() {
  const { statTransactions, trip, saveTrip } = useFinance();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ name: trip.name, from: trip.from, to: trip.to, budget: String(trip.budget) });
  const [err, setErr] = useState<string | null>(null);
  const today = todayISO();
  // Put away once the trip is two weeks behind.
  if (!editing && today > iso(addDays(toDate(trip.to), 14))) return null;
  const s = tripStatus(trip, statTransactions, toDate(today));
  const pct = trip.budget > 0 ? Math.min(100, (s.spent / trip.budget) * 100) : 0;
  const before = today < trip.from;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const budget = Number(draft.budget.replace(/\s/g, "").replace(",", "."));
    if (!draft.name.trim() || !(budget >= 0) || !draft.from || draft.to < draft.from) return setErr("Check the name, dates and budget.");
    try {
      await saveTrip({ name: draft.name.trim(), from: draft.from, to: draft.to, budget });
      setEditing(false);
      setErr(null);
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  return (
    <section className="card">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="label">{trip.name} budget</h2>
        <button onClick={() => setEditing(!editing)} className="text-sm underline underline-offset-4">{editing ? "Close" : "Edit"}</button>
      </div>
      <p className="text-3xl font-semibold tabular-nums" style={s.left < 0 ? { color: "var(--color-danger)" } : undefined}>
        {money(Math.abs(s.left))} <span className="text-sm font-normal text-ink-soft">{s.left < 0 ? "over" : "left"}</span>
      </p>
      <div className="mt-2 h-2.5 rounded-full bg-line">
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: "var(--color-lux)" }} />
      </div>
      <p className="mt-2 text-sm">
        {s.daysLeft > 0 ? <><b>{money(s.daily)}</b> a day for {s.daysLeft} days{before ? ", from " + toDate(trip.from).toLocaleDateString("en-ZA", { day: "numeric", month: "short" }) : ""}</> : "Trip finished."}
      </p>
      <p className="mt-1 text-xs text-ink-soft">{money(s.spent)} of {money(trip.budget)} spent</p>
      <Link href="/add" className="mt-2 inline-block text-sm underline underline-offset-4">Log a purchase</Link>
      {editing && (
        <form onSubmit={submit} className="mt-3 space-y-3 border-t border-line pt-3">
          {([["name", "Trip", "text"], ["budget", "Budget R (your money plus any gifts)", "text"], ["from", "From", "date"], ["to", "To", "date"]] as const).map(([key, label, type]) => (
            <label key={key} className="block">
              <span className="label">{label}</span>
              <input type={type} inputMode={key === "budget" ? "decimal" : undefined} value={draft[key]}
                onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} className="field mt-1 py-2" />
            </label>
          ))}
          <p className="text-xs text-ink-soft">
            Spending dated inside the trip counts, except subscriptions, bank fees and charity. For things bought beforehand, use the category &quot;{trip.name}&quot;.
          </p>
          <button className="btn-primary w-full py-2">Save</button>
          {err && <p className="text-sm text-danger">{err}</p>}
        </form>
      )}
    </section>
  );
}
