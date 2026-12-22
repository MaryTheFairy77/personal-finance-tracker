export type Kind = "income" | "expense" | "saving" | "investment";

export const KINDS: Kind[] = ["income", "expense", "saving", "investment"];

export const KIND_META: Record<
  Kind,
  { label: string; verb: string; color: string; soft: string; emoji: string }
> = {
  income: { label: "Earning", verb: "Earned", color: "var(--color-income)", soft: "color-mix(in oklab, var(--color-income) 16%, transparent)", emoji: "💼" },
  expense: { label: "Spending", verb: "Spent", color: "var(--color-expense)", soft: "color-mix(in oklab, var(--color-expense) 16%, transparent)", emoji: "🛒" },
  saving: { label: "Saving", verb: "Saved", color: "var(--color-saving)", soft: "color-mix(in oklab, var(--color-saving) 16%, transparent)", emoji: "🏦" },
  investment: { label: "Investing", verb: "Invested", color: "var(--color-investment)", soft: "color-mix(in oklab, var(--color-investment) 16%, transparent)", emoji: "📈" },
};

/** n-th shade of a kind's colour, for categories inside one kind (darkest = biggest). */
export function shade(kind: Kind, i: number, n: number): string {
  const pct = n <= 1 ? 100 : Math.round(100 - (i / (n - 1)) * 62);
  return `color-mix(in oklab, ${KIND_META[kind].color} ${pct}%, var(--color-card))`;
}

export const DEFAULT_CATEGORIES: Record<Kind, string[]> = {
  income: ["Salary", "Tutoring", "Freelance", "Bursary", "Gifts", "Other"],
  expense: [
    "Groceries",
    "Transport",
    "Eating out",
    "Rent",
    "Data & airtime",
    "Subscriptions",
    "Shopping",
    "Health",
    "Education",
    "Charity",
    "Zakat",
    "Japan",
    "Entertainment",
    "Bank fees",
    "Other",
  ],
  saving: ["TargetSave", "Emergency fund", "Travel", "General", "Other"],
  investment: ["STXWIS", "27FOUR BAL", "STXSHA", "TFSA", "ETFs", "Shares", "Retirement annuity", "Crypto", "Other"],
};

export type Transaction = {
  id: string;
  kind: Kind;
  amount: number;
  category: string;
  note: string | null;
  occurred_on: string; // YYYY-MM-DD
  created_at: string;
  /** Kept in History but left out of charts, totals and goals (e.g. a one-off family transfer). */
  exclude_from_stats?: boolean;
};

export type Goal = {
  id: string;
  name: string;
  kind: Kind;
  period: "monthly" | "total";
  category: string | null;
  target: number;
  start_date: string;
  deadline: string | null;
  created_at: string;
};

export type Note = {
  id: string;
  title: string;
  body: string;
  created_at: string;
};

const zar = new Intl.NumberFormat("en-ZA", {
  style: "currency",
  currency: "ZAR",
  maximumFractionDigits: 0,
});
const zarCents = new Intl.NumberFormat("en-ZA", {
  style: "currency",
  currency: "ZAR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function money(n: number, cents = false): string {
  return (cents ? zarCents : zar).format(n);
}

/** "2026-12" style key for a date string or Date. */
export function monthKey(d: string | Date): string {
  if (typeof d === "string") return d.slice(0, 7);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function todayISO(): string {
  const d = new Date();
  return `${monthKey(d)}-${String(d.getDate()).padStart(2, "0")}`;
}

export function shiftMonth(key: string, delta: number): string {
  const [y, m] = key.split("-").map(Number);
  return monthKey(new Date(y, m - 1 + delta, 1));
}

export function monthLabel(key: string, short = false): string {
  const [y, m] = key.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("en-ZA", {
    month: short ? "short" : "long",
    year: short ? undefined : "numeric",
  });
}

export function daysInMonth(key: string): number {
  const [y, m] = key.split("-").map(Number);
  return new Date(y, m, 0).getDate();
}

export type Totals = Record<Kind, number>;

export function totalsFor(txs: Transaction[]): Totals {
  const t: Totals = { income: 0, expense: 0, saving: 0, investment: 0 };
  for (const x of txs) t[x.kind] += Number(x.amount);
  return t;
}

export function inMonth(txs: Transaction[], key: string): Transaction[] {
  return txs.filter((t) => t.occurred_on.startsWith(key));
}

export function byCategory(txs: Transaction[], kind: Kind): { category: string; amount: number }[] {
  const map = new Map<string, number>();
  for (const t of txs) if (t.kind === kind) map.set(t.category, (map.get(t.category) ?? 0) + Number(t.amount));
  return [...map.entries()].map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount);
}

export type GoalProgress = {
  goal: Goal;
  actual: number;
  /** 0..1+ share of the target reached (for caps: share of the budget used). */
  ratio: number;
  status: "on-track" | "behind" | "over" | "done";
  /** Short human hint, e.g. "R1 200 left this month". */
  hint: string;
  /** For monthly goals: where you'd be if you moved evenly through the month. */
  pace: number | null;
};

/**
 * Progress against a goal.
 * Monthly goals look at the chosen month. Expense goals are caps (stay under),
 * the rest are floors (reach at least). Total goals add everything from start_date on.
 */
export function goalProgress(goal: Goal, txs: Transaction[], month: string, today = todayISO()): GoalProgress {
  const matches = (t: Transaction) => t.kind === goal.kind && (!goal.category || t.category === goal.category);
  const target = Number(goal.target);

  if (goal.period === "monthly") {
    const actual = txs.filter((t) => matches(t) && t.occurred_on.startsWith(month)).reduce((s, t) => s + Number(t.amount), 0);
    const ratio = actual / target;
    const isCurrent = month === monthKey(today);
    const isPast = month < monthKey(today);
    const elapsed = isCurrent ? Number(today.slice(8, 10)) / daysInMonth(month) : isPast ? 1 : 0;
    const pace = elapsed;
    let status: GoalProgress["status"];
    let hint: string;
    if (goal.kind === "expense") {
      if (actual > target) {
        status = "over";
        hint = `${money(actual - target)} over budget`;
      } else {
        status = ratio > elapsed + 0.1 ? "behind" : "on-track";
        hint = `${money(target - actual)} left${isCurrent ? " this month" : ""}`;
      }
    } else if (actual >= target) {
      status = "done";
      hint = `Target hit, ${money(actual - target)} extra`;
    } else {
      status = isPast || ratio < elapsed - 0.15 ? "behind" : "on-track";
      hint = `${money(target - actual)} to go`;
    }
    return { goal, actual, ratio, status, hint, pace };
  }

  const actual = txs
    .filter((t) => matches(t) && t.occurred_on >= goal.start_date)
    .reduce((s, t) => s + Number(t.amount), 0);
  const ratio = actual / target;
  let status: GoalProgress["status"] = "on-track";
  let hint = `${money(Math.max(0, target - actual))} to go`;
  let pace: number | null = null;
  if (goal.kind === "expense") {
    status = actual > target ? "over" : "on-track";
    hint = actual > target ? `${money(actual - target)} over` : `${money(target - actual)} left`;
  } else if (actual >= target) {
    status = "done";
    hint = "Goal reached";
  } else if (goal.deadline) {
    const start = new Date(goal.start_date).getTime();
    const end = new Date(goal.deadline).getTime();
    const now = new Date(today).getTime();
    pace = end > start ? Math.min(1, Math.max(0, (now - start) / (end - start))) : 1;
    status = ratio + 0.05 < pace ? "behind" : "on-track";
    const monthsLeft = Math.max(1, Math.ceil((end - now) / (1000 * 60 * 60 * 24 * 30.44)));
    hint = `${money(target - actual)} to go, about ${money((target - actual) / monthsLeft)}/month`;
  }
  return { goal, actual, ratio, status, hint, pace };
}

export type PlanItem = {
  id: string;
  title: string;
  kind: Kind;
  category: string;
  amount: number;
  due_on: string;
  done_on: string | null;
  transaction_id: string | null;
  created_at: string;
};

export type Allocation = {
  id: string;
  ticker: string;
  label: string | null;
  target_pct: number;
  tfsa: boolean;
  created_at: string;
};

export type Settings = {
  tfsa_annual_limit: number;
  tfsa_lifetime_limit: number;
  tfsa_used_before_app: number;
};

export const DEFAULT_SETTINGS: Settings = {
  tfsa_annual_limit: 46000,
  tfsa_lifetime_limit: 500000,
  tfsa_used_before_app: 0,
};

/** SA tax year runs 1 March to end February. Returns [start, endExclusive] as ISO dates. */
export function taxYear(today = todayISO()): { start: string; end: string; label: string } {
  const y = Number(today.slice(0, 4));
  const startYear = Number(today.slice(5, 7)) >= 3 ? y : y - 1;
  return {
    start: `${startYear}-03-01`,
    end: `${startYear + 1}-03-01`,
    label: `${startYear}/${String((startYear + 1) % 100).padStart(2, "0")}`,
  };
}

/** Contributions that count toward the TFSA: categories of TFSA-flagged allocations, plus "TFSA". */
export function tfsaContributions(txs: Transaction[], allocations: Allocation[]): Transaction[] {
  const cats = new Set(["TFSA", ...allocations.filter((a) => a.tfsa).map((a) => a.ticker)]);
  return txs.filter((t) => (t.kind === "investment" || t.kind === "saving") && cats.has(t.category));
}

/** Invested amount per allocation ticker vs its target share. */
export function allocationActuals(txs: Transaction[], allocations: Allocation[]) {
  const invested = new Map<string, number>();
  for (const t of txs) if (t.kind === "investment") invested.set(t.category, (invested.get(t.category) ?? 0) + t.amount);
  const rows = allocations.map((a) => ({ a, amount: invested.get(a.ticker) ?? 0 }));
  const total = rows.reduce((s, r) => s + r.amount, 0);
  return { total, rows: rows.map((r) => ({ ...r, pct: total ? (r.amount / total) * 100 : 0 })) };
}

export function addMonths(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const last = new Date(y, m - 1 + n + 1, 0).getDate();
  const dt = new Date(y, m - 1 + n, Math.min(d, last));
  return `${monthKey(dt)}-${String(dt.getDate()).padStart(2, "0")}`;
}
