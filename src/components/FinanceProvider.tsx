"use client";

import type { Session } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import type { Goal, Note, Transaction } from "@/lib/finance";

type NewTransaction = Omit<Transaction, "id" | "created_at">;
type NewGoal = Omit<Goal, "id" | "created_at">;

type FinanceState = {
  session: Session | null;
  authReady: boolean;
  loading: boolean;
  error: string | null;
  transactions: Transaction[];
  goals: Goal[];
  notes: Note[];
  saveNote: (note: { title: string; body: string }, id?: string) => Promise<void>;
  deleteNote: (id: string) => Promise<void>;
  reload: () => Promise<void>;
  saveTransaction: (tx: NewTransaction, id?: string) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;
  saveGoal: (goal: NewGoal, id?: string) => Promise<void>;
  deleteGoal: (id: string) => Promise<void>;
  signOut: () => Promise<void>;
};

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

  const reload = useCallback(async () => {
    const supabase = getSupabase();
    setLoading(true);
    setError(null);
    const [txRes, goalRes, noteRes] = await Promise.all([
      supabase
        .from("finance_transactions")
        .select("id, kind, amount, category, note, occurred_on, created_at")
        .order("occurred_on", { ascending: false })
        .order("created_at", { ascending: false }),
      supabase.from("finance_goals").select("*").order("created_at", { ascending: true }),
      supabase.from("finance_notes").select("id, title, body, created_at").order("created_at", { ascending: true }),
    ]);
    const firstError = txRes.error ?? goalRes.error ?? noteRes.error;
    if (firstError) setError(firstError.message);
    setNotes((noteRes.data ?? []) as Note[]);
    setTransactions((txRes.data ?? []).map(asNumber) as Transaction[]);
    setGoals((goalRes.data ?? []).map(asNumber) as Goal[]);
    setLoading(false);
  }, []);

  useEffect(() => {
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
      session,
      authReady,
      loading,
      error,
      transactions,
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
      signOut: async () => {
        await supabase.auth.signOut();
      },
    };
  }, [session, authReady, loading, error, transactions, goals, notes, reload]);

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
}
