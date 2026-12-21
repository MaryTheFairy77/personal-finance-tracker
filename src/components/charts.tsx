"use client";

import { useState } from "react";
import { KIND_META, type GoalProgress, type Kind, money, monthLabel } from "@/lib/finance";

/* Small SVG chart kit in the four kind colours. Every chart has a tap/hover readout
   (phones have no hover), text stays in ink colours, and marks carry identity. */

const GAP = "var(--color-card)";

/** Cumulative offsets: positions[i] = start + sum(sizes[<i]) + i*gap. Pure, so it is safe in render. */
function offsets(sizes: number[], gap = 0, start = 0): number[] {
  const out: number[] = [];
  let acc = start;
  for (const s of sizes) {
    out.push(acc);
    acc += s + gap;
  }
  return out;
}


function Readout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-5 font-mono text-xs text-ink-soft">{children}</div>;
}

/* ---------- Ribbon: how this month's income was split ---------- */
export function Ribbon({ parts }: { parts: { key: string; label: string; value: number; color: string }[] }) {
  const total = parts.reduce((s, p) => s + Math.max(0, p.value), 0);
  const [active, setActive] = useState<string | null>(null);
  if (total <= 0) return <div className="h-4 rounded-full bg-line" />;
  const a = parts.find((p) => p.key === active);
  return (
    <div>
      <div className="flex h-5 w-full gap-[2px] overflow-hidden rounded-full">
        {parts
          .filter((p) => p.value > 0)
          .map((p) => (
            <button
              key={p.key}
              aria-label={`${p.label} ${money(p.value)}`}
              onMouseEnter={() => setActive(p.key)}
              onClick={() => setActive(active === p.key ? null : p.key)}
              className="h-full transition-opacity"
              style={{
                width: `${(p.value / total) * 100}%`,
                background: p.color,
                opacity: active && active !== p.key ? 0.35 : 1,
              }}
            />
          ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs">
        {parts.map((p) => (
          <span key={p.key} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: p.color }} />
            {p.label} <span className="font-mono opacity-70">{total ? Math.round((Math.max(0, p.value) / total) * 100) : 0}%</span>
          </span>
        ))}
      </div>
      {a && <Readout>{`${a.label}: ${money(a.value)}`}</Readout>}
    </div>
  );
}

/* ---------- Sparkline ---------- */
export function Sparkline({ values, color, height = 32 }: { values: number[]; color: string; height?: number }) {
  const w = 100;
  const max = Math.max(1, ...values);
  const step = values.length > 1 ? w / (values.length - 1) : w;
  const pts = values.map((v, i) => [i * step, height - 3 - (v / max) * (height - 6)] as const);
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join("");
  const last = pts[pts.length - 1];
  return (
    <svg viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" className="h-8 w-full overflow-visible" aria-hidden>
      <path d={`${d}L${w},${height}L0,${height}Z`} fill={color} opacity={0.12} />
      <path d={d} fill="none" stroke={color} strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      {last && <circle cx={last[0]} cy={last[1]} r={3} fill={color} stroke={GAP} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />}
    </svg>
  );
}

/* ---------- Donut ---------- */
export function Donut({
  items,
  centerLabel,
}: {
  items: { label: string; value: number; color: string }[];
  centerLabel: string;
}) {
  const [active, setActive] = useState<number | null>(null);
  const total = items.reduce((s, i) => s + i.value, 0);
  const r = 42;
  const c = 2 * Math.PI * r;
  const gap = items.length > 1 ? 1.2 : 0;
  const lens = items.map((it) => (total ? (it.value / total) * c : 0));
  const starts = offsets(lens);
  const shown = active !== null ? items[active] : null;
  return (
    <div className="flex items-center gap-4">
      <svg viewBox="0 0 100 100" className="h-40 w-40 shrink-0 -rotate-90" role="img" aria-label={`${centerLabel} donut chart`}>
        <circle cx={50} cy={50} r={r} fill="none" stroke="var(--color-line)" strokeWidth={12} />
        {total > 0 &&
          items.map((it, i) => {
            const len = lens[i];
            return (
              <circle
                key={it.label}
                cx={50}
                cy={50}
                r={r}
                fill="none"
                stroke={it.color}
                strokeWidth={active === i ? 16 : 12}
                strokeDasharray={`${Math.max(0, len - gap)} ${c}`}
                strokeDashoffset={-starts[i]}
                onMouseEnter={() => setActive(i)}
                onClick={() => setActive(active === i ? null : i)}
                className="cursor-pointer transition-[stroke-width]"
              />
            );
          })}
        <g className="rotate-90" style={{ transformOrigin: "50px 50px" }}>
          <text x={50} y={46} textAnchor="middle" className="fill-ink-soft font-mono" fontSize={6.5}>
            {shown ? shown.label.toUpperCase().slice(0, 16) : centerLabel.toUpperCase()}
          </text>
          <text x={50} y={58} textAnchor="middle" className="fill-ink font-semibold" fontSize={11}>
            {money(shown ? shown.value : total)}
          </text>
          {shown && total > 0 && (
            <text x={50} y={67} textAnchor="middle" className="fill-ink-soft font-mono" fontSize={6}>
              {Math.round((shown.value / total) * 100)}%
            </text>
          )}
        </g>
      </svg>
      <ul className="min-w-0 flex-1 space-y-1.5 text-sm">
        {items.slice(0, 7).map((it, i) => (
          <li key={it.label}>
            <button
              onClick={() => setActive(active === i ? null : i)}
              className={`flex w-full items-center gap-2 text-left ${active !== null && active !== i ? "opacity-50" : ""}`}
            >
              <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: it.color }} />
              <span className="truncate">{it.label}</span>
              <span className="ml-auto font-mono text-xs">{total ? Math.round((it.value / total) * 100) : 0}%</span>
            </button>
          </li>
        ))}
        {items.length > 7 && <li className="text-xs text-ink-soft">+{items.length - 7} more</li>}
      </ul>
    </div>
  );
}

/* ---------- Flow (Sankey-style): income -> where it went -> spending categories ---------- */
export function MoneyFlow({
  income,
  outs,
  expenseCats,
}: {
  income: number;
  outs: { key: string; label: string; value: number; color: string }[];
  expenseCats: { label: string; value: number; color: string }[];
}) {
  const [active, setActive] = useState<string | null>(null);
  const W = 340;
  const H = 230;
  const nodeW = 10;
  const pad = 6;
  const outTotal = outs.reduce((s, o) => s + o.value, 0);
  const leftTotal = Math.max(income, outTotal);
  if (leftTotal <= 0) return <p className="text-sm text-ink-soft">Log some money in and out to see it flow.</p>;
  const usable = H - pad * (outs.length - 1);
  const k = usable / leftTotal;

  // Left node (income) sits against the top.
  const incomeH = income * k;
  // Middle nodes.
  const midH = outs.map((o) => Math.max(o.value * k, o.value > 0 ? 2 : 0));
  const midY = offsets(midH, pad);
  const mids = outs.map((o, i) => ({ ...o, y: midY[i], h: midH[i] }));
  const expenseMid = mids.find((m) => m.key === "expense");
  const catTotal = expenseCats.reduce((s, c) => s + c.value, 0);
  const catH = expenseMid ? expenseCats.map((c) => Math.max((c.value / (catTotal || 1)) * expenseMid.h, 1.5)) : [];
  const catY = offsets(catH, 3, expenseMid ? Math.max(0, expenseMid.y - 20) : 0);
  const catSrc = expenseMid ? offsets(expenseCats.map((c) => (c.value / (catTotal || 1)) * expenseMid.h), 0, expenseMid.y) : [];
  const cats = expenseMid ? expenseCats.map((c, i) => ({ ...c, y: catY[i], h: catH[i], src: catSrc[i] })) : [];
  const incomeFrom = offsets(mids.map((m) => (m.value > 0 ? m.h : 0)));

  const x0 = 4;
  const x1 = 150;
  const x2 = 262;
  const band = (ax: number, ay: number, ah: number, bx: number, by: number, bh: number) => {
    const mx = (ax + bx) / 2;
    return `M${ax},${ay}C${mx},${ay} ${mx},${by} ${bx},${by}L${bx},${by + bh}C${mx},${by + bh} ${mx},${ay + ah} ${ax},${ay + ah}Z`;
  };

  const a = [...mids, ...cats.map((c) => ({ ...c, key: `cat:${c.label}` }))].find((m) => m.key === active);
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H + 4}`} className="w-full" role="img" aria-label="Money flow chart">
        {/* income -> middle bands */}
        {mids.map((m, i) => {
          if (m.value <= 0) return null;
          const fromY = Math.min(incomeFrom[i], Math.max(0, incomeH - m.h));
          const path = band(x0 + nodeW, fromY, m.h, x1, m.y, m.h);
          return (
            <path
              key={`b-${m.key}`}
              d={path}
              fill={m.color}
              opacity={active && active !== m.key ? 0.12 : 0.32}
              onMouseEnter={() => setActive(m.key)}
              onClick={() => setActive(active === m.key ? null : m.key)}
              className="cursor-pointer transition-opacity"
            />
          );
        })}
        {/* expense -> category bands */}
        {expenseMid &&
          (() => {
            return cats.map((c) => {
              const h = c.h;
              const p = band(x1 + nodeW, c.src, Math.min(h, expenseMid.h), x2, c.y, h);
              const key = `cat:${c.label}`;
              return (
                <path
                  key={key}
                  d={p}
                  fill={c.color}
                  opacity={active && active !== key ? 0.12 : 0.3}
                  onMouseEnter={() => setActive(key)}
                  onClick={() => setActive(active === key ? null : key)}
                  className="cursor-pointer transition-opacity"
                />
              );
            });
          })()}
        {/* nodes */}
        {income > 0 && <rect x={x0} y={0} width={nodeW} height={incomeH} rx={3} fill="var(--color-income)" />}
        {mids.map((m) =>
          m.value > 0 ? <rect key={`n-${m.key}`} x={x1} y={m.y} width={nodeW} height={m.h} rx={3} fill={m.color} /> : null,
        )}
        {cats.map((c) => (
          <rect key={`c-${c.label}`} x={x2} y={c.y} width={nodeW} height={c.h} rx={2} fill={c.color} />
        ))}
        {/* labels (ink, not series colour) */}
        {income > 0 && (
          <text x={x0 + nodeW + 4} y={10} className="fill-ink" fontSize={10} dominantBaseline="middle">
            <tspan fontWeight={700}>Earned</tspan>
            <tspan x={x0 + nodeW + 4} dy={12} className="fill-ink-soft font-mono" fontSize={8.5}>
              {money(income)}
            </tspan>
          </text>
        )}
        {mids.map((m) =>
          m.value > 0 && m.h >= 9 ? (
            <text key={`t-${m.key}`} x={x1 + nodeW + 4} y={m.y + m.h / 2} className="fill-ink" fontSize={9.5} dominantBaseline="middle">
              {m.label} <tspan className="fill-ink-soft font-mono" fontSize={8}>{money(m.value)}</tspan>
            </text>
          ) : null,
        )}
        {cats.map((c) =>
          c.h >= 7 ? (
            <text key={`ct-${c.label}`} x={x2 + nodeW + 4} y={c.y + c.h / 2} className="fill-ink" fontSize={8.5} dominantBaseline="middle">
              {c.label.length > 12 ? `${c.label.slice(0, 11)}…` : c.label}
            </text>
          ) : null,
        )}
      </svg>
      <Readout>{a ? `${a.label}: ${money(a.value)}${income > 0 ? ` · ${Math.round((a.value / income) * 100)}% of earnings` : ""}` : "Tap a stream for details"}</Readout>
    </div>
  );
}

/* ---------- Calendar heatmap (sequential, one hue) ---------- */
export function CalendarHeat({ month, byDay, kind }: { month: string; byDay: Map<number, number>; kind: Kind }) {
  const [active, setActive] = useState<number | null>(null);
  const [y, m] = month.split("-").map(Number);
  const days = new Date(y, m, 0).getDate();
  const firstDow = (new Date(y, m - 1, 1).getDay() + 6) % 7; // Monday first
  const max = Math.max(1, ...byDay.values());
  const color = KIND_META[kind].color;
  const cells = Array.from({ length: firstDow + days }, (_, i) => (i < firstDow ? null : i - firstDow + 1));
  return (
    <div>
      <div className="mb-1 grid grid-cols-7 gap-1 text-center font-mono text-[10px] text-ink-soft">
        {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((d, i) => {
          if (d === null) return <span key={i} />;
          const v = byDay.get(d) ?? 0;
          const pct = v ? Math.round(18 + (v / max) * 82) : 0;
          return (
            <button
              key={i}
              onMouseEnter={() => setActive(d)}
              onClick={() => setActive(active === d ? null : d)}
              aria-label={`${d} ${monthLabel(month)}: ${money(v)}`}
              className={`flex aspect-square items-center justify-center rounded-md text-[10px] ${active === d ? "ring-2 ring-ink" : ""}`}
              style={{
                background: v ? `color-mix(in oklab, ${color} ${pct}%, var(--color-card))` : "var(--color-line)",
                color: pct > 60 ? "white" : "var(--color-ink-soft)",
              }}
            >
              {d}
            </button>
          );
        })}
      </div>
      <div className="mt-2 flex items-center justify-between">
        <Readout>{active ? `${active} ${monthLabel(month, true)}: ${money(byDay.get(active) ?? 0)}` : `Darker = more ${KIND_META[kind].label.toLowerCase()}`}</Readout>
        <div className="flex items-center gap-1 font-mono text-[10px] text-ink-soft">
          less
          {[18, 45, 72, 100].map((p) => (
            <span key={p} className="h-3 w-3 rounded-sm" style={{ background: `color-mix(in oklab, ${color} ${p}%, var(--color-card))` }} />
          ))}
          more
        </div>
      </div>
    </div>
  );
}

/* ---------- Goal rings (concentric, one per goal) ---------- */
export function GoalRings({ progress }: { progress: GoalProgress[] }) {
  const [active, setActive] = useState<number | null>(null);
  const rings = progress.slice(0, 5);
  const size = 120;
  const stroke = 9;
  return (
    <div className="flex items-center gap-4">
      <svg viewBox={`0 0 ${size} ${size}`} className="h-36 w-36 shrink-0 -rotate-90" role="img" aria-label="Goal progress rings">
        {rings.map((p, i) => {
          const r = size / 2 - stroke / 2 - i * (stroke + 3);
          const c = 2 * Math.PI * r;
          const pct = Math.min(1, p.ratio);
          const color = p.status === "over" ? "var(--color-danger)" : KIND_META[p.goal.kind].color;
          return (
            <g key={p.goal.id} onClick={() => setActive(active === i ? null : i)} onMouseEnter={() => setActive(i)} className="cursor-pointer">
              <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={KIND_META[p.goal.kind].soft} strokeWidth={stroke} />
              <circle
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={color}
                strokeWidth={active === i ? stroke + 2 : stroke}
                strokeLinecap="round"
                strokeDasharray={`${pct * c} ${c}`}
              />
            </g>
          );
        })}
      </svg>
      <ul className="min-w-0 flex-1 space-y-2 text-sm">
        {rings.map((p, i) => (
          <li key={p.goal.id}>
            <button onClick={() => setActive(active === i ? null : i)} className={`w-full text-left ${active !== null && active !== i ? "opacity-50" : ""}`}>
              <span className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: KIND_META[p.goal.kind].color }} />
                <span className="truncate font-medium">{p.goal.name}</span>
                <span className="ml-auto font-mono text-xs">{Math.round(p.ratio * 100)}%</span>
              </span>
              {active === i && <span className="mt-0.5 block pl-4.5 text-xs text-ink-soft">{money(p.actual)} of {money(p.goal.target)} · {p.hint}</span>}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- Stacked area: cumulative saved + invested (wealth built) ---------- */
export function WealthArea({ months, saving, investment }: { months: string[]; saving: number[]; investment: number[] }) {
  const [active, setActive] = useState<number | null>(null);
  const W = 320;
  const H = 130;
  const top = Math.max(1, ...months.map((_, i) => saving[i] + investment[i]));
  const x = (i: number) => (months.length > 1 ? (i / (months.length - 1)) * W : W / 2);
  const yv = (v: number) => H - (v / top) * (H - 8);
  const line = (vals: number[]) => vals.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${yv(v).toFixed(1)}`).join("");
  const stackTop = months.map((_, i) => saving[i] + investment[i]);
  const savingArea = `${line(saving)}L${W},${H}L0,${H}Z`;
  const investArea = `${line(stackTop)}${[...saving].map((v, i) => saving.length - 1 - i).map((i) => `L${x(i).toFixed(1)},${yv(saving[i]).toFixed(1)}`).join("")}Z`;
  const i = active ?? months.length - 1;
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between">
        <span className="text-2xl font-semibold">{money(stackTop[i] ?? 0)}</span>
        <span className="font-mono text-xs text-ink-soft">by end {monthLabel(months[i] ?? months[0], true)}</span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H + 14}`}
        className="w-full touch-none"
        role="img"
        aria-label="Cumulative saved and invested"
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setActive(Math.max(0, Math.min(months.length - 1, Math.round(((e.clientX - r.left) / r.width) * (months.length - 1)))));
        }}
        onPointerLeave={() => setActive(null)}
      >
        {[0.5, 1].map((f) => (
          <line key={f} x1={0} x2={W} y1={yv(top * f)} y2={yv(top * f)} stroke="var(--color-line)" strokeDasharray="2 3" />
        ))}
        <path d={savingArea} fill="var(--color-saving)" opacity={0.85} />
        <path d={investArea} fill="var(--color-investment)" opacity={0.85} />
        <path d={line(saving)} fill="none" stroke={GAP} strokeWidth={2} />
        <path d={line(stackTop)} fill="none" stroke="var(--color-investment)" strokeWidth={2} />
        {active !== null && (
          <>
            <line x1={x(i)} x2={x(i)} y1={0} y2={H} stroke="var(--color-ink)" strokeWidth={1} />
            <circle cx={x(i)} cy={yv(stackTop[i])} r={4} fill="var(--color-investment)" stroke={GAP} strokeWidth={2} />
          </>
        )}
        {months.map((m, j) =>
          j % 2 === months.length % 2 || j === months.length - 1 ? (
            <text key={m} x={Math.min(W - 10, Math.max(10, x(j)))} y={H + 11} textAnchor="middle" className="fill-ink-soft font-mono" fontSize={8}>
              {monthLabel(m, true)}
            </text>
          ) : null,
        )}
      </svg>
      <div className="mt-1 flex justify-between text-xs">
        <span className="flex gap-3">
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-saving" />Saved {money(saving[i] ?? 0)}</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-investment" />Invested {money(investment[i] ?? 0)}</span>
        </span>
      </div>
    </div>
  );
}

/* ---------- Small multiples: one 12-month bar chart per kind (one axis each) ---------- */
export function KindMultiples({ months, series }: { months: string[]; series: Record<Kind, number[]> }) {
  const [active, setActive] = useState<number | null>(null);
  const kinds: Kind[] = ["income", "expense", "saving", "investment"];
  return (
    <div>
      <div className="grid grid-cols-2 gap-3">
        {kinds.map((k) => {
          const vals = series[k];
          const max = Math.max(1, ...vals);
          const i = active ?? vals.length - 1;
          return (
            <div key={k}>
              <div className="flex items-baseline justify-between">
                <span className="flex items-center gap-1.5 text-xs font-medium">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ background: KIND_META[k].color }} />
                  {KIND_META[k].label}
                </span>
                <span className="font-mono text-[11px]">{money(vals[i] ?? 0)}</span>
              </div>
              <div className="mt-1 flex h-16 items-end gap-[2px]">
                {vals.map((v, j) => (
                  <button
                    key={j}
                    aria-label={`${KIND_META[k].label} ${monthLabel(months[j])}: ${money(v)}`}
                    onMouseEnter={() => setActive(j)}
                    onClick={() => setActive(active === j ? null : j)}
                    className="flex h-full flex-1 items-end"
                  >
                    <span
                      className="block w-full rounded-t-[3px]"
                      style={{
                        height: `${Math.max(v ? 4 : 1.5, (v / max) * 100)}%`,
                        background: v ? KIND_META[k].color : "var(--color-line)",
                        opacity: active !== null && active !== j ? 0.35 : 1,
                      }}
                    />
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <Readout>{active !== null ? monthLabel(months[active]) : `${monthLabel(months[0], true)} to ${monthLabel(months[months.length - 1], true)} · tap a bar`}</Readout>
    </div>
  );
}
