"use client";

import { KIND_META, monthLabel, shiftMonth, type GoalProgress, money } from "@/lib/finance";

export function MonthSwitcher({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  return (
    <div className="flex items-center gap-1">
      <button aria-label="Previous month" onClick={() => onChange(shiftMonth(month, -1))} className="h-9 w-9 rounded-full text-lg hover:bg-line">
        ‹
      </button>
      <span className="min-w-32 text-center text-sm font-semibold">{monthLabel(month)}</span>
      <button aria-label="Next month" onClick={() => onChange(shiftMonth(month, 1))} className="h-9 w-9 rounded-full text-lg hover:bg-line">
        ›
      </button>
    </div>
  );
}

const STATUS_TEXT: Record<GoalProgress["status"], string> = {
  "on-track": "On track",
  behind: "Behind pace",
  over: "Over",
  done: "Done",
};

export function GoalBar({ p, onClick }: { p: GoalProgress; onClick?: () => void }) {
  const meta = KIND_META[p.goal.kind];
  const pct = Math.min(100, p.ratio * 100);
  const bad = p.status === "over" || p.status === "behind";
  const fill = p.status === "over" ? "var(--color-danger)" : meta.color;
  return (
    <button onClick={onClick} className="block w-full text-left" disabled={!onClick}>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className="truncate font-medium">{p.goal.name}</span>
        <span className="shrink-0 text-sm tabular-nums">
          {money(p.actual)} <span className="text-ink-soft">/ {money(p.goal.target)}</span>
        </span>
      </div>
      <div className="relative h-2.5 overflow-hidden rounded-full" style={{ background: meta.soft }}>
        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: fill }} />
        {p.pace !== null && p.pace > 0 && p.pace < 1 && (
          <div className="absolute top-0 h-full w-0.5 bg-ink/60" style={{ left: `${p.pace * 100}%` }} title="Even pace" />
        )}
      </div>
      <div className="mt-1 flex justify-between text-xs">
        <span className={bad ? "font-medium text-danger" : "text-ink-soft"}>{STATUS_TEXT[p.status]}</span>
        <span className="text-ink-soft">{p.hint}</span>
      </div>
    </button>
  );
}

export function KindPill({ kind }: { kind: keyof typeof KIND_META }) {
  const m = KIND_META[kind];
  return (
    <span className="rounded-full px-2 py-0.5 text-xs font-medium" style={{ background: m.soft, color: m.color }}>
      {m.label}
    </span>
  );
}
