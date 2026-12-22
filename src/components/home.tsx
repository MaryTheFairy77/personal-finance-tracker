"use client";

import { useState } from "react";
import { money, type Transaction } from "@/lib/finance";
import {
  MONTHS, SPEND, STRATA, addDays, daysBetween, inRange, iso, merchant, range, shift, spendOf, stratum, sum, toDate,
  type Model, type Period, type Stratum,
} from "@/lib/strata";

const R = (n: number) => money(Math.round(n));
const K = (n: number) => (Math.abs(n) >= 1000 ? `${(n / 1000).toFixed(1).replace(".0", "")}k` : String(Math.round(n)));
const day = (s: string) => `${toDate(s).getDate()} ${MONTHS[toDate(s).getMonth()]}`;
const WARN = "var(--color-expense)";

type Props = { m: Model; all: Transaction[]; period: Period; at: Date; first: Date; today: Date };

export function Ring({ m }: { m: Model }) {
  const base = Math.max(1, m.open + m.earned, m.out);
  const C = 2 * Math.PI * 70;
  const fracs = m.outs.map((o) => o.value / base);
  const unspent = Math.round((1 - m.out / base) * 100);
  return (
    <svg viewBox="0 0 184 184" className="mx-auto w-full max-w-72" role="img" aria-label="Where the money went">
      <circle cx="92" cy="92" r="70" fill="none" stroke="var(--color-line)" strokeWidth="22" />
      {m.outs.map((o, i) => (
        <circle key={o.s} cx="92" cy="92" r="70" fill="none" stroke={o.color} strokeWidth="22"
          strokeDasharray={`${Math.max(0, fracs[i] * C - 1.5)} ${C}`}
          strokeDashoffset={-fracs.slice(0, i).reduce((a, b) => a + b, 0) * C}
          transform="rotate(-90 92 92)" />
      ))}
      <text x="92" y="90" textAnchor="middle" fontSize="23" fontWeight="700" fill="var(--color-ink)">{R(m.known ? m.now : m.out)}</text>
      <text x="92" y="108" textAnchor="middle" fontSize="11" fill="var(--color-ink-soft)">{m.known ? "available" : "went out"}</text>
      <text x="92" y="123" textAnchor="middle" fontSize="11" fill="var(--color-ink-soft)">
        {m.known ? (m.now < 0 ? "overdrawn" : unspent > 0 ? `${unspent}% unspent` : "") : `${R(m.earned)} came in`}
      </text>
    </svg>
  );
}

export function Bridge({ m }: { m: Model }) {
  type Row = { label: string; a: number; b: number; color: string; value: number; dashed?: boolean };
  const rows: Row[] = [];
  let run = m.known ? m.open : 0;
  const step = (label: string, delta: number, color: string, dashed?: boolean) => {
    rows.push({ label, a: run, b: run + delta, color, value: delta, dashed });
    run += delta;
  };
  const total = (label: string, dashed?: boolean) => rows.push({ label, a: 0, b: run, color: "var(--color-ink)", value: run, dashed });
  if (m.known) rows.push({ label: m.workedOut ? "Start + transfers" : "Opened", a: 0, b: run, color: "var(--color-ink-soft)", value: run });
  if (m.earned) step("Earned", m.earned, STRATA.earn.color);
  m.outs.forEach((o) => step(o.label, -o.value, o.color));
  total(m.known ? "Today" : "In minus out");
  m.pred.forEach((p) => step(p.label, -p.value, p.color, true));
  if (m.pred.length) total("Predicted", true);
  const lo = Math.min(0, ...rows.flatMap((r) => [r.a, r.b]));
  const hi = Math.max(1, ...rows.flatMap((r) => [r.a, r.b]));
  const x = (v: number) => ((v - lo) / (hi - lo)) * 100;
  return (
    <div className="space-y-1.5 text-xs">
      {rows.map((r, i) => (
        <div key={i} className="grid grid-cols-[7.5rem_minmax(0,1fr)_4.5rem] items-center gap-2">
          <span className="truncate text-ink-soft">{r.label}</span>
          <span className="relative h-3">
            <span className="absolute top-0 h-full rounded-sm" style={{
              left: `${Math.min(x(r.a), x(r.b))}%`, width: `${Math.max(0.6, Math.abs(x(r.b) - x(r.a)))}%`,
              background: r.dashed ? "transparent" : r.color, border: r.dashed ? `1.5px dashed ${r.color}` : undefined,
            }} />
          </span>
          <span className="text-right tabular-nums">{R(r.value)}</span>
        </div>
      ))}
    </div>
  );
}

export function Hero({ m }: { m: Model }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="card">
      <button className="block w-full" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Ring m={m} />
        <span className="mt-2 flex justify-between gap-2 text-sm">
          <span className="text-ink-soft">{m.known ? `${m.workedOut ? "Start + transfers" : "Opened"} ${R(m.open)}` : `In ${R(m.earned)}`}{m.known ? ` · out ${R(m.out)}` : ""}</span>
          {m.pred.length > 0 && <span className="shrink-0 font-semibold" style={{ color: WARN }}>≈ {R(m.predicted)} by end</span>}
        </span>
        <span className="mt-2 flex flex-wrap justify-center gap-x-3 gap-y-1 text-xs text-ink-soft">
          {m.outs.map((o) => (
            <span key={o.s}><i className="mr-1 inline-block h-2 w-2 rounded-sm" style={{ background: o.color }} />{o.label} {R(o.value)}</span>
          ))}
        </span>
        <span className="mt-3 block text-xs text-ink-soft underline underline-offset-4">{open ? "Close the explanation" : "Tap to see how you got here"}</span>
      </button>
      {open && <div className="mt-3 border-t border-line pt-3"><Bridge m={m} /></div>}
    </section>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card">
      <h2 className="label mb-3">{title}</h2>
      {children}
    </section>
  );
}
const Empty = ({ children }: { children: React.ReactNode }) => <p className="text-sm text-ink-soft">{children}</p>;
const Row = ({ left, sub, right }: { left: React.ReactNode; sub?: string; right: React.ReactNode }) => (
  <li className="flex justify-between gap-3 border-t border-line py-2 first:border-t-0">
    <span className="min-w-0"><span className="block truncate text-sm">{left}</span>{sub && <span className="text-xs text-ink-soft">{sub}</span>}</span>
    <span className="shrink-0 text-sm font-semibold tabular-nums">{right}</span>
  </li>
);

/** Stratum, then category, then each purchase. */
function Blocks({ m }: { m: Model }) {
  const [s, setS] = useState<Stratum | null>(null);
  const [cat, setCat] = useState<string | null>(null);
  const inS = s ? m.list.filter((t) => stratum(t) === s) : [];
  const groups = new Map<string, number>();
  inS.forEach((t) => groups.set(t.category, (groups.get(t.category) ?? 0) + t.amount));
  const items = inS.filter((t) => t.category === cat).sort((a, b) => b.amount - a.amount);
  if (!m.outs.length) return <Empty>Nothing went out in this period.</Empty>;
  if (!s || !inS.length)
    return (
      <div className="flex flex-wrap gap-1">
        {[...m.outs].sort((a, b) => b.value - a.value).map((o) => (
          <button key={o.s} onClick={() => { setS(o.s); setCat(null); }} className="flex min-h-16 flex-col justify-between rounded-lg p-2 text-left text-xs text-white [text-shadow:0_1px_2px_#0008]"
            style={{ background: o.color, flex: `${o.value} 1 ${Math.max(28, (o.value / m.out) * 90)}%` }}>
            <span>{o.label}</span><b>{R(o.value)}</b>
          </button>
        ))}
      </div>
    );
  return (
    <div>
      <p className="mb-2 text-xs">
        <button className="text-ink-soft underline" onClick={() => setS(null)}>All</button> ›{" "}
        {cat ? <><button className="text-ink-soft underline" onClick={() => setCat(null)}>{STRATA[s].label}</button> › <b>{cat}</b></> : <b>{STRATA[s].label}</b>}
      </p>
      <ul>
        {cat && items.length
          ? items.map((t) => <Row key={t.id} left={merchant(t)} sub={day(t.occurred_on)} right={R(t.amount)} />)
          : [...groups].sort((a, b) => b[1] - a[1]).map(([c, v]) => (
              <Row key={c} left={<button className="underline underline-offset-4" onClick={() => setCat(c)}>{c}</button>} right={R(v)} />
            ))}
      </ul>
    </div>
  );
}

function HeatMap({ m, period, today }: Props) {
  const by = new Map<string, number>();
  m.list.forEach((t) => t.kind === "expense" && by.set(t.occurred_on, (by.get(t.occurred_on) ?? 0) + t.amount));
  const wide = period === "year" || period === "life";
  const from = addDays(m.start, -((m.start.getDay() + 6) % 7));
  const cells = Array.from({ length: daysBetween(from, m.end) }, (_, i) => addDays(from, i));
  return (
    <div className={wide ? "grid grid-flow-col grid-rows-7 gap-px" : "grid grid-cols-7 gap-1"}>
      {!wide && "MTWTFSS".split("").map((c, i) => <span key={i} className="text-center text-[10px] text-ink-soft">{c}</span>)}
      {cells.map((d) => {
        const v = by.get(iso(d)) ?? 0;
        const hidden = d < m.start;
        const strength = v ? Math.round(Math.min(1, 0.25 + v / 600) * 100) : 0;
        return (
          <div key={iso(d)} title={`${d.getDate()} ${MONTHS[d.getMonth()]}: ${R(v)}`}
            className={`aspect-square rounded-sm ${wide ? "" : "flex flex-col items-center justify-center text-[10px] leading-tight"} ${hidden || d > today ? "opacity-30" : ""}`}
            style={{ background: hidden ? "transparent" : v ? `color-mix(in oklab, var(--color-expense) ${strength}%, var(--color-line))` : "var(--color-line)" }}>
            {!wide && !hidden && <><span>{d.getDate()}</span>{v > 0 && <b>{K(v)}</b>}</>}
          </div>
        );
      })}
    </div>
  );
}

function Pace({ m, all, period, at, first, today }: Props) {
  const n = daysBetween(m.start, m.end);
  const shown = Math.min(n, daysBetween(m.start, today) + 1);
  const cumulative = (start: Date, len: number) => {
    const daily = new Array(len).fill(0);
    inRange(all, start, addDays(start, len)).forEach((t) => {
      if (t.kind === "expense") daily[daysBetween(start, toDate(t.occurred_on))] += t.amount;
    });
    return daily.reduce<number[]>((acc, v) => [...acc, (acc.at(-1) ?? 0) + v], []);
  };
  const mine = cumulative(m.start, Math.max(1, shown));
  const long = period === "year" || period === "life";
  const prior = long ? [] : Array.from({ length: period === "week" ? 8 : 6 }, (_, k) => shift(period, at, -(k + 1)))
    .map((d) => range(period, d, first, today).start)
    .filter((s) => s >= first)
    .map((s) => cumulative(s, n));
  if (!long && !prior.length) return <Empty>Not enough earlier history for a usual pace yet.</Empty>;
  const daily = spendOf(all) / Math.max(1, daysBetween(first, today) + 1);
  const mean = Array.from({ length: n }, (_, i) => (long ? daily * (i + 1) : prior.reduce((a, p) => a + p[i], 0) / prior.length));
  const sd = mean.map((u, i) => (long ? 0 : Math.sqrt(prior.reduce((a, p) => a + (p[i] - u) ** 2, 0) / prior.length)));
  const top = Math.max(1, ...mine, ...mean.map((u, i) => u + sd[i]));
  const pt = (i: number, v: number) => `${(n > 1 ? i / (n - 1) : 0) * 300},${110 - (v / top) * 105}`;
  const spent = mine.at(-1) ?? 0;
  const diff = spent - mean[Math.max(0, shown - 1)];
  return (
    <>
      <p className="text-2xl font-semibold">{R(spent)}</p>
      <p className="mb-2 text-xs text-ink-soft">{R(Math.abs(diff))} {diff > 0 ? "above" : "below"} usual by this point · dashed = usual, band = ±1σ</p>
      <svg viewBox="0 0 300 112" className="w-full">
        <polygon fill="var(--color-ink-soft)" opacity="0.18"
          points={[...mean.map((u, i) => pt(i, u + sd[i])), ...mean.map((u, i) => pt(i, Math.max(0, u - sd[i]))).reverse()].join(" ")} />
        <polyline fill="none" stroke="var(--color-ink-soft)" strokeDasharray="4 3" points={mean.map((u, i) => pt(i, u)).join(" ")} />
        <polyline fill="none" stroke={WARN} strokeWidth="2.5" points={mine.map((v, i) => pt(i, v)).join(" ")} />
      </svg>
    </>
  );
}

function Columns({ data, income }: { data: { label: string; list: Transaction[] }[]; income?: boolean }) {
  const top = Math.max(1, ...data.map((d) => Math.max(spendOf(d.list), income ? sum(d.list, "earn") : 0)));
  return (
    <>
      <div className="flex h-36 items-end gap-1">
        {data.map((d, i) => (
          <div key={i} className="relative flex h-full flex-1 flex-col-reverse" title={`${d.label}: ${R(spendOf(d.list))}`}>
            {SPEND.map((s) => <div key={s} style={{ height: `${(sum(d.list, s) / top) * 100}%`, background: STRATA[s].color }} />)}
            {income && sum(d.list, "earn") > 0 && <div className="absolute inset-x-0 h-0.5 bg-ink" style={{ bottom: `${(sum(d.list, "earn") / top) * 100}%` }} />}
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-1 text-center text-[10px] text-ink-soft">
        {data.map((d, i) => <span key={i} className="flex-1 truncate">{d.label}</span>)}
      </div>
    </>
  );
}

function Trend({ all, period, at, first, today }: Props) {
  const count = period === "week" ? 8 : period === "month" ? 6 : 12;
  const unit: Period = period === "week" ? "week" : "month";
  const end = period === "year" ? new Date(at.getFullYear(), 11, 1) : period === "life" ? today : at;
  const data = Array.from({ length: count }, (_, i) => {
    const r = range(unit, shift(unit, end, i - count + 1), first, today);
    return { label: unit === "week" ? String(r.start.getDate()) : MONTHS[r.start.getMonth()].slice(0, count > 8 ? 1 : 3), list: inRange(all, r.start, r.end) };
  });
  return <><Columns data={data} income /><p className="mt-2 text-xs text-ink-soft">Stacked by colour. The line marks income.</p></>;
}

function Biggest({ m }: { m: Model }) {
  const list = m.list.filter((t) => t.kind === "expense").sort((a, b) => b.amount - a.amount).slice(0, 5);
  if (!list.length) return <Empty>No purchases in this period.</Empty>;
  const total = spendOf(m.list);
  return (
    <ul>
      {list.map((t) => (
        <Row key={t.id} left={<><i className="mr-2 inline-block h-2 w-2 rounded-sm" style={{ background: STRATA[stratum(t)].color }} />{merchant(t)}</>}
          sub={`${day(t.occurred_on)} · ${Math.round((t.amount / total) * 100)}% of spending`} right={R(t.amount)} />
      ))}
    </ul>
  );
}

const Weekdays = ({ m }: { m: Model }) => (
  <Columns data={["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((label, i) => ({ label, list: m.list.filter((t) => (toDate(t.occurred_on).getDay() + 6) % 7 === i) }))} />
);

function SmallVsBig({ m }: { m: Model }) {
  const buckets = ([["Under R50", 0, 50], ["R50–149", 50, 150], ["R150–499", 150, 500], ["R500+", 500, Infinity]] as const).map(([label, a, b]) => {
    const list = m.list.filter((t) => t.kind === "expense" && t.amount >= a && t.amount < b);
    return { label, n: list.length, v: spendOf(list) };
  });
  const top = Math.max(1, ...buckets.map((b) => b.v));
  return (
    <div className="space-y-2 text-xs">
      {buckets.map((b) => (
        <div key={b.label} className="grid grid-cols-[5.5rem_minmax(0,1fr)_4rem] items-center gap-2">
          <span>{b.label}<span className="block text-ink-soft">{b.n}×</span></span>
          <span className="h-4 rounded-sm" style={{ width: `${(b.v / top) * 100}%`, background: WARN }} />
          <span className="text-right tabular-nums">{R(b.v)}</span>
        </div>
      ))}
    </div>
  );
}

function UpDown({ m, all, period, at, first, today }: Props) {
  if (period === "life" || period === "year") return <Empty>Needs an earlier year to compare. Switch to Week or Month.</Empty>;
  const r = range(period, shift(period, at, -1), first, today);
  const before = inRange(all, r.start, r.end);
  const rows = SPEND.map((s) => ({ s, a: sum(before, s), b: sum(m.list, s) }));
  const top = Math.max(1, ...rows.flatMap((x) => [x.a, x.b]));
  return (
    <div className="space-y-3 text-xs">
      {rows.map(({ s, a, b }) => (
        <div key={s} className="grid grid-cols-[6rem_minmax(0,1fr)_4rem] items-center gap-3">
          <span>{STRATA[s].label}</span>
          <span className="relative mx-1.5 h-3">
            <span className="absolute top-1 h-1" style={{ left: `${(Math.min(a, b) / top) * 100}%`, width: `${(Math.abs(b - a) / top) * 100}%`, background: STRATA[s].color }} />
            <span className="absolute top-0 -ml-1.5 h-3 w-3 rounded-full border-2 bg-card" style={{ left: `${(a / top) * 100}%`, borderColor: STRATA[s].color }} />
            <span className="absolute top-0 -ml-1.5 h-3 w-3 rounded-full" style={{ left: `${(b / top) * 100}%`, background: STRATA[s].color }} />
          </span>
          <span className="text-right tabular-nums">{b > a ? "▲ " : b < a ? "▼ " : "= "}{K(Math.abs(b - a))}</span>
        </div>
      ))}
      <p className="text-ink-soft">Hollow dot is the period before, solid is this one.</p>
    </div>
  );
}

/** Subscriptions seen in the last 35 days, assumed to repeat monthly. */
function Debits({ all, today }: Props) {
  const seen = new Map<string, Transaction>();
  inRange(all, addDays(today, -35), addDays(today, 1))
    .filter((t) => stratum(t) === "subs")
    .sort((a, b) => a.occurred_on.localeCompare(b.occurred_on))
    .forEach((t) => seen.set(merchant(t), t));
  const next = [...seen].map(([name, t]) => {
    const d = toDate(t.occurred_on);
    return { name, amount: t.amount, due: new Date(d.getFullYear(), d.getMonth() + 1, d.getDate()) };
  }).sort((a, b) => a.due.getTime() - b.due.getTime());
  if (!next.length) return <Empty>No subscriptions seen in the last month.</Empty>;
  const total = next.reduce((n, x) => n + x.amount, 0);
  return (
    <>
      <p className="text-2xl font-semibold">{R(total)}</p>
      <ul>{next.map((x) => <Row key={x.name} left={x.name} sub={`expected ${x.due.getDate()} ${MONTHS[x.due.getMonth()]}`} right={R(x.amount)} />)}</ul>
      <p className="text-xs text-ink-soft">About {R(total * 12)} a year. Ignores the period switch.</p>
    </>
  );
}

export function Visuals(p: Props) {
  const key = `${p.period}-${iso(p.m.start)}`;
  return (
    <>
      <Panel title="Colour blocks · tap to open"><Blocks key={key} m={p.m} /></Panel>
      <Panel title="Heat map"><HeatMap {...p} /></Panel>
      <Panel title="Pace vs usual"><Pace {...p} /></Panel>
      <Panel title="Trend"><Trend {...p} /></Panel>
      <Panel title="Biggest buys"><Biggest m={p.m} /></Panel>
      <Panel title="Weekday rhythm"><Weekdays m={p.m} /></Panel>
      <Panel title="Small vs big"><SmallVsBig m={p.m} /></Panel>
      <Panel title="Up or down"><UpDown {...p} /></Panel>
      <Panel title="Coming debits"><Debits {...p} /></Panel>
    </>
  );
}
