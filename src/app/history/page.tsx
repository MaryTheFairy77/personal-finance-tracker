"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useFinance } from "@/components/FinanceProvider";
import { KindPill } from "@/components/ui";
import { STRATA, stratum } from "@/lib/strata";
import { KIND_META, KINDS, type Kind, type Transaction, money } from "@/lib/finance";

export default function HistoryPage() {
  return (
    <Suspense>
      <History />
    </Suspense>
  );
}

function toCsv(rows: Transaction[]): string {
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  return [
    "date,type,category,amount,note",
    ...rows.map((t) => [t.occurred_on, t.kind, esc(t.category), t.amount.toFixed(2), esc(t.note ?? "")].join(",")),
  ].join("\n");
}

function History() {
  const params = useSearchParams();
  const initial = params.get("kind");
  const { transactions, loading } = useFinance();
  const [kind, setKind] = useState<Kind | "all">(KINDS.includes(initial as Kind) ? (initial as Kind) : "all");
  const [query, setQuery] = useState("");

  const q = query.trim().toLowerCase();
  const rows = transactions.filter(
    (t) =>
      (kind === "all" || t.kind === kind) &&
      (!q || t.category.toLowerCase().includes(q) || (t.note ?? "").toLowerCase().includes(q)),
  );

  const groups = new Map<string, Transaction[]>();
  for (const t of rows) groups.set(t.occurred_on, [...(groups.get(t.occurred_on) ?? []), t]);

  function exportCsv() {
    const blob = new Blob([toCsv(rows)], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `money-map-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <div className="space-y-4 pt-2">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Activity</h1>
        <div className="flex gap-3 text-sm text-ink-soft">
          <Link href="/import" className="underline underline-offset-4">
            Import
          </Link>
          <button onClick={exportCsv} disabled={!rows.length} className="underline underline-offset-4">
            Export
          </button>
        </div>
      </div>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {(["all", ...KINDS] as const).map((k) => (
          <button
            key={k}
            onClick={() => setKind(k)}
            className="chip"
            style={
              k === kind
                ? { background: k === "all" ? "var(--color-ink)" : KIND_META[k].color, color: k === "all" ? "var(--color-card)" : "white", borderColor: "transparent" }
                : undefined
            }
          >
            {k === "all" ? "All" : KIND_META[k].label}
          </button>
        ))}
      </div>
      <input placeholder="Search category or note" value={query} onChange={(e) => setQuery(e.target.value)} className="field" />

      {!loading && rows.length === 0 && (
        <div className="card text-center text-sm text-ink-soft">
          Nothing here yet.{" "}
          <Link href="/add" className="underline underline-offset-4">
            Add your first entry
          </Link>
        </div>
      )}

      {[...groups.entries()].map(([date, items]) => (
        <section key={date}>
          <h2 className="label mb-1.5">
            {new Date(date + "T00:00").toLocaleDateString("en-ZA", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}
          </h2>
          <ul className="card divide-y divide-line p-0">
            {items.map((t) => (
              <li key={t.id}>
                <Link href={`/add?id=${t.id}`} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{t.category}</p>
                    <div className="mt-0.5 flex items-center gap-2">
                      <KindPill kind={t.kind} />
                      {t.exclude_from_stats && (
                        <span className="shrink-0 rounded-full border border-line px-1.5 text-[10px] text-ink-soft">not in stats</span>
                      )}
                      {t.note && <span className="truncate text-xs text-ink-soft">{t.note}</span>}
                    </div>
                  </div>
                  <span className="shrink-0 font-semibold tabular-nums" style={{ color: STRATA[stratum(t)].color }}>
                    {t.kind === "expense" ? "−" : t.kind === "income" ? "+" : ""}
                    {money(t.amount, true)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
