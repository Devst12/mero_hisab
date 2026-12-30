"use client";

import { Activity, ArrowCircleUp, ArrowDownLeft, ArrowUpRight, CaretRight, Eye, EyeSlash, GearSix, Plus, Receipt, Target } from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Donut } from "@/components/charts";
import { InstallBanner } from "@/components/install-banner";
import { MonthNavigator } from "@/components/month-nav";
import { PageSkeleton } from "@/components/page-header";
import { openQuickAdd, requestEdit } from "@/components/settings-provider";
import { TransactionRow } from "@/components/transaction-row";
import { Button, EmptyState, ProgressBar } from "@/components/ui";
import { autoSavedOn, dailySourceAccount, spendableAccounts } from "@/lib/autosave";
import {
  BS_MONTHS_EN,
  bsMonthKeyOf,
  formatBs,
  formatBsNepali,
  todayBs,
  toBsKey,
  weekdayName,
} from "@/lib/bs";
import { cn } from "@/lib/cn";
import { formatPercent } from "@/lib/format";
import { workoutsThisWeek } from "@/lib/fitness";
import { accountBalance, categoryById, monthTotals, savedBalance, sortByDateDesc, spendingByCategory, totalBalance } from "@/lib/selectors";
import { useFin } from "@/lib/store";
import type { Transaction } from "@/lib/types";


export default function DashboardPage() {
  const { state, ready, fmt, fmtShort } = useFin();
  const today = todayBs();
  const [ym, setYm] = useState<{ y: number; m: number }>(() => ({ y: today.y, m: today.m }));
  const [showSave, setShowSave] = useState(true);

  // The installed app's "Add" shortcut opens /?add=1.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("add") !== "1") return;
    window.history.replaceState(null, "", "/");
    openQuickAdd(null);
  }, []);

  if (!ready) return <PageSkeleton />;

  const monthKey = bsMonthKeyOf(ym.y, ym.m);
  const monthName = BS_MONTHS_EN[ym.m - 1];
  const totals = monthTotals(state.transactions, monthKey);
  const total = totalBalance(state);
  const savedTotal = savedBalance(state);
  const todayKey = toBsKey(today);
  const savedToday = autoSavedOn(state, todayKey);
  const dailySource = dailySourceAccount(state);
  const dailySourceBalance = dailySource ? accountBalance(dailySource, state.transactions) : 0;
  const autoSave = state.settings.autoSave;
  const spendableCount = spendableAccounts(state).length;
  const spend = spendingByCategory(state.transactions, monthKey);
  const isEmpty = state.transactions.length === 0 && state.goals.length === 0;

  // Both add and edit are handled by the sheet owned by the shell, so only one sheet is ever mounted.
  const openNew = () => {
    openQuickAdd(null);
  };
  const openEdit = (tx: Transaction) => {
    requestEdit(tx);
  };

  const greeting = state.settings.name.trim() ? `Namaste, ${state.settings.name.trim()}` : "Namaste";
  const dateLine = state.settings.nepaliNumerals ? (
    <span className="np" lang="ne">
      {weekdayName(today, true)}, {formatBsNepali(today)}
    </span>
  ) : (
    <>
      {weekdayName(today)}, {formatBs(today)}
    </>
  );

  const sortedSpend = [...spend.entries()]
    .map(([id, value]) => {
      const c = categoryById(state.categories, id);
      return { label: c?.name ?? "Other", value, color: c?.color ?? "#4B5A55" };
    })
    .sort((a, b) => b.value - a.value);
  const donutData =
    sortedSpend.length > 6
      ? [...sortedSpend.slice(0, 5), { label: "Others", value: sortedSpend.slice(5).reduce((s, d) => s + d.value, 0), color: "#9AA79F" }]
      : sortedSpend;

  const budgets = state.categories
    .filter((c) => c.type === "expense" && c.budget !== null && c.budget > 0)
    .map((c) => ({ category: c, spent: spend.get(c.id) ?? 0 }))
    .sort((a, b) => b.spent / (b.category.budget ?? 1) - a.spent / (a.category.budget ?? 1))
    .slice(0, 3);

  const recent = sortByDateDesc(state.transactions).slice(0, 5);
  const monthLabel = `${monthName} ${ym.y}`;

  return (
    <div className="animate-fade">
      <div className="mb-4 flex items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-[34px] leading-none font-semibold text-ink sm:text-[42px]">{greeting}</h1>
          <p className="mt-1.5 text-sm text-ink-soft">{dateLine}</p>
        </div>
        <div className="hidden sm:block">
          <Button onClick={openNew}>
            <Plus size={17} weight="bold" /> Add transaction
          </Button>
        </div>
      </div>

      {/* Calendar-leaf hero: today's BS date and the balance in one place. */}
      <section className="relative overflow-hidden rounded-[32px] bg-sidebar text-cream" aria-label="Today and total balance">
        <div className="patro-edge h-[11px] w-full" aria-hidden="true" />
        <div className="px-5 pt-3 pb-5 sm:px-7 sm:pt-4 sm:pb-6">
          <div className="flex items-end gap-4">
            <span className="font-display text-[78px] leading-[0.76] font-semibold tracking-tight sm:text-[94px]">{today.d}</span>
            <span className="pb-1">
              <span className="font-display block text-[25px] leading-none font-semibold sm:text-[29px]">
                {monthName} {today.y}
              </span>
              <span className="mt-1.5 block text-[13px] text-cream/65">{weekdayName(today)}</span>
              <span className="np mt-0.5 block text-[12px] text-cream/45" lang="ne">
                {formatBsNepali(today)}
              </span>
            </span>
          </div>

          <div className="mt-5 border-t border-white/10 pt-4">
            <p className="text-xs text-cream/55">Available to spend · {spendableCount} account{spendableCount === 1 ? "" : "s"}</p>
            <div className="mt-1 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
              <p className="tnum font-display text-[42px] leading-none font-semibold tracking-tight sm:text-[50px]">{fmt(total)}</p>
              <div className="flex gap-4 pb-0.5 text-sm">
                <span className="inline-flex items-center gap-1.5 text-cream/70">
                  <ArrowDownLeft size={15} weight="bold" className="text-[#8fd6bd]" />
                  In <span className="tnum font-semibold text-[#8fd6bd]">{fmt(totals.income)}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-cream/70">
                  <ArrowUpRight size={15} weight="bold" className="text-[#ff9aa5]" />
                  Out <span className="tnum font-semibold text-[#ff9aa5]">{fmt(totals.expense)}</span>
                </span>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <MonthNavigator y={ym.y} m={ym.m} onChange={(y, m) => setYm({ y, m })} tone="dark" />
              <Link href="/reports" className="inline-flex items-center gap-0.5 text-xs font-semibold text-cream/65 transition hover:text-cream">
                See report <CaretRight size={12} weight="bold" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="mt-4 flex flex-col gap-3 rounded-[26px] border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5" aria-label="Fitness and money overview">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand"><Activity size={22} /></span>
          <div className="min-w-0">
            <h2 className="font-display text-xl font-semibold leading-tight text-ink">Fitness + money</h2>
            <p className="mt-0.5 text-sm text-ink-soft">{workoutsThisWeek(state.fitnessSessions ?? [], todayKey).length} of {state.fitnessSettings.weeklyTarget} workouts this week · {fmt(state.fitnessSettings.rewardAmount)} milestone reward</p>
          </div>
        </div>
        <Link href="/fitness" className="inline-flex min-h-11 items-center justify-center rounded-full bg-brand-soft px-5 text-sm font-semibold text-brand-deep">Open fitness</Link>
      </section>

      {isEmpty ? (
        <>
          <section className="mt-4 rounded-[28px] border border-line bg-surface p-5 sm:p-6">
            <h2 className="font-display text-[32px] leading-none font-semibold text-ink">Add your first expense</h2>
            <p className="mt-2 max-w-[46ch] text-sm leading-relaxed text-ink-soft">
              Amount, category, done. A slice of every spend is set aside in your hidden Save account automatically.
            </p>
            <Button size="lg" className="mt-5 w-full sm:w-auto" onClick={openNew}>
              <Plus size={18} weight="bold" /> Add expense
            </Button>
          </section>
          <SaveCard
            savedTotal={savedTotal}
            savedToday={savedToday}
            autoSave={autoSave}
            dailySourceName={dailySource?.name ?? "Cash"}
            dailySourceBalance={dailySourceBalance}
            show={showSave}
            onToggle={() => setShowSave((v) => !v)}
            fmt={fmt}
          />
          <div className="mt-4">
            <InstallBanner />
          </div>
        </>
      ) : (
        <>
          <SaveCard
            savedTotal={savedTotal}
            savedToday={savedToday}
            autoSave={autoSave}
            dailySourceName={dailySource?.name ?? "Cash"}
            dailySourceBalance={dailySourceBalance}
            show={showSave}
            onToggle={() => setShowSave((v) => !v)}
            fmt={fmt}
          />

          <div className="mt-3">
            <InstallBanner />
          </div>

          <section className="mt-4" aria-label={`${monthLabel} summary`}>
            <div className="mb-2.5 flex items-baseline justify-between gap-3">
              <h2 className="font-display text-[26px] leading-none font-semibold text-ink">This month</h2>
              <span className="text-xs font-medium text-muted">{monthLabel}</span>
            </div>
            <div className="grid grid-cols-3 divide-x divide-line rounded-[24px] border border-line bg-surface py-3.5">
              <div className="min-w-0 px-3 sm:px-4">
                <p className="text-[11px] font-medium text-muted">Money in</p>
                <p className="tnum font-display mt-1 text-[clamp(16px,4.6vw,25px)] leading-none font-semibold text-brand">{fmt(totals.income)}</p>
              </div>
              <div className="min-w-0 px-3 sm:px-4">
                <p className="text-[11px] font-medium text-muted">Money out</p>
                <p className="tnum font-display mt-1 text-[clamp(16px,4.6vw,25px)] leading-none font-semibold text-expense">{fmt(totals.expense)}</p>
              </div>
              <div className="min-w-0 px-3 sm:px-4">
                <p className="text-[11px] font-medium text-muted">{totals.net < 0 ? "Shortfall" : "Saved"}</p>
                <p
                  className={cn(
                    "tnum font-display mt-1 text-[clamp(16px,4.6vw,25px)] leading-none font-semibold",
                    totals.net < 0 ? "text-expense" : "text-ink",
                  )}
                >
                  {fmt(totals.net, { sign: totals.net > 0 })}
                </p>
              </div>
            </div>
          </section>

          <section className="mt-7" aria-label="Spending by category">
            <div className="mb-2.5 flex items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-[26px] leading-none font-semibold text-ink">Where it went</h2>
                <p className="mt-1 text-xs text-muted">
                  {monthLabel}, {fmt(totals.expense)} spent
                </p>
              </div>
              <Link href="/reports" className="shrink-0 text-[13px] font-semibold text-brand">
                Full report
              </Link>
            </div>
            <div className="rounded-[28px] border border-line bg-surface p-4 sm:p-5">
              {sortedSpend.length === 0 ? (
                <EmptyState
                  className="py-6"
                  icon={<Target size={22} />}
                  title="Nothing spent yet"
                  description="Add an expense and the category breakdown appears here."
                />
              ) : (
                <div className="flex flex-col items-center gap-4 sm:flex-row sm:gap-7">
                  <Donut
                    data={donutData}
                    size={136}
                    thickness={17}
                    masked={state.settings.hideAmounts}
                    centerLabel="Spent"
                    centerValue={fmtShort(totals.expense)}
                  />
                  <ul className="flex w-full min-w-0 flex-1 flex-col gap-2.5">
                    {donutData.map((d) => (
                      <li key={d.label} className="flex items-center gap-2.5 text-sm">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: d.color }} />
                        <span className="min-w-0 flex-1 truncate text-ink-soft">{d.label}</span>
                        <span className="tnum font-display shrink-0 text-[18px] leading-none font-semibold text-ink">{fmt(d.value)}</span>
                        <span className="tnum w-9 shrink-0 text-right text-xs text-muted">
                          {totals.expense > 0 ? formatPercent(d.value / totals.expense) : "0%"}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>

          <div className="mt-7 grid gap-7 lg:grid-cols-2 lg:gap-6">
            <section aria-label="Budgets">
              <div className="mb-2.5 flex items-baseline justify-between gap-3">
                <h2 className="font-display text-[26px] leading-none font-semibold text-ink">Budgets</h2>
                <Link href="/budgets" className="text-[13px] font-semibold text-brand">
                  Manage
                </Link>
              </div>
              <div className="rounded-[28px] border border-line bg-surface p-4 sm:p-5">
                {budgets.length === 0 ? (
                  <p className="text-sm leading-relaxed text-ink-soft">
                    No budgets set yet.{" "}
                    <Link href="/budgets" className="font-semibold text-brand underline underline-offset-2">
                      Set your first monthly budget
                    </Link>
                    .
                  </p>
                ) : (
                  <div className="flex flex-col gap-4">
                    {budgets.map(({ category, spent }) => {
                      const budget = category.budget ?? 0;
                      const ratio = budget > 0 ? spent / budget : 0;
                      const over = spent > budget;
                      return (
                        <div key={category.id}>
                          <div className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
                            <span className="truncate font-semibold text-ink">{category.name}</span>
                            <span className={cn("tnum shrink-0 text-xs", over ? "font-semibold text-expense" : "text-ink-soft")}>
                              {fmt(spent)} <span className="text-muted">of {fmtShort(budget)}</span>
                            </span>
                          </div>
                          <ProgressBar value={spent} max={budget} color={category.color} label={`${category.name} budget`} />
                          <p className="mt-1 text-[11px] text-muted">
                            {over ? `Over by ${fmt(spent - budget)}` : `${formatPercent(ratio)} used, ${fmt(budget - spent)} left`}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>

            <section aria-label="Savings goals">
              <div className="mb-2.5 flex items-baseline justify-between gap-3">
                <h2 className="font-display text-[26px] leading-none font-semibold text-ink">Savings goals</h2>
                <Link href="/goals" className="text-[13px] font-semibold text-brand">
                  All goals
                </Link>
              </div>
              {state.goals.length === 0 ? (
                <div className="rounded-[28px] border border-line bg-surface p-4 sm:p-5">
                  <p className="text-sm leading-relaxed text-ink-soft">Nothing saved toward a goal yet.</p>
                  <Link href="/goals" className="mt-2 inline-block text-sm font-semibold text-brand underline underline-offset-2">
                    Create a savings goal
                  </Link>
                </div>
              ) : (
                <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
                  {state.goals.map((g) => {
                    const ratio = g.target > 0 ? g.saved / g.target : 0;
                    return (
                      <Link
                        key={g.id}
                        href="/goals"
                        className="flex min-w-[220px] snap-start flex-col rounded-[26px] border border-line p-4 transition active:scale-[0.99]"
                        style={{ backgroundColor: `${g.color}12` }}
                      >
                        <span className="flex items-center gap-2">
                          <span className="flex h-8 w-8 items-center justify-center rounded-full" style={{ background: `${g.color}22`, color: g.color }}>
                            <span className="font-display text-[18px] leading-none font-semibold">{g.name.slice(0, 1).toUpperCase()}</span>
                          </span>
                          <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">{g.name}</span>
                          <span className="tnum text-xs font-semibold" style={{ color: g.color }}>
                            {formatPercent(ratio)}
                          </span>
                        </span>
                        <span className="tnum font-display mt-3 block text-[25px] leading-none font-semibold text-ink">{fmt(g.saved)}</span>
                        <span className="mt-1 block text-xs text-ink-soft">of {fmtShort(g.target)}</span>
                        <ProgressBar className="mt-3" value={g.saved} max={g.target} color={g.color} label={`${g.name} goal`} />
                      </Link>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          <section className="mt-7" aria-label="Recent transactions">
            <div className="mb-2.5 flex items-baseline justify-between gap-3">
              <h2 className="font-display text-[26px] leading-none font-semibold text-ink">Recent</h2>
              <Link href="/transactions" className="text-[13px] font-semibold text-brand">
                View all
              </Link>
            </div>
            {recent.length === 0 ? (
              <div className="rounded-[28px] border border-line bg-surface">
                <EmptyState
                  icon={<Receipt size={22} />}
                  title="No transactions yet"
                  description="Add your first income or expense to see it here."
                  action={
                    <Button onClick={openNew}>
                      <Plus size={16} weight="bold" /> Add transaction
                    </Button>
                  }
                />
              </div>
            ) : (
              <div className="divide-y divide-line/70 rounded-[28px] border border-line bg-surface px-1.5 py-1.5">
                {recent.map((tx) => (
                  <TransactionRow key={tx.id} tx={tx} onEdit={openEdit} hideDate />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}


function SaveCard({
  savedTotal,
  savedToday,
  autoSave,
  dailySourceName,
  dailySourceBalance,
  show,
  onToggle,
  fmt,
}: {
  savedTotal: number;
  savedToday: number;
  autoSave: ReturnType<typeof useFin>["state"]["settings"]["autoSave"];
  dailySourceName: string;
  dailySourceBalance: number;
  show: boolean;
  onToggle: () => void;
  fmt: ReturnType<typeof useFin>["fmt"];
}) {
  void dailySourceBalance;
  const rules: string[] = [];
  if (autoSave.enabled) {
    if (autoSave.dailyAmount > 0) rules.push(`${fmt(autoSave.dailyAmount)} a day`);
    if (autoSave.percent > 0) rules.push(`${autoSave.percent}% of each expense`);
    if (autoSave.roundUp) rules.push("round-up to Rs. 10");
  }
  const ruleText = !autoSave.enabled ? "Auto-save is off" : rules.length > 0 ? rules.join(" · ") : "No rules set";

  return (
    <section className="mt-4" aria-label="Hidden saving account">
      <div className="rounded-[28px] border border-line bg-surface p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-marigold-soft text-[#8a5a05]">
              <ArrowCircleUp size={22} weight="duotone" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">Hidden Save account</p>
              <p className="mt-0.5 text-xs text-muted">
                {savedToday > 0 ? `${fmt(savedToday)} saved today` : autoSave.enabled ? "Nothing saved yet today" : "Off"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onToggle}
            aria-pressed={show}
            aria-label={show ? "Hide Save balance" : "Show Save balance"}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-soft transition hover:bg-ink/[0.06] hover:text-ink"
          >
            {show ? <EyeSlash size={19} /> : <Eye size={19} />}
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
          <p className="tnum font-display text-[34px] leading-none font-semibold tracking-tight text-ink">
            {show ? fmt(savedTotal) : "Rs. •••••"}
          </p>
          <span className="rounded-full bg-surface-2 px-3 py-1 text-[11px] font-medium text-ink-soft">{ruleText}</span>
        </div>

        <div className="mt-3 flex items-center justify-between gap-3 text-[12px]">
          <span className="text-muted">
            {autoSave.enabled ? (autoSave.dailyAmount > 0 ? `Daily ${fmt(autoSave.dailyAmount)} from ${dailySourceName}` : "From every expense") : "Turn on in Settings"}
          </span>
          <Link href="/settings#auto-save" className="inline-flex items-center gap-1 font-semibold text-brand">
            <GearSix size={14} /> Auto-save
          </Link>
        </div>
      </div>
    </section>
  );
}
