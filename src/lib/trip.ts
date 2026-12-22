import { addDays, daysBetween, toDate } from "./strata";
import type { Transaction } from "./finance";

export type Trip = { name: string; from: string; to: string; budget: number };
export const DEFAULT_TRIP: Trip = { name: "Japan", from: "2026-12-25", to: "2027-01-09", budget: 8000 };

/** Regular costs that carry on while away and shouldn't eat the trip budget. */
const HOME_COSTS = ["Subscriptions", "Bank fees", "Charity", "Zakat", "Sadaqah"];

/** Anything logged under the trip's name, plus everyday spending dated inside the trip. */
export function tripStatus(trip: Trip, txs: Transaction[], today: Date) {
  const spent = txs
    .filter((t) => t.kind === "expense")
    .filter((t) => t.category === trip.name || (t.occurred_on >= trip.from && t.occurred_on <= trip.to && !HOME_COSTS.includes(t.category)))
    .reduce((n, t) => n + t.amount, 0);
  const from = toDate(trip.from);
  const end = addDays(toDate(trip.to), 1);
  const length = Math.max(1, daysBetween(from, end));
  /** days still to get through, counting today */
  const daysLeft = Math.max(0, Math.min(length, daysBetween(today, end)));
  const left = trip.budget - spent;
  return { spent, left, length, daysLeft, from, end, daily: daysLeft ? Math.max(0, left) / daysLeft : 0 };
}
