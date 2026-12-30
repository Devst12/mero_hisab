"use client";

// Dialog forms copy their values into local state when they open; that sync-on-open is intentional.
/* eslint-disable react-hooks/set-state-in-effect */

import { PencilSimple, Plus, Target, Trash } from "@phosphor-icons/react";
import { useEffect, useState, type FormEvent } from "react";
import { CategoryIcon } from "@/components/category-icon";
import { MonthNavigator } from "@/components/month-nav";
import { PageHeader, PageSkeleton } from "@/components/page-header";
import { useToast } from "@/components/toast";
import { Button, Card, CardHeader, EmptyState, Field, IconButton, Modal, ProgressBar, inputClass } from "@/components/ui";
import { BS_MONTHS_EN, bsMonthKeyOf, formatBsMonth, todayBs } from "@/lib/bs";
import { cn } from "@/lib/cn";
import { formatNpr, formatPercent, parseAmount } from "@/lib/format";
import { spendingByCategory } from "@/lib/selectors";
import { useFin } from "@/lib/store";
import type { Category } from "@/lib/types";

export default function BudgetsPage() {
  const { state, ready, fmt, updateCategory } = useFin();
  const { toast } = useToast();
  const today = todayBs();
  const [ym, setYm] = useState<{ y: number; m: number }>(() => ({ y: today.y, m: today.m }));
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setAmount(editing?.budget ? String(editing.budget) : "");
  }, [open, editing]);

  if (!ready) return <PageSkeleton />;

  const monthKey = bsMonthKeyOf(ym.y, ym.m);
  const spend = spendingByCategory(state.transactions, monthKey);
  const expenseCategories = state.categories.filter((c) => c.type === "expense");
  const budgeted = expenseCategories.filter((c) => c.budget !== null && c.budget > 0);
  const unbudgeted = expenseCategories.filter((c) => c.budget === null || c.budget <= 0);

  const totalBudget = budgeted.reduce((s, c) => s + (c.budget ?? 0), 0);
  const totalSpent = budgeted.reduce((s, c) => s + (spend.get(c.id) ?? 0), 0);
  const totalLeft = totalBudget - totalSpent;
  const unbudgetedSpent = unbudgeted.reduce((s, c) => s + (spend.get(c.id) ?? 0), 0);

  const openNew = (category?: Category) => {
    setEditing(category ?? null);
    setOpen(true);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = parseAmount(amount);
    if (parsed === null) {
      setError("Enter a monthly budget greater than zero.");
      return;
    }
    if (!editing) {
      setError("Pick a category first.");
      return;
    }
    updateCategory(editing.id, { budget: parsed });
    toast(`Budget for ${editing.name} set to ${formatNpr(parsed)}`);
    setOpen(false);
  };

  const removeBudget = () => {
    if (!editing) return;
    updateCategory(editing.id, { budget: null });
    toast(`Budget removed from ${editing.name}`, "info");
    setOpen(false);
  };

  return (
    <div className="animate-fade">
      <PageHeader
        title="Budgets"
        subtitle="A monthly limit for each expense category, in Nepali rupees. Limits repeat every BS month — switch months to compare."
        actions={
          <>
            <MonthNavigator y={ym.y} m={ym.m} onChange={(y, m) => setYm({ y, m })} />
            <Button onClick={() => openNew(unbudgeted[0])} disabled={unbudgeted.length === 0}>
              <Plus size={16} weight="bold" /> Add budget
            </Button>
          </>
        }
      />

      <Card className="mb-5 p-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[13px] font-medium text-ink-soft">Budgeted spending · {formatBsMonth(ym.y, ym.m)}</p>
            <p className="tnum font-display mt-1 text-[38px] leading-none font-semibold tracking-tight text-ink">
              {fmt(totalSpent)} <span className="text-[17px] font-normal text-muted">of {fmt(totalBudget)}</span>
            </p>
          </div>
          <div className="text-right">
            <p className={cn("tnum text-sm font-semibold", totalLeft < 0 ? "text-expense" : "text-brand")}>
              {totalLeft < 0 ? `Over by ${fmt(-totalLeft)}` : `${fmt(totalLeft)} left`}
            </p>
            <p className="mt-0.5 text-xs text-muted">
              {totalBudget > 0 ? `${formatPercent(totalSpent / totalBudget)} of budget used` : "No budgets set"}
            </p>
          </div>
        </div>
        <ProgressBar className="mt-4 h-2.5" value={totalSpent} max={Math.max(totalBudget, 1)} label="Total budget used" />
        {unbudgetedSpent > 0 ? (
          <p className="mt-3 text-xs text-muted">
            A further <span className="tnum font-medium text-ink-soft">{fmt(unbudgetedSpent)}</span> was spent in categories without a budget this month.
          </p>
        ) : null}
      </Card>

      <Card>
        <CardHeader title="Category budgets" subtitle={`${budgeted.length} categor${budgeted.length === 1 ? "y" : "ies"} with a monthly limit`} />
        {budgeted.length === 0 ? (
          <EmptyState
            icon={<Target size={22} />}
            title="No budgets yet"
            description="Set a monthly limit for the categories you want to keep an eye on — groceries, dining, transport, rent."
            action={
              unbudgeted.length > 0 ? (
                <Button onClick={() => openNew(unbudgeted[0])}>
                  <Plus size={16} weight="bold" /> Set your first budget
                </Button>
              ) : undefined
            }
          />
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {budgeted.map((c) => {
              const budget = c.budget ?? 0;
              const spent = spend.get(c.id) ?? 0;
              const left = budget - spent;
              const over = left < 0;
              return (
                <li key={c.id} className="relative flex flex-col gap-2.5 px-5 py-4 sm:flex-row sm:items-center sm:gap-5">
                  <div className="flex min-w-0 flex-1 items-center gap-3 pr-20 sm:pr-0">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full" style={{ background: `${c.color}16`, color: c.color }}>
                      <CategoryIcon name={c.icon} size={18} weight="fill" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">{c.name}</p>
                      <p className={cn("tnum mt-0.5 text-xs", over ? "font-medium text-expense" : "text-muted")}>
                        {over ? `Over by ${fmt(-left)}` : `${fmt(left)} left`}, {formatPercent(spent / budget)} used
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-1 flex-col gap-1.5 sm:max-w-xs">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className={cn("tnum font-semibold", over ? "text-expense" : "text-ink")}>{fmt(spent)}</span>
                      <span className="tnum text-muted">of {formatNpr(budget)}</span>
                    </div>
                    <ProgressBar value={spent} max={budget} color={c.color} label={`${c.name} budget`} />
                  </div>
                  <div className="absolute right-2 top-3 flex shrink-0 gap-0.5 sm:static">
                    <IconButton label={`Edit ${c.name} budget`} onClick={() => openNew(c)}>
                      <PencilSimple size={16} />
                    </IconButton>
                    <IconButton
                      label={`Remove ${c.name} budget`}
                      tone="danger"
                      onClick={() => {
                        updateCategory(c.id, { budget: null });
                        toast(`Budget removed from ${c.name}`, "info");
                      }}
                    >
                      <Trash size={16} />
                    </IconButton>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {unbudgeted.length > 0 ? (
        <Card className="mt-4 p-5">
          <h3 className="text-[15px] font-semibold tracking-tight text-ink">Without a budget</h3>
          <p className="mt-0.5 text-[13px] text-ink-soft">Give any of these a monthly limit.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {unbudgeted.map((c) => {
              const spent = spend.get(c.id) ?? 0;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => openNew(c)}
                  className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-[13px] text-ink-soft transition hover:border-line-strong hover:text-ink active:scale-[0.98]"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg" style={{ background: `${c.color}16`, color: c.color }}>
                    <CategoryIcon name={c.icon} size={13} weight="fill" />
                  </span>
                  {c.name}
                  {spent > 0 ? <span className="tnum text-xs text-muted">· {fmt(spent)} spent</span> : null}
                  <Plus size={14} weight="bold" className="text-brand" />
                </button>
              );
            })}
          </div>
        </Card>
      ) : null}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing?.budget ? `Edit ${editing.name} budget` : editing ? `Set ${editing.name} budget` : "Add budget"}
        description={`Monthly limit applied to every BS month, including ${BS_MONTHS_EN[ym.m - 1]} ${ym.y}.`}
        size="sm"
        footer={
          <>
            {editing?.budget ? (
              <Button variant="dangerGhost" onClick={removeBudget} className="mr-auto">
                Remove budget
              </Button>
            ) : null}
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="budget-form" disabled={!editing}>
              Save budget
            </Button>
          </>
        }
      >
        <form id="budget-form" onSubmit={submit} className="flex flex-col gap-4" noValidate>
          {editing ? (
            <div className="flex items-center gap-3 rounded-xl border border-line bg-surface-2 px-3 py-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: `${editing.color}16`, color: editing.color }}>
                <CategoryIcon name={editing.icon} size={17} weight="fill" />
              </span>
              <div>
                <p className="text-sm font-medium text-ink">{editing.name}</p>
                <p className="text-xs text-muted">Spent this month: {fmt(spend.get(editing.id) ?? 0)}</p>
              </div>
            </div>
          ) : (
            <Field label="Category" htmlFor="budget-category">
              <select
                id="budget-category"
                value=""
                onChange={(e) => setEditing(state.categories.find((c) => c.id === e.target.value) ?? null)}
                className={inputClass}
              >
                <option value="">Choose a category…</option>
                {unbudgeted.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label="Monthly budget (NPR)" htmlFor="budget-amount" error={error} hint="You can change or remove it at any time.">
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-muted">Rs.</span>
              <input
                id="budget-amount"
                data-autofocus
                inputMode="decimal"
                autoComplete="off"
                placeholder="0"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  if (error) setError(null);
                }}
                className={cn(inputClass, "tnum h-11 pl-10 text-base font-semibold", error && "border-expense")}
              />
            </div>
          </Field>
        </form>
      </Modal>
    </div>
  );
}
