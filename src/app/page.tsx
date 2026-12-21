"use client";

import Link from "next/link";
import { useState } from "react";
import { AccountsCard } from "@/components/AccountsCard";
import { useFinance } from "@/components/FinanceProvider";
import { PlanRow } from "@/components/PlanRow";
import { GoalBar, MonthSwitcher } from "@/components/ui";
import {
  KIND_META,
  KINDS,
  byCategory,
  goalProgress,
  inMonth,
  money,
  monthKey,
  monthLabel,
  shiftMonth,
  todayISO,
  totalsFor,
} from "@/lib/finance";

export default function Dashboard() {
  const { transactions, goals, planItems, loading, error, signOut, session } = useFinance();
  const duePlan = planItems.filter((p) => !p.done_on && p.due_on <= todayISO());
  const [month, setMonth] = useState(monthKey(new Date()));

  const monthTxs = inMonth(transactions, month);
  const t = totalsFor(monthTxs);
  const prev = totalsFor(inMonth(transactions, shiftMonth(month, -1)));
  const leftOver = t.income - t.expense - t.saving - t.investment;
  const putAway = t.saving + t.investment;
  const saveRate = t.income > 0 ? putAway / t.income : null;
  const spendCats = byCategory(monthTxs, "expense");
  const progress = goals.map((g) => goalProgress(g, transactions, month));

  const trendMonths = Array.from({ length: 6 }, (_, i) => shiftMonth(month, i - 5));
  const trend = trendMonths.map((m) => ({ m, ...totalsFor(inMonth(transactions, m)) }));
  const trendMax = Math.max(1, ...trend.map((x) => Math.max(x.income, x.expense + x.saving + x.investment)));

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between pt-2">
        <div>
          <p className="text-sm text-ink-soft">Hi {session?.user.email?.split("@")[0]}</p>
          <h1 className="text-2xl font-semibold tracking-tight">Money Map</h1>
        </div>
        <button onClick={signOut} className="text-xs text-ink-soft underline underline-offset-4">
          Sign out
        </button>
      </header>

      <div className="flex justify-center">
        <MonthSwitcher month={month} onChange={setMonth} />
      </div>

      {error && <p className="card text-sm text-[#d23b2a]">Couldn&apos;t load data: {error}</p>}

      <section className="card bg-ink text-card" style={{ background: "var(--color-ink)", color: "var(--color-card)" }}>
        <p className="text-xs font-semibold tracking-wide uppercase opacity-70">Unallocated this month</p>
        <p className="mt-1 text-4xl font-semibold tabular-nums">{money(leftOver)}</p>
        <p className="mt-1 text-sm opacity-70">
          Earned {money(t.income)} − spent {money(t.expense)} − saved & invested {money(putAway)}
        </p>
        <div className="mt-4 flex gap-6 text-sm">
          <div>
            <p className="opacity-70">Savings rate</p>
            <p className="text-lg font-semibold">{saveRate === null ? "–" : `${Math.round(saveRate * 100)}%`}</p>
          </div>
          <div>
            <p className="opacity-70">Spend / income</p>
            <p className="text-lg font-semibold">{t.income > 0 ? `${Math.round((t.expense / t.income) * 100)}%` : "–"}</p>
          </div>
        </div>
      </section>

      {duePlan.length > 0 && (
        <section className="card p-0" style={{ borderColor: KIND_META.investment.color }}>
          <div className="flex items-center justify-between px-4 pt-4 pb-1">
            <h2 className="label">Plan steps due</h2>
            <Link href="/plan" className="text-sm text-ink-soft underline underline-offset-4">
              Open plan
            </Link>
          </div>
          <ul className="divide-y divide-line">
            {duePlan.map((p) => (
              <PlanRow key={p.id} item={p} />
            ))}
          </ul>
        </section>
      )}

      <section className="grid grid-cols-2 gap-3">
        {KINDS.map((k) => {
          const m = KIND_META[k];
          const delta = t[k] - prev[k];
          return (
            <Link key={k} href={`/history?kind=${k}`} className="card block">
              <p className="flex items-center gap-1.5 text-sm text-ink-soft">
                <span className="h-2 w-2 rounded-full" style={{ background: m.color }} />
                {m.label}
              </p>
              <p className="mt-1 text-xl font-semibold tabular-nums">{money(t[k])}</p>
              <p className="text-xs text-ink-soft">
                {delta === 0 ? "same as" : `${delta > 0 ? "▲" : "▼"} ${money(Math.abs(delta))} vs`} {monthLabel(shiftMonth(month, -1), true)}
              </p>
            </Link>
          );
        })}
      </section>

      <section className="card space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="label">Goals</h2>
          <Link href="/goals" className="text-sm text-ink-soft underline underline-offset-4">
            {goals.length ? "Manage" : "Add a goal"}
          </Link>
        </div>
        {progress.length === 0 && !loading && (
          <p className="text-sm text-ink-soft">
            Set monthly targets (e.g. spend under R5 000, invest R1 000) or a running goal like a R20 000 emergency fund.
          </p>
        )}
        {progress.map((p) => (
          <GoalBar key={p.goal.id} p={p} />
        ))}
      </section>

      <section className="card">
        <h2 className="label mb-3">Where the money went</h2>
        {spendCats.length === 0 ? (
          <p className="text-sm text-ink-soft">No spending logged for {monthLabel(month)}.</p>
        ) : (
          <ul className="space-y-2.5">
            {spendCats.map((c) => (
              <li key={c.category}>
                <div className="flex justify-between text-sm">
                  <span>{c.category}</span>
                  <span className="tabular-nums">
                    {money(c.amount)} <span className="text-ink-soft">· {Math.round((c.amount / t.expense) * 100)}%</span>
                  </span>
                </div>
                <div className="mt-1 h-1.5 rounded-full" style={{ background: KIND_META.expense.soft }}>
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${(c.amount / spendCats[0].amount) * 100}%`, background: KIND_META.expense.color }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <h2 className="label mb-1">Last 6 months</h2>
        <p className="mb-3 text-xs text-ink-soft">Left bar: earned. Right bar: spent, saved and invested.</p>
        <div className="flex h-36 items-end justify-between gap-2">
          {trend.map((x) => (
            <button key={x.m} onClick={() => setMonth(x.m)} className="flex flex-1 flex-col items-center gap-1">
              <div className="flex h-28 w-full items-end justify-center gap-1">
                <div
                  className="w-1/3 rounded-t"
                  style={{ height: `${(x.income / trendMax) * 100}%`, background: KIND_META.income.color }}
                  title={`Earned ${money(x.income)}`}
                />
                <div className="flex w-1/3 flex-col-reverse overflow-hidden rounded-t" style={{ height: `${((x.expense + x.saving + x.investment) / trendMax) * 100}%` }}>
                  {(["expense", "saving", "investment"] as const).map((k) => {
                    const total = x.expense + x.saving + x.investment;
                    return (
                      <div
                        key={k}
                        style={{ height: total ? `${(x[k] / total) * 100}%` : 0, background: KIND_META[k].color }}
                        title={`${KIND_META[k].verb} ${money(x[k])}`}
                      />
                    );
                  })}
                </div>
              </div>
              <span className={`text-[11px] ${x.m === month ? "font-semibold" : "text-ink-soft"}`}>{monthLabel(x.m, true)}</span>
            </button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-3 text-xs text-ink-soft">
          {KINDS.map((k) => (
            <span key={k} className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-sm" style={{ background: KIND_META[k].color }} />
              {KIND_META[k].label}
            </span>
          ))}
        </div>
      </section>

      <AccountsCard />
    </div>
  );
}
