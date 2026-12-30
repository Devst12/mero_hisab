import { bsMonthKey, bsMonthKeyOf } from "./bs";
import type { Account, Category, FinState, Transaction } from "./types";

/** Current balance of one account: opening balance + income + transfers in − expense − transfers out. */
export function accountBalance(account: Account, transactions: readonly Transaction[]): number {
  let balance = account.openingBalance;
  for (const tx of transactions) {
    if (tx.type === "income" && tx.accountId === account.id) balance += tx.amount;
    else if (tx.type === "expense" && tx.accountId === account.id) balance -= tx.amount;
    else if (tx.type === "transfer") {
      if (tx.accountId === account.id) balance -= tx.amount;
      if (tx.toAccountId === account.id) balance += tx.amount;
    }
  }
  return Math.round(balance * 100) / 100;
}

/** Money you can spend: every account except the hidden Save account. */
export function totalBalance(state: Pick<FinState, "accounts" | "transactions">): number {
  return state.accounts.filter((a) => !a.vault).reduce((sum, a) => sum + accountBalance(a, state.transactions), 0);
}

/** Balance sitting in the hidden Save account. */
export function savedBalance(state: Pick<FinState, "accounts" | "transactions">): number {
  const vault = state.accounts.find((a) => a.vault);
  return vault ? accountBalance(vault, state.transactions) : 0;
}

export interface MonthTotals {
  income: number;
  expense: number;
  net: number;
  savingsRate: number | null;
  count: number;
}

export function monthTotals(transactions: readonly Transaction[], monthKey: string): MonthTotals {
  let income = 0;
  let expense = 0;
  let count = 0;
  for (const tx of transactions) {
    if (bsMonthKey(tx.date) !== monthKey) continue;
    count++;
    if (tx.type === "income") income += tx.amount;
    else if (tx.type === "expense") expense += tx.amount;
  }
  const net = income - expense;
  return { income, expense, net, savingsRate: income > 0 ? net / income : null, count };
}

export function transactionsInMonth(transactions: readonly Transaction[], monthKey: string): Transaction[] {
  return transactions.filter((tx) => bsMonthKey(tx.date) === monthKey);
}

/** Expense totals per category for one BS month. */
export function spendingByCategory(transactions: readonly Transaction[], monthKey: string): Map<string, number> {
  const map = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.type !== "expense" || bsMonthKey(tx.date) !== monthKey) continue;
    const key = tx.categoryId ?? "cat_other";
    map.set(key, (map.get(key) ?? 0) + tx.amount);
  }
  return map;
}

export function incomeByCategory(transactions: readonly Transaction[], monthKey: string): Map<string, number> {
  const map = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.type !== "income" || bsMonthKey(tx.date) !== monthKey) continue;
    const key = tx.categoryId ?? "cat_other_income";
    map.set(key, (map.get(key) ?? 0) + tx.amount);
  }
  return map;
}

export function sortByDateDesc(transactions: readonly Transaction[]): Transaction[] {
  return [...transactions].sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1));
}

/** Distinct BS month keys that contain transactions, newest first. */
export function monthsWithTransactions(transactions: readonly Transaction[]): string[] {
  const set = new Set<string>();
  for (const tx of transactions) set.add(bsMonthKey(tx.date));
  return [...set].sort().reverse();
}

export function categoryById(categories: readonly Category[], id: string | null | undefined): Category | undefined {
  if (!id) return undefined;
  return categories.find((c) => c.id === id);
}

export function monthLabelFromKey(monthKey: string, monthsEn: readonly string[]): string {
  const [y, m] = monthKey.split("-").map(Number);
  return `${monthsEn[(m || 1) - 1]} ${y}`;
}

export { bsMonthKey, bsMonthKeyOf };
