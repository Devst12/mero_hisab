import { isValidBs, fromBsKey, formatBsDayMonth } from "./bs";
import { DEFAULT_NAME, defaultAutoSave, defaultFitnessSettings, emptyState, ensureVault } from "./defaults";
import type { Account, AutoSaveSettings, Category, FinState, FitnessFocus, FitnessSession, Goal, Transaction } from "./types";

export const STORAGE_KEY = "hisab.v1";

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

function validDateKey(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = fromBsKey(v);
  return isValidBs(d.y, d.m, d.d);
}

/** Optional merge timestamp; old backups without one stay valid. */
function readUpdatedAt(v: unknown): number | undefined {
  return isFiniteNumber(v) && v > 0 ? v : undefined;
}

function parseAccount(v: unknown): Account | null {
  if (!isRecord(v)) return null;
  if (typeof v.id !== "string" || typeof v.name !== "string" || typeof v.type !== "string") return null;
  if (!isFiniteNumber(v.openingBalance)) return null;
  if (!["cash", "bank", "wallet", "savings", "credit"].includes(v.type)) return null;
  return {
    id: v.id,
    name: v.name,
    type: v.type as Account["type"],
    openingBalance: v.openingBalance,
    color: typeof v.color === "string" ? v.color : "#1B5E4F",
    vault: v.vault === true || undefined,
    updatedAt: readUpdatedAt(v.updatedAt),
  };
}

function parseCategory(v: unknown): Category | null {
  if (!isRecord(v)) return null;
  if (typeof v.id !== "string" || typeof v.name !== "string") return null;
  if (v.type !== "income" && v.type !== "expense") return null;
  return {
    id: v.id,
    name: v.name,
    type: v.type,
    color: typeof v.color === "string" ? v.color : "#4B5A55",
    icon: typeof v.icon === "string" ? v.icon : "dots",
    budget: isFiniteNumber(v.budget) && v.budget > 0 ? v.budget : null,
    updatedAt: readUpdatedAt(v.updatedAt),
  };
}

function parseTransaction(v: unknown): Transaction | null {
  if (!isRecord(v)) return null;
  if (typeof v.id !== "string") return null;
  if (v.type !== "income" && v.type !== "expense" && v.type !== "transfer") return null;
  if (!isFiniteNumber(v.amount) || v.amount <= 0) return null;
  if (typeof v.accountId !== "string") return null;
  if (!validDateKey(v.date)) return null;
  const type = v.type;
  const categoryId = typeof v.categoryId === "string" ? v.categoryId : null;
  const toAccountId = typeof v.toAccountId === "string" ? v.toAccountId : null;
  if (type === "transfer") {
    if (!toAccountId || toAccountId === v.accountId) return null;
  } else if (!categoryId) {
    return null;
  }
  return {
    id: v.id,
    type,
    amount: Math.round(v.amount * 100) / 100,
    categoryId: type === "transfer" ? null : categoryId,
    accountId: v.accountId,
    toAccountId: type === "transfer" ? toAccountId : null,
    date: v.date,
    note: typeof v.note === "string" ? v.note : "",
    createdAt: isFiniteNumber(v.createdAt) ? v.createdAt : Date.now(),
    updatedAt: readUpdatedAt(v.updatedAt),
    autoSaveOf: type === "transfer" && typeof v.autoSaveOf === "string" && v.autoSaveOf ? v.autoSaveOf : null,
    autoDaily: type === "transfer" && v.autoDaily === true ? true : undefined,
    fitnessSessionId: typeof v.fitnessSessionId === "string" ? v.fitnessSessionId : undefined,
    fitnessMilestone: isFiniteNumber(v.fitnessMilestone) && v.fitnessMilestone > 0 ? Math.round(v.fitnessMilestone) : undefined,
  };
}

function parseFitnessSession(v: unknown): FitnessSession | null {
  if (!isRecord(v) || typeof v.id !== "string" || !validDateKey(v.date)) return null;
  const focus = v.focus;
  if (focus !== "strength" && focus !== "cardio" && focus !== "mobility" && focus !== "sport" && focus !== "other") return null;
  if (v.period !== "day" && v.period !== "night") return null;
  if (!isFiniteNumber(v.minutes) || v.minutes < 0 || v.minutes > 1440) return null;
  return {
    id: v.id,
    date: v.date,
    period: v.period,
    focus: focus as FitnessFocus,
    minutes: Math.round(v.minutes),
    missed: v.missed === true,
    createdAt: isFiniteNumber(v.createdAt) ? v.createdAt : Date.now(),
    updatedAt: readUpdatedAt(v.updatedAt),
  };
}

function parseFitnessSettings(raw: unknown) {
  const base = defaultFitnessSettings();
  if (!isRecord(raw)) return base;
  const clamped = (v: unknown, min: number, max: number, fallback: number) =>
    isFiniteNumber(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback;
  return {
    weeklyTarget: clamped(raw.weeklyTarget, 1, 14, base.weeklyTarget),
    milestoneEvery: clamped(raw.milestoneEvery, 1, 100, base.milestoneEvery),
    rewardAmount: clamped(raw.rewardAmount ?? raw.amount, 0, 1_000_000, base.rewardAmount),
    penaltyAmount: clamped(raw.penaltyAmount ?? raw.amount, 0, 1_000_000, base.penaltyAmount),
  };
}

function parseGoal(v: unknown): Goal | null {
  if (!isRecord(v)) return null;
  if (typeof v.id !== "string" || typeof v.name !== "string") return null;
  if (!isFiniteNumber(v.target) || v.target <= 0) return null;
  return {
    id: v.id,
    name: v.name,
    target: v.target,
    saved: isFiniteNumber(v.saved) && v.saved >= 0 ? v.saved : 0,
    deadline: validDateKey(v.deadline) ? v.deadline : null,
    color: typeof v.color === "string" ? v.color : "#1B5E4F",
    updatedAt: readUpdatedAt(v.updatedAt),
  };
}

function parseAutoSave(raw: unknown): AutoSaveSettings {
  const base = defaultAutoSave();
  if (!isRecord(raw)) return base;
  const clamp = (value: unknown, min: number, max: number, fallback: number) =>
    isFiniteNumber(value) ? Math.min(max, Math.max(min, value)) : fallback;
  return {
    enabled: typeof raw.enabled === "boolean" ? raw.enabled : base.enabled,
    dailyAmount: Math.round(clamp(raw.dailyAmount, 0, 100_000_000, base.dailyAmount)),
    percent: Math.round(clamp(raw.percent, 0, 100, base.percent) * 100) / 100,
    roundUp: raw.roundUp === true,
    lastDailyDate: validDateKey(raw.lastDailyDate) ? raw.lastDailyDate : null,
  };
}

function parseTombstones(raw: unknown): Record<string, number> {
  if (!isRecord(raw)) return {};
  const out: Record<string, number> = {};
  for (const [id, at] of Object.entries(raw)) {
    if (isFiniteNumber(at) && at > 0) out[id] = at;
  }
  return out;
}

/** Validate an unknown value (localStorage or an imported backup) into a FinState, or null. */
export function parseState(raw: unknown): FinState | null {
  if (!isRecord(raw)) return null;
  if (!Array.isArray(raw.accounts) || !Array.isArray(raw.categories) || !Array.isArray(raw.transactions)) return null;
  const accounts = raw.accounts.map(parseAccount).filter((a): a is Account => a !== null);
  const categories = raw.categories.map(parseCategory).filter((c): c is Category => c !== null);
  const transactions = raw.transactions.map(parseTransaction).filter((t): t is Transaction => t !== null);
  const goals = Array.isArray(raw.goals) ? raw.goals.map(parseGoal).filter((g): g is Goal => g !== null) : [];
  const tombstones = parseTombstones(raw.tombstones);
  // A deleted record should never come back just because an older copy still lists it.
  const alive = <T extends { id: string; updatedAt?: number }>(item: T) => !(tombstones[item.id] && tombstones[item.id] > (item.updatedAt ?? 0));
  // Every ledger has the hidden Save account; older ones get it added on load.
  const liveAccounts = ensureVault(accounts.filter(alive));
  const liveCategories = categories.filter(alive);
  if (liveAccounts.length === 0 || liveCategories.length === 0) return null;
  const accountIds = new Set(liveAccounts.map((a) => a.id));
  const categoryIds = new Set(liveCategories.map((c) => c.id));
  // Drop transactions that point at accounts/categories that no longer exist.
  const cleanTx = transactions.filter(
    (t) =>
      alive(t) &&
      accountIds.has(t.accountId) &&
      (t.type !== "transfer" || (t.toAccountId !== null && accountIds.has(t.toAccountId))) &&
      (t.type === "transfer" || (t.categoryId !== null && categoryIds.has(t.categoryId))),
  );
  const s = isRecord(raw.settings) ? raw.settings : {};
  return {
    version: 1,
    accounts: liveAccounts,
    categories: liveCategories,
    transactions: cleanTx,
    goals: goals.filter(alive),
    fitnessSessions: Array.isArray(raw.fitnessSessions)
      ? raw.fitnessSessions.map(parseFitnessSession).filter((s): s is FitnessSession => s !== null && alive(s))
      : [],
    fitnessSettings: parseFitnessSettings(raw.fitnessSettings),
    settings: {
      name: typeof s.name === "string" ? s.name : "",
      hideAmounts: s.hideAmounts === true,
      nepaliNumerals: s.nepaliNumerals === true,
      autoSave: parseAutoSave(s.autoSave),
    },
    settingsUpdatedAt: readUpdatedAt(raw.settingsUpdatedAt),
    tombstones,
  };
}

const LEGACY_DEFAULT_ACCOUNT_IDS = ["acc_cash", "acc_nabil", "acc_esewa", "acc_khalti"];

/**
 * Cleans up what older builds left behind: four demo accounts, preset budgets and an
 * empty name. Only touches a ledger that has never been used (no transactions, no goals).
 */
function migrateLoaded(state: FinState): FinState {
  const spendable = state.accounts.filter((a) => !a.vault);
  const legacyAccounts =
    spendable.length === LEGACY_DEFAULT_ACCOUNT_IDS.length &&
    LEGACY_DEFAULT_ACCOUNT_IDS.every((id) => spendable.some((a) => a.id === id)) &&
    spendable.every((a) => a.openingBalance === 0);
  const untouched = state.transactions.length === 0 && state.goals.length === 0;

  if (untouched && legacyAccounts) {
    const fresh = emptyState();
    return {
      ...fresh,
      settings: {
        ...fresh.settings,
        name: state.settings.name.trim() || fresh.settings.name,
        hideAmounts: state.settings.hideAmounts,
        nepaliNumerals: state.settings.nepaliNumerals,
      },
      tombstones: state.tombstones,
    };
  }

  if (!state.settings.name && state.settingsUpdatedAt === undefined) {
    return { ...state, settings: { ...state.settings, name: DEFAULT_NAME } };
  }
  return state;
}

export function loadState(): FinState | null {
  if (typeof window === "undefined") return null;
  try {
    const text = window.localStorage.getItem(STORAGE_KEY);
    if (!text) return null;
    const parsed = parseState(JSON.parse(text));
    return parsed ? migrateLoaded(parsed) : null;
  } catch {
    return null;
  }
}

export function saveState(state: FinState): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function stateToJson(state: FinState): string {
  return JSON.stringify({ ...state, exportedAt: new Date().toISOString() }, null, 2);
}

function csvCell(value: string | number): string {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function stateToCsv(state: FinState): string {
  const accounts = new Map(state.accounts.map((a) => [a.id, a.name]));
  const categories = new Map(state.categories.map((c) => [c.id, c.name]));
  const rows: string[] = ["Date (BS),Date (Nepali),Type,Category,Account,To Account,Amount (NPR),Note"];
  const sorted = [...state.transactions].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.createdAt - b.createdAt));
  for (const tx of sorted) {
    const { y, m, d } = fromBsKey(tx.date);
    const nepali = `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}/${y}`;
    rows.push(
      [
        tx.date,
        nepali,
        tx.type,
        tx.categoryId ? categories.get(tx.categoryId) ?? "" : "",
        accounts.get(tx.accountId) ?? "",
        tx.toAccountId ? accounts.get(tx.toAccountId) ?? "" : "",
        tx.amount,
        tx.note,
      ]
        .map(csvCell)
        .join(","),
    );
  }
  return `\uFEFF${rows.join("\r\n")}`;
}

export function downloadFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function describeDate(key: string): string {
  return formatBsDayMonth(key);
}
