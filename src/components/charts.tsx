"use client";

import { formatNprShort } from "@/lib/format";
import { cn } from "@/lib/cn";

export interface MonthBarDatum {
  label: string;
  sub?: string;
  income: number;
  expense: number;
}

function niceMax(value: number): number {
  if (value <= 0) return 1000;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const steps = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
  for (const step of steps) {
    if (value <= step * magnitude) return step * magnitude;
  }
  return 10 * magnitude;
}

/** Grouped income-vs-expense bars per BS month. */
export function MonthlyBars({ data, height = 180, masked = false }: { data: MonthBarDatum[]; height?: number; masked?: boolean }) {
  const max = niceMax(Math.max(1, ...data.map((d) => Math.max(d.income, d.expense))));
  const ticks = [max, max / 2, 0];

  return (
    <div>
      <div className="mb-3 flex items-center gap-4 text-xs text-ink-soft">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-brand" /> Income
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-expense" /> Expense
        </span>
      </div>

      <div className="flex gap-2">
        <div className="flex w-11 shrink-0 flex-col justify-between pb-0 text-right text-[10px] leading-none text-muted" style={{ height }}>
          {ticks.map((t) => (
            <span key={t} className="tnum -translate-y-1/2 first:translate-y-0">
              {masked ? "•••" : formatNprShort(t).replace("Rs. ", "")}
            </span>
          ))}
        </div>

        <div className="min-w-0 flex-1">
          <div className="relative" style={{ height }}>
            <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
              {ticks.map((t, i) => (
                <div key={t} className={cn("w-full border-t", i === ticks.length - 1 ? "border-line-strong" : "border-dashed border-line")} />
              ))}
            </div>
            <div className="relative flex h-full items-end gap-1 sm:gap-2">
              {data.map((d, i) => {
                const incomeH = d.income > 0 ? Math.max(2, (d.income / max) * 100) : 0;
                const expenseH = d.expense > 0 ? Math.max(2, (d.expense / max) * 100) : 0;
                return (
                  <div
                    key={`${d.label}-${i}`}
                    className="flex h-full flex-1 items-end justify-center gap-[3px] sm:gap-1"
                    title={masked ? `${d.label}${d.sub ? ` ${d.sub}` : ""}` : `${d.label}${d.sub ? ` ${d.sub}` : ""} — Income ${formatNprShort(d.income)}, Expense ${formatNprShort(d.expense)}`}
                  >
                    <div
                      className="animate-bar w-[38%] max-w-[16px] rounded-t-[4px] bg-brand/90 transition hover:bg-brand"
                      style={{ height: `${incomeH}%`, animationDelay: `${i * 45}ms` }}
                    />
                    <div
                      className="animate-bar w-[38%] max-w-[16px] rounded-t-[4px] bg-expense/85 transition hover:bg-expense"
                      style={{ height: `${expenseH}%`, animationDelay: `${i * 45 + 20}ms` }}
                    />
                  </div>
                );
              })}
            </div>
          </div>
          <div className="mt-2 flex gap-1 sm:gap-2">
            {data.map((d, i) => (
              <div key={`${d.label}-${i}`} className="min-w-0 flex-1 text-center">
                <div className="truncate text-[11px] font-medium text-ink-soft">{d.label}</div>
                {d.sub ? <div className="tnum hidden truncate text-[10px] text-muted sm:block">{d.sub}</div> : null}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export interface DonutDatum {
  label: string;
  value: number;
  color: string;
}

/** Donut chart with a centre total; SVG strokes keep it crisp at any size. */
export function Donut({
  data,
  size = 176,
  thickness = 20,
  centerLabel,
  centerValue,
  masked = false,
}: {
  data: DonutDatum[];
  size?: number;
  thickness?: number;
  centerLabel?: string;
  centerValue?: string;
  masked?: boolean;
}) {
  const total = data.reduce((sum, d) => sum + Math.max(0, d.value), 0);
  const radius = 50 - thickness / 2;
  const circumference = 2 * Math.PI * radius;
  const visible = data.filter((d) => d.value > 0);
  let offset = 0;

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={centerLabel ? `${centerLabel}: ${centerValue ?? ""}` : "Breakdown chart"}>
        <circle cx="50" cy="50" r={radius} fill="none" stroke="var(--color-line)" strokeWidth={thickness} opacity={0.55} />
        {total > 0
          ? visible.map((d) => {
              const fraction = d.value / total;
              const dash = fraction * circumference;
              const segment = (
                <circle
                  key={d.label}
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="none"
                  stroke={d.color}
                  strokeWidth={thickness}
                  strokeDasharray={`${Math.max(dash - 1.2, 0.4)} ${circumference - Math.max(dash - 1.2, 0.4)}`}
                  strokeDashoffset={-offset}
                  transform="rotate(-90 50 50)"
                >
                  <title>{masked ? `${d.label} (${Math.round(fraction * 100)}%)` : `${d.label}: ${formatNprShort(d.value)} (${Math.round(fraction * 100)}%)`}</title>
                </circle>
              );
              offset += dash;
              return segment;
            })
          : null}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        {centerLabel ? <span className="text-[11px] font-medium text-muted">{centerLabel}</span> : null}
        {centerValue ? <span className="tnum font-display mt-0.5 text-[19px] leading-none font-semibold text-ink">{centerValue}</span> : null}
      </div>
    </div>
  );
}
