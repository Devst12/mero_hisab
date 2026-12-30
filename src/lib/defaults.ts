import type { Account, Category, FinState } from "./types";

export function newId(prefix: string): string {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${random}`;
}

export function defaultAccounts(): Account[] {
  return [
    { id: "acc_cash", name: "Cash", type: "cash", openingBalance: 0, color: "#1B5E4F" },
    { id: "acc_nabil", name: "Nabil Bank", type: "bank", openingBalance: 0, color: "#2F4F8F" },
    { id: "acc_esewa", name: "eSewa", type: "wallet", openingBalance: 0, color: "#3F7A4A" },
    { id: "acc_khalti", name: "Khalti", type: "wallet", openingBalance: 0, color: "#7A3E78" },
  ];
}

export function defaultCategories(): Category[] {
  return [
    // Expenses
    { id: "cat_groceries", name: "Groceries", type: "expense", color: "#1B5E4F", icon: "basket", budget: 12000 },
    { id: "cat_dining", name: "Dining & momo", type: "expense", color: "#C92A3E", icon: "fork", budget: 5000 },
    { id: "cat_rent", name: "Rent", type: "expense", color: "#2F4F8F", icon: "house", budget: 15000 },
    { id: "cat_transport", name: "Transport", type: "expense", color: "#D99212", icon: "bus", budget: 4000 },
    { id: "cat_electricity", name: "Electricity", type: "expense", color: "#9A5B2E", icon: "bulb", budget: 2500 },
    { id: "cat_internet", name: "Internet & phone", type: "expense", color: "#2C7A8C", icon: "wifi", budget: 2200 },
    { id: "cat_education", name: "Education", type: "expense", color: "#7A3E78", icon: "cap", budget: 5000 },
    { id: "cat_health", name: "Health", type: "expense", color: "#A64D6E", icon: "heart", budget: 3000 },
    { id: "cat_shopping", name: "Shopping", type: "expense", color: "#3F7A4A", icon: "shirt", budget: 4000 },
    { id: "cat_festival", name: "Festival & gifts", type: "expense", color: "#D99212", icon: "gift", budget: 3000 },
    { id: "cat_family", name: "Family & remittance", type: "expense", color: "#4B5A55", icon: "users", budget: 5000 },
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

/** A brand-new, empty ledger. Hisab never seeds fake transactions. */
export function emptyState(): FinState {
  return {
    version: 1,
    accounts: defaultAccounts(),
    categories: defaultCategories(),
    transactions: [],
    goals: [],
    settings: { name: "", hideAmounts: false, nepaliNumerals: false },
    tombstones: {},
  };
}
