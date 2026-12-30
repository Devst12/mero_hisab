export type TxType = "income" | "expense" | "transfer";

export type AccountType = "cash" | "bank" | "wallet" | "savings" | "credit";

/** Every synced record carries the time it last changed, so two phones can merge safely. */
interface Syncable {
  updatedAt?: number;
}

export interface Account extends Syncable {
  id: string;
  name: string;
  type: AccountType;
  /** Balance the account started with before any tracked transaction. */
  openingBalance: number;
  color: string;
  /** The hidden Save account: it receives automatic savings and stays out of the total balance. */
  vault?: boolean;
}

export interface Category extends Syncable {
  id: string;
  name: string;
  type: "income" | "expense";
  color: string;
  /** Key into the icon map in components/category-icon.tsx. */
  icon: string;
  /** Monthly budget in NPR for expense categories; null when none is set. */
  budget: number | null;
}

export interface Transaction extends Syncable {
  id: string;
  type: TxType;
  amount: number;
  /** Expense/income: the category. Transfers: null. */
  categoryId: string | null;
  /** Expense: money leaves. Income: money arrives. Transfer: source account. */
  accountId: string;
  /** Transfer only: destination account. */
  toAccountId: string | null;
  /** BS date key "YYYY-MM-DD". */
  date: string;
  note: string;
  createdAt: number;
  /** Set on a saving transfer Hisab created for an expense: the id of that expense. */
  autoSaveOf?: string | null;
  /** True on the once-a-day transfer from the main account into the Save account. */
  autoDaily?: boolean;
  /** Link to a workout that generated a fitness penalty, or the workout count milestone rewarded. */
  fitnessSessionId?: string;
  fitnessMilestone?: number;
}

export type FitnessFocus = "strength" | "cardio" | "mobility" | "sport" | "other";
export type FitnessPeriod = "day" | "night";

export interface FitnessSession extends Syncable {
  id: string;
  date: string;
  period: FitnessPeriod;
  focus: FitnessFocus;
  minutes: number;
  /** A missed workout can have a confirmed linked Hisab expense. */
  missed: boolean;
  createdAt: number;
}

export interface FitnessSettings {
  weeklyTarget: number;
  milestoneEvery: number;
  /** User-configurable ledger values; reward and penalty are independent. */
  rewardAmount: number;
  penaltyAmount: number;
}

export interface Goal extends Syncable {
  id: string;
  name: string;
  target: number;
  saved: number;
  /** BS date key or null when there is no deadline. */
  deadline: string | null;
  color: string;
}

/** Rules that move money into the hidden Save account without any extra taps. */
export interface AutoSaveSettings {
  /** Master switch for every automatic saving rule. */
  enabled: boolean;
  /** Rupees moved from the main account into Save, once per BS day when Hisab is opened. */
  dailyAmount: number;
  /** Percent of every expense moved into Save as a linked transfer. */
  percent: number;
  /** Round every expense up to the next Rs. 10 and save the difference. */
  roundUp: boolean;
  /** BS date key of the last day the daily save was handled, so it never runs twice. */
  lastDailyDate: string | null;
}

export interface Settings {
  name: string;
  /** Replace amounts with dots for privacy. Kept per device and never synced. */
  hideAmounts: boolean;
  /** Show Devanagari numerals for dates. */
  nepaliNumerals: boolean;
  autoSave: AutoSaveSettings;
}

export interface FinState {
  version: 1;
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  goals: Goal[];
  fitnessSessions: FitnessSession[];
  fitnessSettings: FitnessSettings;
  settings: Settings;
  /** When settings were last changed, used when merging two ledgers. */
  settingsUpdatedAt?: number;
  /** Record id → time it was deleted, so a merge does not bring it back. */
  tombstones?: Record<string, number>;
}

export const ACCOUNT_TYPE_LABEL: Record<AccountType, string> = {
  cash: "Cash",
  bank: "Bank",
  wallet: "Digital wallet",
  savings: "Savings",
  credit: "Credit",
};

export const TX_TYPE_LABEL: Record<TxType, string> = {
  income: "Income",
  expense: "Expense",
  transfer: "Transfer",
};

export const ACCOUNT_COLORS = [
  "#1B5E4F",
  "#2F4F8F",
  "#C92A3E",
  "#C98A12",
  "#7A3E78",
  "#3F7A4A",
  "#A64D6E",
  "#4B5A55",
] as const;

export const CATEGORY_COLORS = [
  "#1B5E4F",
  "#C92A3E",
  "#D99212",
  "#2F4F8F",
  "#7A3E78",
  "#3F7A4A",
  "#A64D6E",
  "#4B5A55",
  "#9A5B2E",
  "#2C7A8C",
] as const;
