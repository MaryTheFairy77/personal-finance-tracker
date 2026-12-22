import type { Allocation, Goal, Note, PlanItem, Transaction } from "./finance";

/** Fake data for local design work only (NEXT_PUBLIC_DEMO=1). Never used in production. */
export function demoData() {
  const tx: Transaction[] = [];
  let n = 0;
  const add = (kind: Transaction["kind"], amount: number, category: string, date: string) =>
    tx.push({ id: `d${n++}`, kind, amount, category, note: null, occurred_on: date, created_at: date });
  const now = new Date();
  for (let m = 11; m >= 0; m--) {
    const d = new Date(now.getFullYear(), now.getMonth() - m, 1);
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const r = (a: number, b: number) => Math.round(a + Math.random() * (b - a));
    add("income", 4200 + r(0, 1500), "Tutoring", `${ym}-01`);
    add("income", r(500, 2500), "Freelance", `${ym}-15`);
    for (let i = 0; i < 14; i++) {
      const cats = ["Groceries", "Transport", "Eating out", "Data & airtime", "Shopping", "Subscriptions", "Entertainment"];
      add("expense", r(40, 450), cats[i % cats.length], `${ym}-${String(r(1, 27)).padStart(2, "0")}`);
    }
    add("saving", r(300, 900), "TargetSave", `${ym}-02`);
    add("investment", r(400, 1200), m % 2 ? "STXWIS" : "27FOUR BAL", `${ym}-15`);
  }
  const goals: Goal[] = [
    { id: "g1", name: "Spend under R3 500", kind: "expense", period: "monthly", category: null, target: 3500, start_date: "2026-01-01", deadline: null, created_at: "" },
    { id: "g2", name: "Invest R1 000", kind: "investment", period: "monthly", category: null, target: 1000, start_date: "2026-01-01", deadline: null, created_at: "" },
    { id: "g3", name: "Emergency fund", kind: "saving", period: "total", category: null, target: 20000, start_date: "2026-01-01", deadline: "2027-12-31", created_at: "" },
  ];
  const notes: Note[] = [{ id: "n1", title: "Demo account", body: "Username: demo", created_at: "" }];
  const allocations: Allocation[] = [
    { id: "a1", ticker: "STXWIS", label: null, target_pct: 60, tfsa: true, created_at: "" },
    { id: "a2", ticker: "27FOUR BAL", label: null, target_pct: 30, tfsa: true, created_at: "" },
    { id: "a3", ticker: "STXSHA", label: null, target_pct: 10, tfsa: true, created_at: "" },
  ];
  const planItems: PlanItem[] = [
    { id: "p1", title: "Move lump sum into TargetSave", kind: "saving", category: "TargetSave", amount: 6774, due_on: "2026-12-01", done_on: null, transaction_id: null, created_at: "" },
  ];
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  for (let i = tx.length - 1; i >= 0; i--) if (tx[i].occurred_on > today) tx.splice(i, 1);
  tx.sort((a, b) => b.occurred_on.localeCompare(a.occurred_on));
  return { tx, goals, notes, allocations, planItems };
}
