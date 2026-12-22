"use client";

import Link from "next/link";
import { useState } from "react";
import { AccountsCard } from "@/components/AccountsCard";
import { BalanceCard } from "@/components/BalanceCard";
import { useFinance } from "@/components/FinanceProvider";
import { Hero, Visuals } from "@/components/home";
import { PlanRow } from "@/components/PlanRow";
import { ThemeToggle } from "@/components/ThemeToggle";
import { TripCard } from "@/components/TripCard";
import { ZakatCard } from "@/components/ZakatCard";
import { todayISO } from "@/lib/finance";
import { model, range, shift, toDate, type Period } from "@/lib/strata";

const PERIODS: [Period, string][] = [["week", "Week"], ["month", "Month"], ["year", "Year"], ["life", "Lifetime"]];

export default function Home() {
  const { statTransactions: txs, planItems, anchor, trip, error, signOut } = useFinance();
  const today = toDate(todayISO());
  const first = txs.length ? toDate(txs[txs.length - 1].occurred_on) : today;
  const [period, setPeriod] = useState<Period>("month");
  const [at, setAt] = useState(today);
  const m = model(txs, planItems, anchor, period, at, first, today, trip);
  const due = planItems.filter((p) => !p.done_on && p.due_on <= todayISO());
  const step = (n: number) => {
    const next = shift(period, at, n);
    setAt(next > today ? today : next);
  };
  const props = { m, all: txs, period, at, first, today };

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between pt-2">
        <h1 className="text-2xl font-semibold tracking-tight">Money Map</h1>
        <div className="flex items-center gap-3">
          <ThemeToggle />
          <button onClick={signOut} className="text-xs text-ink-soft underline underline-offset-4">Sign out</button>
        </div>
      </header>

      <div className="grid grid-cols-4 gap-1 rounded-2xl border border-line bg-card p-1" role="group" aria-label="Period">
        {PERIODS.map(([p, label]) => (
          <button key={p} aria-pressed={period === p} onClick={() => { setPeriod(p); setAt(today); }}
            className={`rounded-xl py-2 text-sm font-medium ${period === p ? "bg-ink text-card" : "text-ink-soft"}`}>
            {label}
          </button>
        ))}
      </div>
      {period !== "life" && (
        <div className="flex items-center justify-center gap-2">
          <button aria-label="Earlier" disabled={m.start <= first} onClick={() => step(-1)} className="h-9 w-9 rounded-full text-lg disabled:opacity-30">‹</button>
          <span className="min-w-36 text-center text-sm font-semibold">{range(period, at, first, today).label}</span>
          <button aria-label="Later" disabled={m.end > today} onClick={() => step(1)} className="h-9 w-9 rounded-full text-lg disabled:opacity-30">›</button>
        </div>
      )}
      {error && <p className="card text-sm text-danger">Couldn&apos;t load data: {error}</p>}

      {!anchor && <BalanceCard />}
      <Hero key={`${period}-${m.label}`} m={m} />
      {anchor && <BalanceCard />}

      <TripCard />

      {due.length > 0 && (
        <section className="card p-0">
          <div className="flex items-center justify-between px-4 pt-4 pb-1">
            <h2 className="label">Plan steps due</h2>
            <Link href="/plan" className="text-sm text-ink-soft underline underline-offset-4">Open plan</Link>
          </div>
          <ul className="divide-y divide-line">{due.map((p) => <PlanRow key={p.id} item={p} />)}</ul>
        </section>
      )}

      <ZakatCard />
      <Visuals {...props} />
      <AccountsCard />
    </div>
  );
}
