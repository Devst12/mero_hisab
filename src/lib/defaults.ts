import type { Account, AutoSaveSettings, Category, FitnessSettings, FinState } from "./types";

export const SAVE_ACCOUNT_ID = "acc_save";
export const DEFAULT_NAME = "Dev";

export function newId(prefix: string): string {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${random}`;
}

/** The hidden Save account that receives automatic savings. */
export function vaultAccount(): Account {
  return { id: SAVE_ACCOUNT_ID, name: "Save", type: "bank", openingBalance: 0, color: "#C98A12", vault: true };
}

/** Only what a new ledger needs: cash to spend from and the hidden Save account. */
export function defaultAccounts(): Account[] {
  return [{ id: "acc_cash", name: "Cash", type: "cash", openingBalance: 0, color: "#1B5E4F" }, vaultAccount()];
}

export function defaultCategories(): Category[] {
  return [
    // Expenses — no preset budgets; you set your own limits.
    { id: "cat_groceries", name: "Groceries", type: "expense", color: "#1B5E4F", icon: "basket", budget: null },
    { id: "cat_dining", name: "Dining & momo", type: "expense", color: "#C92A3E", icon: "fork", budget: null },
    { id: "cat_rent", name: "Rent", type: "expense", color: "#2F4F8F", icon: "house", budget: null },
    { id: "cat_transport", name: "Transport", type: "expense", color: "#D99212", icon: "bus", budget: null },
    { id: "cat_electricity", name: "Electricity", type: "expense", color: "#9A5B2E", icon: "bulb", budget: null },
    { id: "cat_internet", name: "Internet & phone", type: "expense", color: "#2C7A8C", icon: "wifi", budget: null },
    { id: "cat_education", name: "Education", type: "expense", color: "#7A3E78", icon: "cap", budget: null },
    { id: "cat_health", name: "Health", type: "expense", color: "#A64D6E", icon: "heart", budget: null },
    { id: "cat_shopping", name: "Shopping", type: "expense", color: "#3F7A4A", icon: "shirt", budget: null },
    { id: "cat_festival", name: "Festival & gifts", type: "expense", color: "#D99212", icon: "gift", budget: null },
    { id: "cat_family", name: "Family & remittance", type: "expense", color: "#4B5A55", icon: "users", budget: null },
    { id: "cat_entertainment", name: "Entertainment", type: "expense", color: "#7A3E78", icon: "film", budget: null },
    { id: "cat_other", name: "Other", type: "expense", color: "#4B5A55", icon: "dots", budget: null },
    // Income
    { id: "cat_salary", name: "Salary", type: "income", color: "#1B5E4F", icon: "briefcase", budget: null },
    { id: "cat_business", name: "Business", type: "income", color: "#2F4F8F", icon: "storefront", budget: null },
    { id: "cat_freelance", name: "Freelance", type: "income", color: "#3F7A4A", icon: "laptop", budget: null },
    { id: "cat_remittance", name: "Remittance", type: "income", color: "#D99212", icon: "handcoins", budget: null },
    { id: "cat_interest", name: "Interest", type: "income", color: "#7A3E78", icon: "piggy", budget: null },
    { id: "cat_other_income", name: "Other income", type: "income", color: "#4B5A55", icon: "plus", budget: null },
  ];
}

export function defaultAutoSave(): AutoSaveSettings {
  return { enabled: true, dailyAmount: 50, percent: 5, roundUp: false, lastDailyDate: null };
}

export function defaultFitnessSettings(): FitnessSettings {
  return { weeklyTarget: 3, milestoneEvery: 5, rewardAmount: 50, penaltyAmount: 50 };
}

/** Guarantees the hidden Save account exists (older ledgers and imports may not have one). */
export function ensureVault(accounts: Account[]): Account[] {
  return accounts.some((a) => a.vault) ? accounts : [...accounts, vaultAccount()];
}

/** A brand-new, empty ledger. Hisab never seeds fake transactions, budgets or balances. */
export function emptyState(): FinState {
  return {
    version: 1,
    accounts: defaultAccounts(),
    categories: defaultCategories(),
    transactions: [],
    goals: [],
    fitnessSessions: [],
    fitnessSettings: defaultFitnessSettings(),
    settings: { name: DEFAULT_NAME, hideAmounts: false, nepaliNumerals: false, autoSave: defaultAutoSave() },
    tombstones: {},
  };
}
