export type Kind = "income" | "expense" | "saving" | "investment";

export const KINDS: Kind[] = ["income", "expense", "saving", "investment"];

export const KIND_META: Record<
  Kind,
  { label: string; verb: string; color: string; soft: string; emoji: string }
> = {
  income: { label: "Earning", verb: "Earned", color: "#0f9d76", soft: "#e3f6ef", emoji: "💼" },
  expense: { label: "Spending", verb: "Spent", color: "#e0573b", soft: "#fdebe6", emoji: "🛒" },
  saving: { label: "Saving", verb: "Saved", color: "#2f6fdb", soft: "#e6eefc", emoji: "🏦" },
  investment: { label: "Investing", verb: "Invested", color: "#7a4fd6", soft: "#efe8fb", emoji: "📈" },
};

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
    "Entertainment",
    "Other",
  ],
  saving: ["Emergency fund", "Travel", "General", "Other"],
  investment: ["TFSA", "ETFs", "Shares", "Retirement annuity", "Crypto", "Other"],
};

export type Transaction = {
  id: string;
  kind: Kind;
  amount: number;
  category: string;
  note: string | null;
  occurred_on: string; // YYYY-MM-DD
  created_at: string;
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
