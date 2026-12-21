"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AccountsCard } from "@/components/AccountsCard";
import { CalendarHeat, Donut, GoalRings, KindMultiples, MoneyFlow, Ribbon, Sparkline, WealthArea } from "@/components/charts";
import { useFinance } from "@/components/FinanceProvider";
import { PlanRow } from "@/components/PlanRow";
import { MonthSwitcher } from "@/components/ui";
import {
  KIND_META,
  KINDS,
  type Kind,
  byCategory,
  goalProgress,
  inMonth,
  money,
  monthKey,
  monthLabel,
  shade,
  shiftMonth,
  todayISO,
  totalsFor,
} from "@/lib/finance";

function Section({ n, title, action, children }: { n: string; title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="card">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="label">
          <span className="text-expense">{n}</span> {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export default function Dashboard() {
  const { transactions, goals, planItems, error, signOut, session } = useFinance();
  const [month, setMonth] = useState(monthKey(new Date()));
  const [donutKind, setDonutKind] = useState<Kind>("expense");
  const [heatKind, setHeatKind] = useState<Kind>("expense");

  const data = useMemo(() => {
    const monthTxs = inMonth(transactions, month);
    const t = totalsFor(monthTxs);
    const prev = totalsFor(inMonth(transactions, shiftMonth(month, -1)));
    const months12 = Array.from({ length: 12 }, (_, i) => shiftMonth(month, i - 11));
    const series = Object.fromEntries(KINDS.map((k) => [k, months12.map((m) => totalsFor(inMonth(transactions, m))[k])])) as Record<Kind, number[]>;
    // cumulative saved / invested up to the end of each month
    const cum = (k: Kind) =>
      months12.map((m) => transactions.filter((x) => x.kind === k && x.occurred_on.slice(0, 7) <= m).reduce((s, x) => s + x.amount, 0));
    const byDay = (k: Kind) => {
      const map = new Map<number, number>();
      for (const x of monthTxs) if (x.kind === k) map.set(Number(x.occurred_on.slice(8, 10)), (map.get(Number(x.occurred_on.slice(8, 10))) ?? 0) + x.amount);
      return map;
    };
    return { monthTxs, t, prev, months12, series, cumSaving: cum("saving"), cumInvest: cum("investment"), byDay };
  }, [transactions, month]);

  const { t, prev, monthTxs } = data;
  const leftOver = t.income - t.expense - t.saving - t.investment;
  const putAway = t.saving + t.investment;
  const saveRate = t.income > 0 ? putAway / t.income : null;
  const progress = goals.map((g) => goalProgress(g, transactions, month));
  const duePlan = planItems.filter((p) => !p.done_on && p.due_on <= todayISO());

  const donutCats = byCategory(monthTxs, donutKind);
  const donutItems = donutCats.map((c, i) => ({ label: c.category, value: c.amount, color: shade(donutKind, Math.min(i, 6), Math.min(donutCats.length, 7)) }));
  const expenseCats = byCategory(monthTxs, "expense");
  const topCats = expenseCats.slice(0, 5);
  const restCats = expenseCats.slice(5).reduce((s, c) => s + c.amount, 0);
  const flowCats = [
    ...topCats.map((c, i) => ({ label: c.category, value: c.amount, color: shade("expense", i, Math.min(6, expenseCats.length)) })),
    ...(restCats ? [{ label: "Other", value: restCats, color: shade("expense", 5, 6) }] : []),
  ];

  const name = session?.user.email?.split("@")[0]?.split(".")[0] ?? "";

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between pt-2 font-mono text-[11px] tracking-[0.2em] text-ink-soft uppercase">
        <span className="flex items-center gap-2">
          MM <span className="inline-block h-0.5 w-6 bg-expense" /> Money Map
        </span>
        <button onClick={signOut} className="underline underline-offset-4">
          Sign out
        </button>
      </header>

      <div>
        <p className="display text-4xl leading-none text-income">Hi{name ? `, ${name[0].toUpperCase()}${name.slice(1)}` : ""}.</p>
        <div className="mt-3 flex items-center justify-between">
          <MonthSwitcher month={month} onChange={setMonth} />
        </div>
      </div>

      {error && <p className="card text-sm text-danger">Couldn&apos;t load data: {error}</p>}

      {/* Hero */}
      <section className="card" style={{ background: "var(--color-ink)", color: "var(--color-card)", boxShadow: "4px 4px 0 var(--color-expense)" }}>
        <p className="font-mono text-[11px] tracking-[0.18em] uppercase opacity-70">Unallocated · {monthLabel(month, true)}</p>
        <p className="mt-1 text-5xl font-extrabold tabular-nums">{money(leftOver)}</p>
        <div className="mt-4 [&_*]:!text-inherit">
          <Ribbon
            parts={[
              { key: "expense", label: "Spent", value: t.expense, color: "var(--color-expense)" },
              { key: "saving", label: "Saved", value: t.saving, color: "var(--color-saving)" },
              { key: "investment", label: "Invested", value: t.investment, color: "var(--color-investment)" },
              { key: "left", label: "Left", value: Math.max(0, leftOver), color: "var(--color-income)" },
            ]}
          />
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2 text-sm">
          <div>
            <p className="font-mono text-[10px] tracking-widest uppercase opacity-60">Earned</p>
            <p className="font-bold">{money(t.income)}</p>
          </div>
          <div>
            <p className="font-mono text-[10px] tracking-widest uppercase opacity-60">Save rate</p>
            <p className="font-bold">{saveRate === null ? "–" : `${Math.round(saveRate * 100)}%`}</p>
          </div>
          <div>
            <p className="font-mono text-[10px] tracking-widest uppercase opacity-60">Spend rate</p>
            <p className="font-bold">{t.income > 0 ? `${Math.round((t.expense / t.income) * 100)}%` : "–"}</p>
          </div>
        </div>
      </section>

      {duePlan.length > 0 && (
        <section className="card p-0" style={{ boxShadow: "4px 4px 0 var(--color-investment)" }}>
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

      {/* Four kind tiles with sparklines */}
      <section className="grid grid-cols-2 gap-3">
        {KINDS.map((k) => {
          const m = KIND_META[k];
          const delta = t[k] - prev[k];
          return (
            <Link key={k} href={`/history?kind=${k}`} className="card block p-3" style={{ boxShadow: `4px 4px 0 ${m.color}` }}>
              <p className="label flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: m.color }} />
                {m.label}
              </p>
              <p className="mt-1 text-xl font-bold tabular-nums">{money(t[k])}</p>
              <Sparkline values={data.series[k].slice(-6)} color={m.color} />
              <p className="mt-1 font-mono text-[10px] text-ink-soft">
                {delta === 0 ? "= " : delta > 0 ? "▲ " : "▼ "}
                {money(Math.abs(delta))} vs {monthLabel(shiftMonth(month, -1), true)}
              </p>
            </Link>
          );
        })}
      </section>

      <Section n="01" title="Money flow">
        <MoneyFlow
          income={t.income}
          outs={[
            { key: "expense", label: "Spent", value: t.expense, color: "var(--color-expense)" },
            { key: "saving", label: "Saved", value: t.saving, color: "var(--color-saving)" },
            { key: "investment", label: "Invested", value: t.investment, color: "var(--color-investment)" },
            { key: "left", label: "Left over", value: Math.max(0, leftOver), color: "var(--color-income)" },
          ]}
          expenseCats={flowCats}
        />
      </Section>

      <Section n="02" title="Breakdown" action={<KindTabs value={donutKind} onChange={setDonutKind} />}>
        {donutItems.length ? (
          <Donut items={donutItems} centerLabel={KIND_META[donutKind].verb} />
        ) : (
          <p className="text-sm text-ink-soft">No {KIND_META[donutKind].label.toLowerCase()} logged for {monthLabel(month)}.</p>
        )}
      </Section>

      <Section
        n="03"
        title="Goals"
        action={
          <Link href="/goals" className="text-sm text-ink-soft underline underline-offset-4">
            {goals.length ? "Manage" : "Add"}
          </Link>
        }
      >
        {progress.length ? (
          <GoalRings progress={progress} />
        ) : (
          <p className="text-sm text-ink-soft">Set a monthly target, like spending under R5 000, and it appears here as a ring.</p>
        )}
      </Section>

      <Section n="04" title="Daily rhythm" action={<KindTabs value={heatKind} onChange={setHeatKind} />}>
        <CalendarHeat month={month} byDay={data.byDay(heatKind)} kind={heatKind} />
      </Section>

      <Section n="05" title="Wealth built">
        <WealthArea months={data.months12} saving={data.cumSaving} investment={data.cumInvest} />
      </Section>

      <Section n="06" title="12 months">
        <KindMultiples months={data.months12} series={data.series} />
      </Section>

      <AccountsCard />
    </div>
  );
}

function KindTabs({ value, onChange }: { value: Kind; onChange: (k: Kind) => void }) {
  return (
    <div className="flex gap-1">
      {KINDS.map((k) => (
        <button
          key={k}
          aria-label={KIND_META[k].label}
          title={KIND_META[k].label}
          onClick={() => onChange(k)}
          className="flex h-6 w-6 items-center justify-center rounded-full border-2"
          style={{ borderColor: KIND_META[k].color, background: value === k ? KIND_META[k].color : "transparent" }}
        />
      ))}
    </div>
  );
}
