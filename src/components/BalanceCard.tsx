"use client";

import { useState } from "react";
import { money } from "@/lib/finance";
import { useFinance } from "./FinanceProvider";

/** The one number the app can't work out: what is in your account right now. */
export function BalanceCard() {
  const { anchor, saveBalance } = useFinance();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(value.replace(/\s/g, "").replace(",", "."));
    if (!value.trim() || !Number.isFinite(n)) return;
    try {
      await saveBalance(n);
      setEditing(false);
      setErr(null);
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  return (
    <section className="card">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-ink-soft">
          {anchor ? `Balance last set ${anchor.date}: ${money(anchor.amount, true)}` : "Add your account balance to see what you have available."}
        </p>
        <button onClick={() => setEditing(!editing)} className="shrink-0 text-sm underline underline-offset-4">
          {editing ? "Close" : anchor ? "Update" : "Set"}
        </button>
      </div>
      {editing && (
        <form onSubmit={submit} className="mt-3 flex gap-2">
          <input inputMode="decimal" aria-label="Current account balance in rand" placeholder="Balance in your bank app now"
            value={value} onChange={(e) => setValue(e.target.value.replace(/[^0-9.,\s-]/g, ""))} className="field py-2" />
          <button className="btn-primary py-2">Save</button>
        </form>
      )}
      {err && <p className="mt-2 text-sm text-danger">{err}</p>}
    </section>
  );
}
