import type { PlanItem, Transaction } from "./finance";
import { tripStatus, type Trip } from "./trip";

/** Spending-first colour groups. Earning is a neutral baseline. */
export type Stratum = "earn" | "ess" | "food" | "lux" | "subs" | "give" | "sav" | "inv";
export const STRATA: Record<Stratum, { label: string; color: string }> = {
  earn: { label: "Earning", color: "var(--color-income)" },
  ess: { label: "Essentials", color: "var(--color-ess)" },
  food: { label: "Food", color: "var(--color-expense)" },
  lux: { label: "Luxuries", color: "var(--color-lux)" },
  subs: { label: "Subscriptions", color: "var(--color-subs)" },
  give: { label: "Charity", color: "var(--color-give)" },
  sav: { label: "Saving", color: "var(--color-saving)" },
  inv: { label: "Investing", color: "var(--color-investment)" },
};
export const SPEND: Stratum[] = ["ess", "food", "lux", "subs", "give"];
export const OUT: Stratum[] = [...SPEND, "sav", "inv"];

const LUXURY = ["Japan", "Shopping", "Travel", "Entertainment", "Personal care", "Card purchase", "Other"];
export function stratum(t: Pick<Transaction, "kind" | "category">): Stratum {
  if (t.kind === "income") return "earn";
  if (t.kind === "saving") return "sav";
  if (t.kind === "investment") return "inv";
  if (t.category === "Eating out") return "food";
  if (t.category === "Subscriptions") return "subs";
  if (["Charity", "Zakat", "Sadaqah"].includes(t.category)) return "give";
  return LUXURY.includes(t.category) ? "lux" : "ess";
}

/** Readable merchant from an imported bank note. */
export function merchant(t: Transaction): string {
  const s = (t.note ?? "")
    .replace(/^Absa · /, "")
    .replace(/[0-9().-]{3,}/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return s || t.category;
}

export const toDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const daysBetween = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / 864e5);
export const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

export type Period = "week" | "month" | "year" | "life";
export type Range = { start: Date; end: Date; label: string };

/** end is exclusive. Weeks start on Monday. */
export function range(period: Period, at: Date, first: Date, today: Date): Range {
  if (period === "week") {
    const start = addDays(at, -((at.getDay() + 6) % 7));
    const last = addDays(start, 6);
    return { start, end: addDays(start, 7), label: `${start.getDate()} ${MONTHS[start.getMonth()]} – ${last.getDate()} ${MONTHS[last.getMonth()]}` };
  }
  if (period === "month")
    return { start: new Date(at.getFullYear(), at.getMonth(), 1), end: new Date(at.getFullYear(), at.getMonth() + 1, 1), label: `${MONTHS[at.getMonth()]} ${at.getFullYear()}` };
  if (period === "year") return { start: new Date(at.getFullYear(), 0, 1), end: new Date(at.getFullYear() + 1, 0, 1), label: String(at.getFullYear()) };
  return { start: first, end: addDays(today, 1), label: "Lifetime" };
}
export function shift(period: Period, at: Date, n: number): Date {
  if (period === "week") return addDays(at, 7 * n);
  if (period === "month") return new Date(at.getFullYear(), at.getMonth() + n, 1);
  return new Date(at.getFullYear() + n, 6, 1);
}

export const inRange = (txs: Transaction[], start: Date, end: Date) => {
  const a = iso(start);
  const b = iso(end);
  return txs.filter((t) => t.occurred_on >= a && t.occurred_on < b);
};
export const sum = (txs: Transaction[], s?: Stratum) => txs.reduce((n, t) => (!s || stratum(t) === s ? n + t.amount : n), 0);
export const spendOf = (txs: Transaction[]) => txs.reduce((n, t) => (t.kind === "expense" ? n + t.amount : n), 0);

/** A balance the user typed in, e.g. from their banking app. */
export type Anchor = { amount: number; date: string; at: string };
const isAfter = (t: Transaction, a: Anchor) => t.occurred_on > a.date || (t.occurred_on === a.date && t.created_at > a.at);
const signed = (t: Transaction) => (t.kind === "income" ? t.amount : -t.amount);

export type Model = ReturnType<typeof model>;

export function model(txs: Transaction[], plan: PlanItem[], anchor: Anchor | null, period: Period, at: Date, first: Date, today: Date, trip?: Trip) {
  const r = range(period, at, first, today);
  const list = inRange(txs, r.start, r.end);
  const current = r.start <= today && today < r.end;
  const earned = sum(list, "earn");
  const outs = OUT.map((s) => ({ s, ...STRATA[s], value: sum(list, s) })).filter((o) => o.value > 0);
  const out = outs.reduce((n, o) => n + o.value, 0);
  // Balances are only trustworthy for the period we are in: past ones miss own-account transfers.
  const known = !!anchor && current && (period === "week" || period === "month");
  let now = earned - out;
  let open = 0;
  if (known) {
    now = anchor.amount + txs.filter((t) => isAfter(t, anchor)).reduce((n, t) => n + signed(t), 0);
    open = now - earned + out;
  }
  const pred: { label: string; value: number; color: string }[] = [];
  if (known) {
    const planned = plan
      .filter((p) => !p.done_on && p.amount > 0 && p.due_on < (iso(r.end)))
      .reduce((n, p) => n + Number(p.amount), 0);
    const since = addDays(today, -90);
    const daily = spendOf(inRange(txs, since, today)) / Math.max(1, Math.min(90, daysBetween(since < first ? first : since, today)));
    // Days away come out of the trip budget, not the usual daily spend.
    const away = trip ? tripStatus(trip, txs, today) : null;
    const tomorrow = addDays(today, 1);
    const awayDays = away
      ? Math.max(0, daysBetween(away.from > tomorrow ? away.from : tomorrow, away.end < r.end ? away.end : r.end))
      : 0;
    const usual = daily * Math.max(0, daysBetween(today, r.end) - 1 - awayDays);
    if (away && awayDays > 0 && away.left > 0)
      pred.push({ label: trip!.name, value: (away.left * awayDays) / Math.max(1, Math.min(away.daysLeft, daysBetween(tomorrow, away.end))), color: STRATA.lux.color });
    if (planned > 0) pred.push({ label: "Planned", value: planned, color: STRATA.sav.color });
    if (usual >= 1) pred.push({ label: "Usual spend", value: usual, color: STRATA.food.color });
  }
  const end = now - pred.reduce((n, p) => n + p.value, 0);
  /** true when the opening figure also absorbs transfers the app never logged */
  const workedOut = known && anchor.date > (iso(r.start));
  return { ...r, list, current, earned, outs, out, known, open, now, pred, predicted: end, workedOut };
}
