"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { emptyState, newId } from "./defaults";
import { formatNpr, formatNprShort } from "./format";
import { STORAGE_KEY, loadState, saveState } from "./storage";
import type { Account, Category, FinState, Goal, Settings, Transaction } from "./types";

export type TxInput = Omit<Transaction, "id" | "createdAt" | "updatedAt">;

interface FinContextValue {
  state: FinState;
  ready: boolean;
  storageOk: boolean;
  addTransaction(input: TxInput): void;
  updateTransaction(id: string, input: TxInput): void;
  deleteTransaction(id: string): void;
  addAccount(input: Omit<Account, "id" | "updatedAt">): void;
  updateAccount(id: string, patch: Partial<Omit<Account, "id" | "updatedAt">>): void;
  deleteAccount(id: string): boolean;
  addCategory(input: Omit<Category, "id" | "updatedAt">): void;
  updateCategory(id: string, patch: Partial<Omit<Category, "id" | "updatedAt">>): void;
  deleteCategory(id: string): boolean;
  addGoal(input: Omit<Goal, "id" | "updatedAt">): void;
  updateGoal(id: string, patch: Partial<Omit<Goal, "id" | "updatedAt">>): void;
  deleteGoal(id: string): void;
  setSettings(patch: Partial<Settings>): void;
  replaceState(next: FinState): void;
  resetAll(): void;
  fmt(n: number, opts?: { sign?: boolean }): string;
  /** Short form (1.2L) that respects the privacy toggle too. */
  fmtShort(n: number): string;
}

const FinContext = createContext<FinContextValue | null>(null);

function tombstone(prev: FinState, id: string, at: number): Record<string, number> {
  return { ...(prev.tombstones ?? {}), [id]: at };
}

export function FinProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<FinState>(() => emptyState());
  const [ready, setReady] = useState(false);
  const [storageOk, setStorageOk] = useState(true);
  const readyRef = useRef(false);

  // Load once on the client so server-rendered HTML and the first client render match.
  // localStorage cannot be read during prerender, so this hydration has to happen in an effect.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    const stored = loadState();
    if (stored) setState(stored);
    readyRef.current = true;
    setReady(true);
  }, []);

  // Persist after every change (and flag storage failures, e.g. private mode or full quota).
  useEffect(() => {
    if (!ready) return;
    const ok = saveState(state);
    setStorageOk(ok);
  }, [state, ready]);
  /* eslint-enable react-hooks/set-state-in-effect */

  // Keep other open tabs in sync.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY) return;
      const next = loadState();
      if (next) setState(next);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const addTransaction = useCallback((input: TxInput) => {
    const now = Date.now();
    setState((prev) => ({
      ...prev,
      transactions: [...prev.transactions, { ...input, id: newId("tx"), createdAt: now, updatedAt: now }],
    }));
  }, []);

  const updateTransaction = useCallback((id: string, input: TxInput) => {
    const now = Date.now();
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) =>
        t.id === id ? { ...t, ...input, id: t.id, createdAt: t.createdAt, updatedAt: now } : t,
      ),
    }));
  }, []);

  const deleteTransaction = useCallback((id: string) => {
    const now = Date.now();
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => t.id !== id),
      tombstones: tombstone(prev, id, now),
    }));
  }, []);

  const addAccount = useCallback((input: Omit<Account, "id" | "updatedAt">) => {
    const now = Date.now();
    setState((prev) => ({ ...prev, accounts: [...prev.accounts, { ...input, id: newId("acc"), updatedAt: now }] }));
  }, []);

  const updateAccount = useCallback((id: string, patch: Partial<Omit<Account, "id" | "updatedAt">>) => {
    const now = Date.now();
    setState((prev) => ({
      ...prev,
      accounts: prev.accounts.map((a) => (a.id === id ? { ...a, ...patch, id: a.id, updatedAt: now } : a)),
    }));
  }, []);

  const deleteAccount = useCallback((id: string): boolean => {
    let removed = false;
    const now = Date.now();
    setState((prev) => {
      const used = prev.transactions.some((t) => t.accountId === id || t.toAccountId === id);
      if (used) return prev;
      removed = true;
      return { ...prev, accounts: prev.accounts.filter((a) => a.id !== id), tombstones: tombstone(prev, id, now) };
    });
    return removed;
  }, []);

  const addCategory = useCallback((input: Omit<Category, "id" | "updatedAt">) => {
    const now = Date.now();
    setState((prev) => ({ ...prev, categories: [...prev.categories, { ...input, id: newId("cat"), updatedAt: now }] }));
  }, []);

  const updateCategory = useCallback((id: string, patch: Partial<Omit<Category, "id" | "updatedAt">>) => {
    const now = Date.now();
    setState((prev) => ({
      ...prev,
      categories: prev.categories.map((c) => (c.id === id ? { ...c, ...patch, id: c.id, updatedAt: now } : c)),
    }));
  }, []);

  const deleteCategory = useCallback((id: string): boolean => {
    let removed = false;
    const now = Date.now();
    setState((prev) => {
      const used = prev.transactions.some((t) => t.categoryId === id);
      if (used) return prev;
      removed = true;
      return { ...prev, categories: prev.categories.filter((c) => c.id !== id), tombstones: tombstone(prev, id, now) };
    });
    return removed;
  }, []);

  const addGoal = useCallback((input: Omit<Goal, "id" | "updatedAt">) => {
    const now = Date.now();
    setState((prev) => ({ ...prev, goals: [...prev.goals, { ...input, id: newId("goal"), updatedAt: now }] }));
  }, []);

  const updateGoal = useCallback((id: string, patch: Partial<Omit<Goal, "id" | "updatedAt">>) => {
    const now = Date.now();
    setState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) => (g.id === id ? { ...g, ...patch, id: g.id, updatedAt: now } : g)),
    }));
  }, []);

  const deleteGoal = useCallback((id: string) => {
    const now = Date.now();
    setState((prev) => ({
      ...prev,
      goals: prev.goals.filter((g) => g.id !== id),
      tombstones: tombstone(prev, id, now),
    }));
  }, []);

  const setSettings = useCallback((patch: Partial<Settings>) => {
    const now = Date.now();
    setState((prev) => {
      const affectsMerge = "name" in patch || "nepaliNumerals" in patch;
      return {
        ...prev,
        settings: { ...prev.settings, ...patch },
        ...(affectsMerge ? { settingsUpdatedAt: now } : {}),
      };
    });
  }, []);

  const replaceState = useCallback((next: FinState) => setState(next), []);

  const resetAll = useCallback(() => {
    const now = Date.now();
    setState((prev) => {
      const fresh = emptyState();
      const freshIds = new Set([...fresh.accounts.map((a) => a.id), ...fresh.categories.map((c) => c.id)]);
      const tombstones: Record<string, number> = {};
      // Keep removed custom records from returning if an old sync code is merged later.
      for (const item of [...prev.accounts, ...prev.categories, ...prev.transactions, ...prev.goals]) {
        if (!freshIds.has(item.id)) tombstones[item.id] = now;
      }
      return { ...fresh, settings: { ...fresh.settings, name: prev.settings.name, hideAmounts: prev.settings.hideAmounts }, tombstones };
    });
  }, []);

  const fmt = useCallback(
    (n: number, opts?: { sign?: boolean }) => (state.settings.hideAmounts ? "Rs. •••••" : formatNpr(n, opts)),
    [state.settings.hideAmounts],
  );

  const fmtShort = useCallback(
    (n: number) => (state.settings.hideAmounts ? "Rs. ••••" : formatNprShort(n)),
    [state.settings.hideAmounts],
  );

  const value = useMemo<FinContextValue>(
    () => ({
      state,
      ready,
      storageOk,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      addAccount,
      updateAccount,
      deleteAccount,
      addCategory,
      updateCategory,
      deleteCategory,
      addGoal,
      updateGoal,
      deleteGoal,
      setSettings,
      replaceState,
      resetAll,
      fmt,
      fmtShort,
    }),
    [
      state,
      ready,
      storageOk,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      addAccount,
      updateAccount,
      deleteAccount,
      addCategory,
      updateCategory,
      deleteCategory,
      addGoal,
      updateGoal,
      deleteGoal,
      setSettings,
      replaceState,
      resetAll,
      fmt,
      fmtShort,
    ],
  );

  return <FinContext.Provider value={value}>{children}</FinContext.Provider>;
}

export function useFin(): FinContextValue {
  const ctx = useContext(FinContext);
  if (!ctx) throw new Error("useFin must be used inside <FinProvider>");
  return ctx;
}
