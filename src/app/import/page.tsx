"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useFinance } from "@/components/FinanceProvider";
import { DEFAULT_CATEGORIES, KIND_META, KINDS, type Kind, money } from "@/lib/finance";
import { type ImportRow, categorise, fingerprint, parseStatementCsv } from "@/lib/importer";

export default function ImportPage() {
  const router = useRouter();
  const { transactions, importTransactions } = useFinance();
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState<Kind | "skip" | "all">("all");

  const existing = useMemo(
    () => new Set(transactions.map((t) => fingerprint(t.occurred_on, t.amount, t.note ?? ""))),
    [transactions],
  );

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    const all: ImportRow[] = [];
    for (const f of Array.from(files)) {
      const text = await f.text();
      const parsed = parseStatementCsv(text);
      if (parsed.error) {
        setError(`${f.name}: ${parsed.error}`);
        continue;
      }
      for (const r of parsed.rows) {
        const key = fingerprint(r.date, r.amount, r.description);
        const { kind, category } = categorise(r.description, r.amount);
        all.push({ ...r, key, kind: existing.has(key) ? "skip" : kind, category: existing.has(key) ? "Already imported" : category });
      }
    }
    // de-dupe within the upload itself (overlapping statements)
    const seen = new Set<string>();
    const unique = all.filter((r) => (seen.has(r.key) ? false : (seen.add(r.key), true)));
    unique.sort((a, b) => b.date.localeCompare(a.date));
    setRows(unique);
    setFileName(Array.from(files).map((f) => f.name).join(", "));
  }

  const update = (key: string, patch: Partial<ImportRow>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const toImport = rows.filter((r) => r.kind !== "skip");
  const totals = KINDS.map((k) => ({ k, sum: toImport.filter((r) => r.kind === k).reduce((s, r) => s + Math.abs(r.amount), 0) }));
  const shown = filter === "all" ? rows : rows.filter((r) => r.kind === filter);

  async function save() {
    setBusy(true);
    try {
      await importTransactions(
        toImport.map((r) => ({
          kind: r.kind as Kind,
          amount: Math.round(Math.abs(r.amount) * 100) / 100,
          category: r.category.slice(0, 40) || "Other",
          note: r.description.slice(0, 200),
          occurred_on: r.date,
        })),
      );
      router.push("/history");
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4 pt-2">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Import statement</h1>
        <Link href="/history" className="text-sm text-ink-soft underline underline-offset-4">
          Cancel
        </Link>
      </div>

      <label className="card block cursor-pointer text-center">
        <input type="file" accept=".csv,text/csv" multiple className="hidden" onChange={(e) => onFiles(e.target.files)} />
        <p className="font-semibold">{fileName || "Choose CSV statement(s)"}</p>
        <p className="mt-1 text-xs text-ink-soft">
          Absa: Accounts → your account → Download/Export → CSV. Works with most SA bank CSVs. You can pick several files.
        </p>
      </label>

      {error && <p className="text-sm text-danger">{error}</p>}

      {rows.length > 0 && (
        <>
          <section className="card">
            <p className="label mb-2">Will import {toImport.length} of {rows.length}</p>
            <div className="grid grid-cols-2 gap-2 text-sm">
              {totals.map(({ k, sum }) => (
                <span key={k} className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: KIND_META[k].color }} />
                  {KIND_META[k].label} <span className="ml-auto font-mono text-xs">{money(sum)}</span>
                </span>
              ))}
            </div>
            <button onClick={save} disabled={busy || !toImport.length} className="btn-primary mt-4 w-full">
              {busy ? "Importing…" : `Import ${toImport.length} transactions`}
            </button>
          </section>

          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
            {(["all", ...KINDS, "skip"] as const).map((k) => (
              <button
                key={k}
                onClick={() => setFilter(k)}
                className="chip"
                style={filter === k ? { background: "var(--color-ink)", color: "var(--color-card)", borderColor: "transparent" } : undefined}
              >
                {k === "all" ? `All ${rows.length}` : k === "skip" ? `Skipped ${rows.filter((r) => r.kind === "skip").length}` : `${KIND_META[k].label} ${rows.filter((r) => r.kind === k).length}`}
              </button>
            ))}
          </div>

          <ul className="card divide-y divide-line p-0">
            {shown.slice(0, 300).map((r) => (
              <li key={r.key} className={`px-3 py-2.5 ${r.kind === "skip" ? "opacity-50" : ""}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{r.description}</p>
                    <p className="font-mono text-[11px] text-ink-soft">{r.date}</p>
                  </div>
                  <span className="shrink-0 font-mono text-sm" style={{ color: r.kind === "skip" ? undefined : KIND_META[r.kind].color }}>
                    {money(r.amount, true)}
                  </span>
                </div>
                <div className="mt-1.5 flex gap-2">
                  <select
                    value={r.kind}
                    onChange={(e) => update(r.key, { kind: e.target.value as Kind | "skip" })}
                    className="rounded-lg border border-line bg-card px-2 py-1 text-xs"
                  >
                    {KINDS.map((k) => (
                      <option key={k} value={k}>
                        {KIND_META[k].label}
                      </option>
                    ))}
                    <option value="skip">Skip</option>
                  </select>
                  <input
                    list={`cats-${r.kind}`}
                    value={r.category}
                    onChange={(e) => update(r.key, { category: e.target.value })}
                    className="min-w-0 flex-1 rounded-lg border border-line bg-card px-2 py-1 text-xs"
                  />
                </div>
              </li>
            ))}
            {shown.length > 300 && <li className="px-3 py-2 text-xs text-ink-soft">Showing the first 300 of {shown.length}. All of them will be imported.</li>}
          </ul>
          {KINDS.map((k) => (
            <datalist key={k} id={`cats-${k}`}>
              {[...DEFAULT_CATEGORIES[k], "Bank fees", "Refund", "TargetSave"].map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          ))}
        </>
      )}
    </div>
  );
}
