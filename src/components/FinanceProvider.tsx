"use client";

import type { Session } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import type { Anchor } from "@/lib/strata";
import { DEFAULT_TRIP, type Trip } from "@/lib/trip";
import { DEFAULT_SETTINGS, todayISO, type Allocation, type Goal, type Note, type PlanItem, type Settings, type Transaction } from "@/lib/finance";

type NewTransaction = Omit<Transaction, "id" | "created_at">;
type NewGoal = Omit<Goal, "id" | "created_at">;
export type NewPlanItem = Pick<PlanItem, "title" | "kind" | "category" | "amount" | "due_on">;

type FinanceState = {
  session: Session | null;
  authReady: boolean;
  loading: boolean;
  error: string | null;
  transactions: Transaction[];
  /** transactions minus the ones flagged "leave out of stats" */
  statTransactions: Transaction[];
  goals: Goal[];
  notes: Note[];
  saveNote: (note: { title: string; body: string }, id?: string) => Promise<void>;
  deleteNote: (id: string) => Promise<void>;
  planItems: PlanItem[];
  allocations: Allocation[];
  settings: Settings;
  savePlanItems: (items: NewPlanItem[], id?: string) => Promise<void>;
  deletePlanItem: (id: string) => Promise<void>;
  completePlanItem: (item: PlanItem, amount: number, date?: string) => Promise<void>;
  undoPlanItem: (item: PlanItem) => Promise<void>;
  saveAllocation: (a: Omit<Allocation, "id" | "created_at">, id?: string) => Promise<void>;
  deleteAllocation: (id: string) => Promise<void>;
  saveSettings: (s: Settings) => Promise<void>;
  reload: () => Promise<void>;
  saveTransaction: (tx: NewTransaction, id?: string) => Promise<void>;
  importTransactions: (rows: NewTransaction[]) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;
  saveGoal: (goal: NewGoal, id?: string) => Promise<void>;
  deleteGoal: (id: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** last balance the user typed in; kept on their auth profile */
  anchor: Anchor | null;
  saveBalance: (amount: number) => Promise<void>;
  /** zakat owed for the lunar year starting on `from` */
  zakat: Zakat | null;
  saveZakat: (z: Zakat) => Promise<void>;
  trip: Trip;
  saveTrip: (t: Trip) => Promise<void>;
};
export type Zakat = { due: number; from: string };

const FinanceContext = createContext<FinanceState | null>(null);

export function useFinance(): FinanceState {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error("useFinance must be used inside FinanceProvider");
  return ctx;
}

const asNumber = <T extends { amount?: unknown; target?: unknown }>(row: T): T => ({
  ...row,
  ...(row.amount !== undefined ? { amount: Number(row.amount) } : {}),
  ...(row.target !== undefined ? { target: Number(row.target) } : {}),
});

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [planItems, setPlanItems] = useState<PlanItem[]>([]);
  const [allocations, setAllocations] = useState<Allocation[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [demoAnchor, setDemoAnchor] = useState<Anchor | null>(null);
  const [demoZakat, setDemoZakat] = useState<Zakat | null>(null);
  const [demoTrip, setDemoTrip] = useState<Trip | null>(null);

  const reload = useCallback(async () => {
    const supabase = getSupabase();
    setLoading(true);
    setError(null);
    const [txRes, goalRes, noteRes, planRes, allocRes, setRes] = await Promise.all([
      supabase
        .from("finance_transactions")
        .select("id, kind, amount, category, note, occurred_on, created_at, exclude_from_stats")
        .order("occurred_on", { ascending: false })
        .order("created_at", { ascending: false }),
      supabase.from("finance_goals").select("*").order("created_at", { ascending: true }),
      supabase.from("finance_notes").select("id, title, body, created_at").order("created_at", { ascending: true }),
      supabase.from("finance_plan_items").select("*").order("due_on", { ascending: true }),
      supabase.from("finance_allocations").select("*").order("created_at", { ascending: true }),
      supabase.from("finance_settings").select("tfsa_annual_limit, tfsa_lifetime_limit, tfsa_used_before_app").maybeSingle(),
    ]);
    const firstError = txRes.error ?? goalRes.error ?? noteRes.error ?? planRes.error ?? allocRes.error ?? setRes.error;
    setPlanItems((planRes.data ?? []).map(asNumber) as PlanItem[]);
    setAllocations((allocRes.data ?? []).map((a) => ({ ...a, target_pct: Number(a.target_pct) })) as Allocation[]);
    setSettings(
      setRes.data
        ? {
            tfsa_annual_limit: Number(setRes.data.tfsa_annual_limit),
            tfsa_lifetime_limit: Number(setRes.data.tfsa_lifetime_limit),
            tfsa_used_before_app: Number(setRes.data.tfsa_used_before_app),
          }
        : DEFAULT_SETTINGS,
    );
    if (firstError) setError(firstError.message);
    setNotes((noteRes.data ?? []) as Note[]);
    setTransactions((txRes.data ?? []).map(asNumber) as Transaction[]);
    setGoals((goalRes.data ?? []).map(asNumber) as Goal[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (process.env.NEXT_PUBLIC_DEMO === "1") {
      import("@/lib/demo").then(({ demoData }) => {
        const d = demoData();
        setSession({ user: { id: "demo", email: "mary.demo@example.com" } } as unknown as Session);
        setTransactions(d.tx);
        setGoals(d.goals);
        setNotes(d.notes);
        setAllocations(d.allocations);
        setPlanItems(d.planItems);
        setAuthReady(true);
      });
      return;
    }
    const supabase = getSupabase();
    let currentUser: string | undefined;
    // INITIAL_SESSION fires straight away, so this also covers the first load.
    const { data } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      setAuthReady(true);
      const next = s?.user.id;
      if (next === currentUser) return;
      currentUser = next;
      if (next) {
        // Defer: Supabase recommends not awaiting its own calls inside this callback.
        setTimeout(() => void reload(), 0);
      } else {
        setTransactions([]);
        setGoals([]);
        setNotes([]);
        setPlanItems([]);
        setAllocations([]);
        setSettings(DEFAULT_SETTINGS);
      }
    });
    return () => data.subscription.unsubscribe();
  }, [reload]);

  const value = useMemo<FinanceState>(() => {
    const supabase = getSupabase();
    const check = (res: { error: { message: string } | null }) => {
      if (res.error) throw new Error(res.error.message);
    };
    return {
      anchor: demoAnchor ?? (session?.user.user_metadata?.balance as Anchor | undefined) ?? null,
      saveBalance: async (amount) => {
        const balance = { amount, date: todayISO(), at: new Date().toISOString() };
        if (process.env.NEXT_PUBLIC_DEMO === "1") return setDemoAnchor(balance);
        check(await supabase.auth.updateUser({ data: { balance } }));
      },
      zakat: demoZakat ?? (session?.user.user_metadata?.zakat as Zakat | undefined) ?? null,
      saveZakat: async (zakat) => {
        if (process.env.NEXT_PUBLIC_DEMO === "1") return setDemoZakat(zakat);
        check(await supabase.auth.updateUser({ data: { zakat } }));
      },
      trip: demoTrip ?? (session?.user.user_metadata?.trip as Trip | undefined) ?? DEFAULT_TRIP,
      saveTrip: async (trip) => {
        if (process.env.NEXT_PUBLIC_DEMO === "1") return setDemoTrip(trip);
        check(await supabase.auth.updateUser({ data: { trip } }));
      },
      session,
      authReady,
      loading,
      error,
      transactions,
      statTransactions: transactions.filter((t) => !t.exclude_from_stats),
      goals,
      reload,
      saveTransaction: async (tx, id) => {
        check(
          id
            ? await supabase.from("finance_transactions").update(tx).eq("id", id)
            : await supabase.from("finance_transactions").insert(tx),
        );
        await reload();
      },
      importTransactions: async (rows) => {
        for (let i = 0; i < rows.length; i += 500) {
          check(await supabase.from("finance_transactions").insert(rows.slice(i, i + 500)));
        }
        await reload();
      },
      deleteTransaction: async (id) => {
        check(await supabase.from("finance_transactions").delete().eq("id", id));
        setTransactions((all) => all.filter((t) => t.id !== id));
      },
      saveGoal: async (goal, id) => {
        check(
          id
            ? await supabase.from("finance_goals").update(goal).eq("id", id)
            : await supabase.from("finance_goals").insert(goal),
        );
        await reload();
      },
      deleteGoal: async (id) => {
        check(await supabase.from("finance_goals").delete().eq("id", id));
        setGoals((all) => all.filter((g) => g.id !== id));
      },
      notes,
      saveNote: async (note, id) => {
        check(
          id
            ? await supabase.from("finance_notes").update(note).eq("id", id)
            : await supabase.from("finance_notes").insert(note),
        );
        await reload();
      },
      deleteNote: async (id) => {
        check(await supabase.from("finance_notes").delete().eq("id", id));
        setNotes((all) => all.filter((n) => n.id !== id));
      },
      planItems,
      allocations,
      settings,
      savePlanItems: async (items, id) => {
        check(
          id
            ? await supabase.from("finance_plan_items").update(items[0]).eq("id", id)
            : await supabase.from("finance_plan_items").insert(items),
        );
        await reload();
      },
      deletePlanItem: async (id) => {
        check(await supabase.from("finance_plan_items").delete().eq("id", id));
        setPlanItems((all) => all.filter((p) => p.id !== id));
      },
      completePlanItem: async (item, amount, date = todayISO()) => {
        if (amount <= 0) {
          // Reminder-only step (e.g. "cancel the recurring order"): nothing to log.
          check(await supabase.from("finance_plan_items").update({ done_on: date }).eq("id", item.id));
          await reload();
          return;
        }
        const tx = await supabase
          .from("finance_transactions")
          .insert({ kind: item.kind, amount, category: item.category, note: item.title, occurred_on: date })
          .select("id")
          .single();
        check(tx);
        check(
          await supabase
            .from("finance_plan_items")
            .update({ done_on: date, amount, transaction_id: tx.data!.id })
            .eq("id", item.id),
        );
        await reload();
      },
      undoPlanItem: async (item) => {
        if (item.transaction_id) check(await supabase.from("finance_transactions").delete().eq("id", item.transaction_id));
        check(await supabase.from("finance_plan_items").update({ done_on: null, transaction_id: null }).eq("id", item.id));
        await reload();
      },
      saveAllocation: async (a, id) => {
        check(
          id
            ? await supabase.from("finance_allocations").update(a).eq("id", id)
            : await supabase.from("finance_allocations").insert(a),
        );
        await reload();
      },
      deleteAllocation: async (id) => {
        check(await supabase.from("finance_allocations").delete().eq("id", id));
        setAllocations((all) => all.filter((a) => a.id !== id));
      },
      saveSettings: async (next) => {
        check(await supabase.from("finance_settings").upsert({ ...next, updated_at: new Date().toISOString() }));
        setSettings(next);
      },
      signOut: async () => {
        await supabase.auth.signOut();
      },
    };
  }, [session, authReady, loading, error, transactions, goals, notes, planItems, allocations, settings, demoAnchor, demoZakat, demoTrip, reload]);

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
}
