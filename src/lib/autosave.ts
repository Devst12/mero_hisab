import { newId } from "./defaults";
import { accountBalance } from "./selectors";
import type { Account, AutoSaveSettings, FinState, Transaction } from "./types";

export const SAVE_NOTE = "Saved from expense";
export const DAILY_SAVE_NOTE = "Daily save";

export function spendableAccounts(state: Pick<FinState, "accounts">): Account[] {
  return state.accounts.filter((a) => !a.vault);
}

export function vaultOf(state: Pick<FinState, "accounts">): Account | undefined {
  return state.accounts.find((a) => a.vault);
}

/** True for transfers Hisab created on its own (daily save or an expense's saving). */
export function isAutoSaving(tx: Transaction): boolean {
  return Boolean(tx.autoSaveOf || tx.autoDaily);
}

/** Rupees moved to Save for one expense under the current rules (percent + round-up). */
export function savingForExpense(autoSave: AutoSaveSettings, amount: number): number {
  if (!autoSave.enabled || amount <= 0) return 0;
  let saved = 0;
  if (autoSave.percent > 0) saved += Math.round((amount * autoSave.percent) / 100);
  if (autoSave.roundUp) {
    const rest = amount % 10;
    if (rest > 0) saved += 10 - rest;
  }
  return saved;
}

/** The saving transfer that belongs to an expense, or null when nothing should be saved. */
export function savingTransferFor(expense: Transaction, vaultId: string, autoSave: AutoSaveSettings, now: number): Transaction | null {
  if (expense.type !== "expense" || expense.accountId === vaultId) return null;
  const amount = savingForExpense(autoSave, expense.amount);
  if (amount < 1) return null;
  return {
    id: newId("tx"),
    type: "transfer",
    amount,
    categoryId: null,
    accountId: expense.accountId,
    toAccountId: vaultId,
    date: expense.date,
    note: SAVE_NOTE,
    createdAt: now,
    updatedAt: now,
    autoSaveOf: expense.id,
  };
}

/** Where the daily save comes from: cash first, then a bank, then whatever is left (never credit or Save). */
export function dailySourceAccount(state: Pick<FinState, "accounts">): Account | undefined {
  const list = spendableAccounts(state).filter((a) => a.type !== "credit");
  return list.find((a) => a.type === "cash") ?? list.find((a) => a.type === "bank") ?? list[0];
}

/** How much was saved automatically on one BS day. */
export function autoSavedOn(state: Pick<FinState, "transactions">, dateKey: string): number {
  let sum = 0;
  for (const tx of state.transactions) {
    if (tx.date === dateKey && isAutoSaving(tx)) sum += tx.amount;
  }
  return Math.round(sum * 100) / 100;
}

/**
 * Runs the once-a-day save when it is due: moves `dailyAmount` from the main account
 * into the hidden Save account. Returns null when nothing should happen today.
 */
export function applyDailySave(state: FinState, todayKey: string, now: number): { state: FinState; amount: number; source: string } | null {
  const cfg = state.settings.autoSave;
  if (!cfg.enabled || cfg.dailyAmount < 1) return null;
  if (cfg.lastDailyDate === todayKey) return null;
  if (state.transactions.some((t) => t.autoDaily && t.date === todayKey)) return null;

  const vault = vaultOf(state);
  const source = dailySourceAccount(state);
  if (!vault || !source) return null;
  // Not enough in the main account today: leave the day unmarked so it can still run later.
  if (accountBalance(source, state.transactions) < cfg.dailyAmount) return null;

  const tx: Transaction = {
    id: newId("tx"),
    type: "transfer",
    amount: cfg.dailyAmount,
    categoryId: null,
    accountId: source.id,
    toAccountId: vault.id,
    date: todayKey,
    note: DAILY_SAVE_NOTE,
    createdAt: now,
    updatedAt: now,
    autoDaily: true,
  };

  return {
    state: {
      ...state,
      transactions: [...state.transactions, tx],
      settings: { ...state.settings, autoSave: { ...cfg, lastDailyDate: todayKey } },
      settingsUpdatedAt: now,
    },
    amount: cfg.dailyAmount,
    source: source.name,
  };
}

/** One plain sentence describing the active rules. */
export function describeAutoSave(cfg: AutoSaveSettings): string {
  if (!cfg.enabled) return "Auto-save is off.";
  const parts: string[] = [];
  if (cfg.percent > 0) parts.push(`${cfg.percent}% of each expense`);
  if (cfg.roundUp) parts.push("expenses rounded up to the next Rs. 10");
  if (cfg.dailyAmount > 0) parts.push(`Rs. ${cfg.dailyAmount.toLocaleString("en-IN")} each day`);
  return parts.length > 0 ? parts.join(", ") : "No rules set yet.";
}
