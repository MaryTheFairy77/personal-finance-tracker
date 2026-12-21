"use client";

import { useState } from "react";
import { useFinance } from "./FinanceProvider";
import { KIND_META, type PlanItem, money, todayISO } from "@/lib/finance";

export const fmtDate = (iso: string) =>
  new Date(iso + "T00:00").toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "numeric" });

export function PlanRow({ item }: { item: PlanItem }) {
  const { completePlanItem, undoPlanItem, deletePlanItem } = useFinance();
  const [confirming, setConfirming] = useState(false);
  const [amount, setAmount] = useState(String(item.amount));
  const [busy, setBusy] = useState(false);
  const meta = KIND_META[item.kind];
  const overdue = !item.done_on && item.due_on < todayISO();

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }

  return (
    <li className="px-4 py-3">
      <div className="flex items-center gap-3">
        <button
          aria-label={item.done_on ? "Mark not done" : "Mark done"}
          disabled={busy}
          onClick={() =>
            item.done_on
              ? run(() => undoPlanItem(item))
              : item.amount === 0
                ? run(() => completePlanItem(item, 0))
                : setConfirming(!confirming)
          }
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-sm text-white"
          style={{ borderColor: meta.color, background: item.done_on ? meta.color : "transparent" }}
        >
          {item.done_on ? "✓" : ""}
        </button>
        <div className="min-w-0 flex-1">
          <p className={`truncate font-medium ${item.done_on ? "text-ink-soft line-through" : ""}`}>{item.title}</p>
          <p className={`text-xs ${overdue ? "font-medium text-[#d23b2a]" : "text-ink-soft"}`}>
            {item.done_on ? `Done ${fmtDate(item.done_on)}` : `${overdue ? "Was due" : "Due"} ${fmtDate(item.due_on)}`} · {item.category}
          </p>
        </div>
        {item.amount > 0 && (
          <span className="shrink-0 font-semibold tabular-nums" style={{ color: meta.color }}>
            {money(item.amount)}
          </span>
        )}
      </div>
      {confirming && (
        <div className="mt-3 flex items-center gap-2">
          <span className="text-sm text-ink-soft">Actual R</span>
          <input
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))}
            className="field w-28 py-2"
          />
          <button
            disabled={busy || !(Number(amount) > 0)}
            onClick={() => run(() => completePlanItem(item, Number(amount)))}
            className="btn-primary flex-1 py-2"
            style={{ background: meta.color, color: "white" }}
          >
            {busy ? "…" : "Log it"}
          </button>
          <button
            onClick={() => window.confirm("Delete this step?") && run(() => deletePlanItem(item.id))}
            className="px-2 text-sm text-[#d23b2a]"
          >
            Delete
          </button>
        </div>
      )}
    </li>
  );
}

