"use client";

import { MagnifyingGlass, Plus, Receipt, X } from "@phosphor-icons/react";
import { useMemo, useState } from "react";
import { PageHeader, PageSkeleton } from "@/components/page-header";
import { openQuickAdd } from "@/components/settings-provider";
import { TransactionRow } from "@/components/transaction-row";
import { Button, Card, ConfirmDialog, EmptyState, Segmented, inputClass } from "@/components/ui";
import { BS_MONTHS_EN, bsMonthKey, bsMonthKeyOf, formatBsDayMonth, fromBsKey, todayBs, weekdayName } from "@/lib/bs";
import { isAutoSaving } from "@/lib/autosave";
import { cn } from "@/lib/cn";
import { monthsWithTransactions, sortByDateDesc } from "@/lib/selectors";
import { useFin } from "@/lib/store";
import type { Transaction } from "@/lib/types";

type TypeFilter = "all" | "income" | "expense" | "transfer";

const TYPE_OPTIONS = [
  { value: "all" as const, label: "All" },
  { value: "expense" as const, label: "Expense" },
  { value: "income" as const, label: "Income" },
  { value: "transfer" as const, label: "Transfer" },
];

export default function TransactionsPage() {
  const { state, ready, fmt, deleteTransaction } = useFin();
  const today = todayBs();
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [monthFilter, setMonthFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [accountFilter, setAccountFilter] = useState<string>("all");
  const [deleting, setDeleting] = useState<Transaction | null>(null);
  const [showAuto, setShowAuto] = useState(false);

  const monthOptions = useMemo(() => {
    const keys = new Set(monthsWithTransactions(state.transactions));
    keys.add(bsMonthKeyOf(today.y, today.m));
    return [...keys].sort().reverse();
  }, [state.transactions, today.y, today.m]);

  const categoryNames = useMemo(() => new Map(state.categories.map((c) => [c.id, c.name])), [state.categories]);
  const accountNames = useMemo(() => new Map(state.accounts.map((a) => [a.id, a.name])), [state.accounts]);

  if (!ready) return <PageSkeleton />;

  const hasAny = state.transactions.length > 0;
  const needle = query.trim().toLowerCase();

  const autoCount = state.transactions.filter(isAutoSaving).length;
  const filtered = state.transactions.filter((tx) => {
    if (!showAuto && isAutoSaving(tx)) return false;
    if (typeFilter !== "transfer" && isAutoSaving(tx)) return false;
    if (typeFilter !== "all" && tx.type !== typeFilter) return false;
    if (monthFilter !== "all" && bsMonthKey(tx.date) !== monthFilter) return false;
    if (categoryFilter !== "all" && tx.categoryId !== categoryFilter) return false;
    if (accountFilter !== "all" && tx.accountId !== accountFilter && tx.toAccountId !== accountFilter) return false;
    if (needle) {
      const haystack = [
        tx.note,
        tx.categoryId ? categoryNames.get(tx.categoryId) ?? "" : "transfer",
        accountNames.get(tx.accountId) ?? "",
        tx.toAccountId ? accountNames.get(tx.toAccountId) ?? "" : "",
        tx.date,
        formatBsDayMonth(tx.date),
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(needle)) return false;
    }
    return true;
  });

  const sorted = sortByDateDesc(filtered);
  const groups: { date: string; items: Transaction[] }[] = [];
  for (const tx of sorted) {
    const last = groups[groups.length - 1];
    if (last && last.date === tx.date) last.items.push(tx);
    else groups.push({ date: tx.date, items: [tx] });
  }

  const sumIncome = filtered.reduce((s, t) => s + (t.type === "income" ? t.amount : 0), 0);
  const sumExpense = filtered.reduce((s, t) => s + (t.type === "expense" ? t.amount : 0), 0);

  const filtersActive =
    needle !== "" || typeFilter !== "all" || monthFilter !== "all" || categoryFilter !== "all" || accountFilter !== "all" || showAuto;

  const clearFilters = () => {
    setQuery("");
    setTypeFilter("all");
    setMonthFilter("all");
    setCategoryFilter("all");
    setAccountFilter("all");
    setShowAuto(false);
  };

  // The shell owns the one quick-add sheet; this page only asks it to open.
  const openNew = () => openQuickAdd(null);
  const openEdit = (tx: Transaction) => openQuickAdd(tx);

  const categoryOptions = state.categories.filter((c) => typeFilter === "all" || c.type === typeFilter);

  return (
    <div className="animate-fade">
      <PageHeader
        title="Activity"
        subtitle="Every income, expense and transfer you have recorded, dated in Bikram Sambat."
        actions={
          <div className="hidden sm:block">
            <Button onClick={openNew}>
              <Plus size={16} weight="bold" /> Add transaction
            </Button>
          </div>
        }
      />

      {!hasAny ? (
        <Card>
          <EmptyState
            icon={<Receipt size={22} />}
            title="No transactions yet"
            description="Add your first income or expense. It takes about ten seconds, and every date stays in Bikram Sambat."
            action={
              <Button onClick={openNew}>
                <Plus size={16} weight="bold" /> Add transaction
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <Card className="mb-4 p-4">
            <div className="grid grid-cols-2 gap-2.5 md:grid-cols-2 xl:grid-cols-[1.4fr_auto_1fr_1fr_1fr]">
              <div className="relative col-span-2 xl:col-span-1">
                <MagnifyingGlass size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search notes, categories, accounts…"
                  aria-label="Search transactions"
                  className={cn(inputClass, "pl-10")}
                />
              </div>
              <Segmented options={TYPE_OPTIONS} value={typeFilter} onChange={setTypeFilter} ariaLabel="Filter by type" className="col-span-2 w-full xl:col-span-1 xl:w-auto" />
              <select aria-label="Filter by month" value={monthFilter} onChange={(e) => setMonthFilter(e.target.value)} className={cn(inputClass, "col-span-1 px-3 xl:col-span-1")}>
                <option value="all">All months</option>
                {monthOptions.map((key) => {
                  const [y, m] = key.split("-").map(Number);
                  return (
                    <option key={key} value={key}>
                      {BS_MONTHS_EN[m - 1]} {y}
                    </option>
                  );
                })}
              </select>
              <select aria-label="Filter by category" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className={cn(inputClass, "col-span-1 px-3 xl:col-span-1")}>
                <option value="all">All categories</option>
                {categoryOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select aria-label="Filter by account" value={accountFilter} onChange={(e) => setAccountFilter(e.target.value)} className={cn(inputClass, "col-span-2 px-3 xl:col-span-1")}>
                <option value="all">All accounts</option>
                {state.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.vault ? `${a.name} (hidden)` : a.name}
                  </option>
                ))}
              </select>
            </div>

            {autoCount > 0 ? (
              <button
                type="button"
                onClick={() => setShowAuto((v) => !v)}
                aria-pressed={showAuto}
                className={cn(
                  "mt-3 inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition active:scale-[0.98]",
                  showAuto ? "border-brand bg-brand-soft text-brand-deep" : "border-line bg-surface text-ink-soft hover:border-line-strong hover:text-ink",
                )}
              >
                <span className={cn("relative h-4 w-7 rounded-full transition", showAuto ? "bg-brand" : "bg-line-strong")} aria-hidden="true">
                  <span className={cn("absolute top-0.5 h-3 w-3 rounded-full bg-white transition-transform", showAuto ? "translate-x-3.5" : "translate-x-0.5")} />
                </span>
                Show auto-saved transfers ({autoCount})
              </button>
            ) : null}

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-[13px]">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-ink-soft">
                <span>
                  <span className="tnum font-semibold text-ink">{filtered.length}</span> transaction{filtered.length === 1 ? "" : "s"}
                </span>
                <span>
                  In <span className="tnum font-semibold text-brand">{fmt(sumIncome)}</span>
                </span>
                <span>
                  Out <span className="tnum font-semibold text-expense">{fmt(sumExpense)}</span>
                </span>
                <span>
                  Net <span className={cn("tnum font-semibold", sumIncome - sumExpense >= 0 ? "text-brand" : "text-expense")}>{fmt(sumIncome - sumExpense, { sign: sumIncome - sumExpense > 0 })}</span>
                </span>
              </div>
              {filtersActive && groups.length > 0 ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-brand transition hover:bg-brand-soft"
                >
                  <X size={13} weight="bold" /> Clear filters
                </button>
              ) : null}
            </div>
          </Card>

          {groups.length === 0 ? (
            <Card>
              <EmptyState
                icon={<MagnifyingGlass size={22} />}
                title="No transactions match these filters"
                description="Try a different month, category or search term."
                action={
                  <Button variant="secondary" onClick={clearFilters}>
                    Clear filters
                  </Button>
                }
              />
            </Card>
          ) : (
            <div className="overflow-hidden rounded-[28px] border border-line bg-surface">
              {groups.map((group, groupIndex) => {
                const d = fromBsKey(group.date);
                return (
                  <section key={group.date} className={cn(groupIndex > 0 && "border-t border-line")}>
                    <div className="flex items-center gap-3 bg-surface-2/70 px-4 py-2.5">
                      <span className="font-display text-[30px] leading-none font-semibold text-ink">{d.d}</span>
                      <span className="min-w-0">
                        <span className="block text-[13px] leading-tight font-semibold text-ink">
                          {BS_MONTHS_EN[d.m - 1]} {d.y}
                        </span>
                        <span className="mt-0.5 block text-[11px] text-muted">{weekdayName(d)}</span>
                      </span>
                      <span className="tnum ml-auto text-xs text-muted">
                        {group.items.length} {group.items.length === 1 ? "entry" : "entries"}
                      </span>
                    </div>
                    <div className="divide-y divide-line/70 px-1.5 py-1">
                      {group.items.map((tx) => (
                        <TransactionRow
                          key={tx.id}
                          tx={tx}
                          showActions
                          hideDate
                          onEdit={openEdit}
                          onDelete={(t) => setDeleting(t)}
                        />
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) {
            deleteTransaction(deleting.id);
            setDeleting(null);
          }
        }}
        title="Delete this transaction?"
        description={
          deleting
            ? `${formatBsDayMonth(deleting.date)}, ${deleting.type === "transfer" ? "Transfer" : (categoryNames.get(deleting.categoryId ?? "") ?? "Transaction")}, ${fmt(deleting.amount)}. Account balances will be recalculated.`
            : ""
        }
        confirmLabel="Delete transaction"
      />
    </div>
  );
}
