"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { applyDailySave, autoSavedOn, dailySourceAccount, savingTransferFor, vaultOf } from "./autosave";
import { toBsKey, todayBs } from "./bs";
import { emptyState, newId } from "./defaults";
import { formatNpr, formatNprShort } from "./format";
import { STORAGE_KEY, loadState, saveState } from "./storage";
import type { Account, AutoSaveSettings, Category, FinState, FitnessSession, FitnessSettings, Goal, Settings, Transaction } from "./types";

export type TxInput = Omit<Transaction, "id" | "createdAt" | "updatedAt">;

/** A notification raised for something that happened without the user tapping a button. */
export interface Notice {
  id: number;
  kind: "save" | "pass";
  title: string;
  body: string;
  createdAt: number;
  /** Only for kind === "save": the BS date it is about, so it is never announced twice. */
  day?: string;
}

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
  addFitnessSession(input: Omit<FitnessSession, "id" | "createdAt" | "updatedAt">): string;
  setFitnessSettings(patch: Partial<FitnessSettings>): void;
  updateGoal(id: string, patch: Partial<Omit<Goal, "id" | "updatedAt">>): void;
  deleteGoal(id: string): void;
  setSettings(patch: Partial<Settings>): void;
  setAutoSave(patch: Partial<AutoSaveSettings>): void;
  replaceState(next: FinState): void;
  resetAll(): void;
  fmt(n: number, opts?: { sign?: boolean }): string;
  /** Short form (1.2L) that respects the privacy toggle too. */
  fmtShort(n: number): string;
  /** Latest notifications, newest first. Kept per device in localStorage. */
  notices: Notice[];
  unread: number;
  markNoticesRead(): void;
  dismissNotice(id: number): void;
}

const FinContext = createContext<FinContextValue | null>(null);

const NOTICES_KEY = "hisab.notices";
const NOTICES_SEEN_KEY = "hisab.notices.seen";
const NOTICES_LIMIT = 30;
let noticeCounter = 0;
let noticesLoaded = false;

function tombstone(prev: FinState, id: string, at: number): Record<string, number> {
  return { ...(prev.tombstones ?? {}), [id]: at };
}

function readNotices(): Notice[] {
  try {
    const raw = window.localStorage.getItem(NOTICES_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((n): n is Notice => !!n && typeof n === "object" && typeof (n as Notice).id === "number" && typeof (n as Notice).title === "string")
      .sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return [];
  }
}

function readNoticesSeen(): number {
  try {
    const n = Number(window.localStorage.getItem(NOTICES_SEEN_KEY) ?? "0");
    return Number.isFinite(n) ? n : 0;
  } catch {
    return 0;
  }
}

export function FinProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<FinState>(() => emptyState());
  const [ready, setReady] = useState(false);
  const [storageOk, setStorageOk] = useState(true);
  const readyRef = useRef(false);
  const dailyChecked = useRef(false);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [noticesSeen, setNoticesSeen] = useState(0);
  const prevSavingCount = useRef<number | null>(null);

  // Load once on the client so server-rendered HTML and the first client render match.
  // localStorage cannot be read during prerender, so this hydration has to happen in an effect.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    const stored = loadState();
    if (stored) setState(stored);
    setNotices(readNotices());
    setNoticesSeen(readNoticesSeen());
    readyRef.current = true;
    setReady(true);
  }, []);

  // Persist after every change (and flag storage failures, e.g. private mode or full quota).
  useEffect(() => {
    if (!ready) return;
    const ok = saveState(state);
    setStorageOk(ok);
  }, [state, ready]);

  // Once per day, when Hisab is opened: move the daily amount into the hidden Save account.
  // applyDailySave is a no-op when it already ran today or the main account is short.
  useEffect(() => {
    if (!ready || dailyChecked.current) return;
    dailyChecked.current = true;
    const now = Date.now();
    const todayKey = toBsKey(todayBs());
    setState((prev) => {
      const result = applyDailySave(prev, todayKey, now);
      return result ? result.state : prev;
    });
  }, [ready]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const pushNotice = useCallback((input: Omit<Notice, "id" | "createdAt">) => {
    setNotices((prev) => {
      // A daily-save notification is announced once per BS day; a reminder is not repeated.
      if (input.day && prev.some((n) => n.kind === "save" && n.day === input.day)) return prev;
      if (prev[0] && prev[0].kind === input.kind && prev[0].title === input.title && !input.day) return prev;
      if (!noticesLoaded) {
        for (const n of prev) noticeCounter = Math.max(noticeCounter, n.id);
        noticesLoaded = true;
      }
      const next: Notice = { ...input, id: ++noticeCounter, createdAt: Date.now() };
      const list = [next, ...prev].slice(0, NOTICES_LIMIT);
      try {
        window.localStorage.setItem(NOTICES_KEY, JSON.stringify(list));
      } catch {
        // Storage full or blocked: the in-memory list still works for this session.
      }
      return list;
    });
  }, []);

  // Notifications: one when today's saving moved into Save, one when an expense starts
  // carrying its saving transfer, and a reminder at the end of a day when nothing could be saved.
  const savingCount = state.transactions.reduce((n, t) => n + (t.autoSaveOf ? 1 : 0), 0);
  // todayBs() reads the clock, which must not run while the page is prerendered: only compute after load.
  const dayKey = useMemo(() => (ready ? toBsKey(todayBs()) : ""), [ready]);
  const daySaved = autoSavedOn(state, dayKey);
  const { dailyAmount, enabled: autoSaveOn } = state.settings.autoSave;
  const dailySource = dailySourceAccount(state)?.name ?? "Cash";
  const savingPercent = state.settings.autoSave.percent;

  useEffect(() => {
    if (!ready) return;
    const before = prevSavingCount.current;
    prevSavingCount.current = savingCount;
    if (before === null || savingCount <= before || savingPercent <= 0) return;
    const timer = window.setTimeout(
      () =>
        pushNotice({
          kind: "save",
          title: `Saved ${savingPercent}% of your expense`,
          body: "That share went straight into your hidden Save account.",
        }),
      0,
    );
    return () => window.clearTimeout(timer);
  }, [ready, savingCount, savingPercent, pushNotice]);

  useEffect(() => {
    if (!ready || !autoSaveOn || dailyAmount < 1 || daySaved < 1) return;
    const timer = window.setTimeout(
      () =>
        pushNotice({
          kind: "save",
          title: "Daily saving done",
          body: `${formatNpr(daySaved)} moved from ${dailySource} to your hidden Save account.`,
          day: dayKey,
        }),
      0,
    );
    return () => window.clearTimeout(timer);
  }, [ready, autoSaveOn, dailyAmount, daySaved, dailySource, dayKey, pushNotice]);

  useEffect(() => {
    if (!ready || !autoSaveOn || dailyAmount < 1 || daySaved > 0) return;
    const endOfDay = new Date();
    endOfDay.setHours(21, 0, 0, 0);
    const timer = window.setTimeout(
      () => {
        pushNotice({
          kind: "pass",
          title: "Today's saving did not go through",
          body: `${dailySource} had less than ${formatNpr(dailyAmount)}. Add money to ${dailySource} and it will still be saved today.`,
        });
      },
      Math.max(0, endOfDay.getTime() - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [ready, autoSaveOn, dailyAmount, daySaved, dailySource, pushNotice]);

  const unread = useMemo(() => notices.reduce((n, item) => n + (item.id > noticesSeen ? 1 : 0), 0), [notices, noticesSeen]);

  // Keep other open tabs in sync.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === NOTICES_KEY) setNotices(readNotices());
      if (event.key === STORAGE_KEY) {
        const next = loadState();
        if (next) setState(next);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const markNoticesRead = useCallback(() => {
    const latest = ++noticeCounter;
    setNoticesSeen(latest);
    try {
      window.localStorage.setItem(NOTICES_SEEN_KEY, String(latest));
    } catch {
      // ignore
    }
  }, []);

  const dismissNotice = useCallback((id: number) => {
    setNotices((prev) => {
      const list = prev.filter((n) => n.id !== id);
      try {
        window.localStorage.setItem(NOTICES_KEY, JSON.stringify(list));
      } catch {
        // ignore
      }
      return list;
    });
  }, []);

  const addTransaction = useCallback((input: TxInput) => {
    const now = Date.now();
    setState((prev) => {
      const tx: Transaction = {
        ...input,
        id: newId("tx"),
        createdAt: now,
        updatedAt: now,
        autoSaveOf: null,
        autoDaily: undefined,
      };
      const vault = vaultOf(prev);
      // Every expense quietly moves its saving share into the hidden Save account.
      const saving = vault ? savingTransferFor(tx, vault.id, prev.settings.autoSave, now) : null;
      return { ...prev, transactions: saving ? [...prev.transactions, tx, saving] : [...prev.transactions, tx] };
    });
  }, []);

  const updateTransaction = useCallback((id: string, input: TxInput) => {
    const now = Date.now();
    setState((prev) => {
      const existing = prev.transactions.find((t) => t.id === id);
      if (!existing) return prev;
      const updated: Transaction = {
        ...existing,
        ...input,
        id: existing.id,
        createdAt: existing.createdAt,
        updatedAt: now,
        autoSaveOf: input.type === "transfer" ? existing.autoSaveOf ?? null : null,
        autoDaily: input.type === "transfer" ? existing.autoDaily : undefined,
        fitnessSessionId: input.fitnessSessionId ?? existing.fitnessSessionId,
        fitnessMilestone: input.fitnessMilestone ?? existing.fitnessMilestone,
      };
      const vault = vaultOf(prev);
      const linked = prev.transactions.find((t) => t.autoSaveOf === id);
      const desired = vault ? savingTransferFor(updated, vault.id, prev.settings.autoSave, now) : null;

      let transactions = prev.transactions.map((t) => (t.id === id ? updated : t));
      let tombstones = prev.tombstones;
      if (desired) {
        if (linked) {
          // Keep the linked saving in step with the edited expense.
          transactions = transactions.map((t) =>
            t.id === linked.id
              ? {
                  ...t,
                  amount: desired.amount,
                  accountId: desired.accountId,
                  toAccountId: desired.toAccountId,
                  date: desired.date,
                  note: desired.note,
                  updatedAt: now,
                }
              : t,
          );
        } else {
          transactions = [...transactions, desired];
        }
      } else if (linked) {
        transactions = transactions.filter((t) => t.id !== linked.id);
        tombstones = tombstone(prev, linked.id, now);
      }
      return { ...prev, transactions, tombstones };
    });
  }, []);

  const deleteTransaction = useCallback((id: string) => {
    const now = Date.now();
    setState((prev) => {
      // Deleting an expense also removes the saving transfer Hisab made for it.
      const linked = prev.transactions.find((t) => t.autoSaveOf === id);
      const removed = new Set([id, ...(linked ? [linked.id] : [])]);
      const tombstones = { ...(prev.tombstones ?? {}) };
      for (const rid of removed) tombstones[rid] = now;
      return { ...prev, transactions: prev.transactions.filter((t) => !removed.has(t.id)), tombstones };
    });
  }, []);

  const addAccount = useCallback((input: Omit<Account, "id" | "updatedAt">) => {
    const now = Date.now();
    setState((prev) => ({ ...prev, accounts: [...prev.accounts, { ...input, id: newId("acc"), updatedAt: now }] }));
  }, []);

  const updateAccount = useCallback((id: string, patch: Partial<Omit<Account, "id" | "updatedAt">>) => {
    const now = Date.now();
    setState((prev) => ({
      ...prev,
      accounts: prev.accounts.map((a) => (a.id === id ? { ...a, ...patch, id: a.id, vault: a.vault, updatedAt: now } : a)),
    }));
  }, []);

  const deleteAccount = useCallback((id: string): boolean => {
    let removed = false;
    const now = Date.now();
    setState((prev) => {
      if (prev.accounts.find((a) => a.id === id)?.vault) return prev;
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

  const addFitnessSession = useCallback((input: Omit<FitnessSession, "id" | "createdAt" | "updatedAt">) => {
    const now = Date.now();
    const id = newId("fit");
    setState((prev) => ({
      ...prev,
      fitnessSessions: [...(prev.fitnessSessions ?? []), { ...input, id, createdAt: now, updatedAt: now }],
    }));
    return id;
  }, []);

  const setFitnessSettings = useCallback((patch: Partial<FitnessSettings>) => {
    const now = Date.now();
    setState((prev) => ({
      ...prev,
      fitnessSettings: { ...prev.fitnessSettings, ...patch },
      settingsUpdatedAt: now,
    }));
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

  const setAutoSave = useCallback((patch: Partial<AutoSaveSettings>) => {
    const now = Date.now();
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, autoSave: { ...prev.settings.autoSave, ...patch } },
      settingsUpdatedAt: now,
    }));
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
      return {
        ...fresh,
        settings: {
          ...fresh.settings,
          name: prev.settings.name || fresh.settings.name,
          hideAmounts: prev.settings.hideAmounts,
        },
        tombstones,
      };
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
      addFitnessSession,
      setFitnessSettings,
      updateGoal,
      deleteGoal,
      setSettings,
      setAutoSave,
      replaceState,
      resetAll,
      fmt,
      fmtShort,
      notices,
      unread,
      markNoticesRead,
      dismissNotice,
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
      addFitnessSession,
      setFitnessSettings,
      updateGoal,
      deleteGoal,
      setSettings,
      setAutoSave,
      replaceState,
      resetAll,
      fmt,
      fmtShort,
      notices,
      unread,
      markNoticesRead,
      dismissNotice,
    ],
  );

  return <FinContext.Provider value={value}>{children}</FinContext.Provider>;
}

export function useFin(): FinContextValue {
  const ctx = useContext(FinContext);
  if (!ctx) throw new Error("useFin must be used inside <FinProvider>");
  return ctx;
}
