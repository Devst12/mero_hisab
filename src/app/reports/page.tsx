"use client";

import { ArrowDownLeft, ArrowUpRight, ChartBar, Sparkle } from "@phosphor-icons/react";
import { useState } from "react";
import { Donut, MonthlyBars } from "@/components/charts";
import { MonthNavigator } from "@/components/month-nav";
import { PageHeader, PageSkeleton } from "@/components/page-header";
import { Card, CardHeader, EmptyState, Segmented } from "@/components/ui";
import { BS_MONTHS_EN, bsMonthKeyOf, formatBsMonth, lastBsMonths, todayBs } from "@/lib/bs";
import { cn } from "@/lib/cn";
import { formatPercent } from "@/lib/format";
import { categoryById, monthTotals, spendingByCategory } from "@/lib/selectors";
import { useFin } from "@/lib/store";

const RANGE_OPTIONS = [
  { value: "6" as const, label: "6 months" },
  { value: "12" as const, label: "12 months" },
];

export default function ReportsPage() {
  const { state, ready, fmt, fmtShort } = useFin();
  const today = todayBs();
  const [ym, setYm] = useState<{ y: number; m: number }>(() => ({ y: today.y, m: today.m }));
  const [range, setRange] = useState<"6" | "12">("6");

  if (!ready) return <PageSkeleton />;

  const months = lastBsMonths(ym.y, ym.m, Number(range));
  const rows = months.map((m) => {
    const t = monthTotals(state.transactions, m.key);
    return { ...m, ...t };
  });

  const totalIncome = rows.reduce((s, r) => s + r.income, 0);
  const totalExpense = rows.reduce((s, r) => s + r.expense, 0);
  const net = totalIncome - totalExpense;
  const savingsRate = totalIncome > 0 ? net / totalIncome : null;
  const hasData = rows.some((r) => r.count > 0);

  const anchorKey = bsMonthKeyOf(ym.y, ym.m);
  const anchorTotals = monthTotals(state.transactions, anchorKey);
  const spend = spendingByCategory(state.transactions, anchorKey);
  const sortedSpend = [...spend.entries()]
    .map(([id, value]) => {
      const c = categoryById(state.categories, id);
      return { label: c?.name ?? "Other", value, color: c?.color ?? "#4B5563" };
    })
    .sort((a, b) => b.value - a.value);
  const donutData =
    sortedSpend.length > 6
      ? [...sortedSpend.slice(0, 5), { label: "Others", value: sortedSpend.slice(5).reduce((s, d) => s + d.value, 0), color: "#9AA79F" }]
      : sortedSpend;

  const chartData = rows.map((r) => ({ label: BS_MONTHS_EN[r.m - 1].slice(0, 3), sub: String(r.y), income: r.income, expense: r.expense }));

  return (
    <div className="animate-fade">
      <PageHeader
        title="Reports"
        subtitle="Income, spending and savings across BS months — no spreadsheet needed."
        actions={
          <>
            <Segmented options={RANGE_OPTIONS} value={range} onChange={setRange} ariaLabel="Report range" />
            <MonthNavigator y={ym.y} m={ym.m} onChange={(y, m) => setYm({ y, m })} />
          </>
        }
      />

      {!hasData ? (
        <Card>
          <EmptyState
            icon={<ChartBar size={22} />}
            title="Nothing to report yet"
            description="Once you record a few income and expense transactions, monthly trends and category breakdowns appear here."
          />
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4 xl:gap-4">
            {[
              { label: `Income, last ${range} months`, value: fmt(totalIncome), icon: <ArrowDownLeft size={17} weight="bold" />, tone: "brand" as const, hint: `Avg ${fmtShort(totalIncome / Math.max(rows.length, 1))} per month` },
              { label: `Spending, last ${range} months`, value: fmt(totalExpense), icon: <ArrowUpRight size={17} weight="bold" />, tone: "expense" as const, hint: `Avg ${fmtShort(totalExpense / Math.max(rows.length, 1))} per month` },
              { label: "Net saved", value: fmt(net, { sign: net > 0 }), icon: <Sparkle size={17} />, tone: net < 0 ? ("expense" as const) : ("brand" as const), hint: net >= 0 ? "Income minus spending" : "You spent more than you earned" },
              { label: "Savings rate", value: savingsRate === null ? "—" : formatPercent(savingsRate), icon: <ChartBar size={17} />, tone: "ink" as const, hint: "Share of income kept over the period" },
            ].map((card) => (
              <Card key={card.label} className="p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs leading-snug font-medium text-ink-soft sm:text-[13px]">{card.label}</span>
                  <span
                    className={cn(
                      "hidden h-8 w-8 shrink-0 items-center justify-center rounded-full sm:flex",
                      card.tone === "brand" && "bg-brand-soft text-brand",
                      card.tone === "expense" && "bg-expense-soft text-expense",
                      card.tone === "ink" && "bg-ink/[0.05] text-ink-soft",
                    )}
                  >
                    {card.icon}
                  </span>
                </div>
                <p className="tnum font-display mt-2 text-[27px] leading-none font-semibold tracking-tight text-ink sm:text-[34px]">{card.value}</p>
                <p className="mt-2 text-[11px] leading-snug text-muted sm:text-xs">{card.hint}</p>
              </Card>
            ))}
          </div>

          <Card className="mt-4">
            <CardHeader title="Income vs expense" subtitle={`${formatBsMonth(months[0]?.y ?? ym.y, months[0]?.m ?? ym.m)} to ${formatBsMonth(ym.y, ym.m)}`} />
            <div className="px-5 pb-5 pt-4">
              <MonthlyBars data={chartData} masked={state.settings.hideAmounts} />
            </div>
          </Card>

          <div className="mt-4 grid gap-4 lg:grid-cols-5">
            <Card className="min-w-0 lg:col-span-3">
              <CardHeader title="Month by month" subtitle="Newest first" />
              <p className="px-5 pt-2 text-[11px] text-muted sm:hidden">Swipe the table sideways to see every column.</p>
              <div className="overflow-x-auto px-2 pb-3 pt-2">
                <table className="w-full min-w-[540px] border-collapse text-sm">
                  <thead>
                    <tr className="text-left text-xs text-muted">
                      <th className="px-3 py-2 font-medium">BS month</th>
                      <th className="px-3 py-2 text-right font-medium">Income</th>
                      <th className="px-3 py-2 text-right font-medium">Expense</th>
                      <th className="px-3 py-2 text-right font-medium">Saved</th>
                      <th className="px-3 py-2 text-right font-medium">Rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...rows].reverse().map((r) => (
                      <tr key={r.key} className="border-t border-line">
                        <td className="px-3 py-2.5 font-medium text-ink">
                          {BS_MONTHS_EN[r.m - 1]} {r.y}
                        </td>
                        <td className="tnum px-3 py-2.5 text-right text-brand">{r.income > 0 ? fmt(r.income) : <span className="text-muted">—</span>}</td>
                        <td className="tnum px-3 py-2.5 text-right text-expense">{r.expense > 0 ? fmt(r.expense) : <span className="text-muted">—</span>}</td>
                        <td className={cn("tnum px-3 py-2.5 text-right font-medium", r.net < 0 ? "text-expense" : r.net > 0 ? "text-brand" : "text-muted")}>
                          {r.count > 0 ? fmt(r.net, { sign: r.net > 0 }) : <span className="font-normal text-muted">—</span>}
                        </td>
                        <td className="tnum px-3 py-2.5 text-right text-ink-soft">
                          {r.savingsRate === null ? <span className="text-muted">—</span> : formatPercent(r.savingsRate)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-line-strong font-semibold text-ink">
                      <td className="px-3 py-2.5">Total</td>
                      <td className="tnum px-3 py-2.5 text-right">{fmt(totalIncome)}</td>
                      <td className="tnum px-3 py-2.5 text-right">{fmt(totalExpense)}</td>
                      <td className={cn("tnum px-3 py-2.5 text-right", net < 0 ? "text-expense" : "text-brand")}>{fmt(net, { sign: net > 0 })}</td>
                      <td className="tnum px-3 py-2.5 text-right">{savingsRate === null ? "—" : formatPercent(savingsRate)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </Card>

            <Card className="min-w-0 lg:col-span-2">
              <CardHeader title="Spending breakdown" subtitle={`${BS_MONTHS_EN[ym.m - 1]} ${ym.y} · ${fmt(anchorTotals.expense)}`} />
              {sortedSpend.length === 0 ? (
                <EmptyState className="py-8" title="No spending in this month" description="Pick another month or add an expense." />
              ) : (
                <div className="flex flex-col items-center gap-5 px-5 pb-5 pt-4">
                  <Donut data={donutData} masked={state.settings.hideAmounts} centerLabel="Spent" centerValue={fmtShort(anchorTotals.expense)} size={168} />
                  <ul className="flex w-full flex-col gap-2.5">
                    {donutData.map((d) => (
                      <li key={d.label} className="flex items-center gap-2.5 text-sm">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: d.color }} />
                        <span className="min-w-0 flex-1 truncate text-ink-soft">{d.label}</span>
                        <span className="tnum shrink-0 font-medium text-ink">{fmt(d.value)}</span>
                        <span className="tnum w-10 shrink-0 text-right text-xs text-muted">
                          {anchorTotals.expense > 0 ? formatPercent(d.value / anchorTotals.expense) : "0%"}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
