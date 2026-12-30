"use client";

import { CaretLeft, CaretRight } from "@phosphor-icons/react";
import { BS_MONTHS_EN, BS_MONTHS_NP, addBsMonths, todayBs } from "@/lib/bs";
import { cn } from "@/lib/cn";

/** Previous / next month stepper for BS months, with a "This month" reset. */
export function MonthNavigator({
  y,
  m,
  onChange,
  className,
  tone = "light",
}: {
  y: number;
  m: number;
  onChange: (y: number, m: number) => void;
  className?: string;
  tone?: "light" | "dark";
}) {
  const today = todayBs();
  const isCurrent = today.y === y && today.m === m;
  const dark = tone === "dark";

  const step = (delta: number) => {
    const next = addBsMonths(y, m, delta);
    onChange(next.y, next.m);
  };

  const arrow = cn(
    "inline-flex h-9 w-9 items-center justify-center rounded-full transition active:scale-95",
    dark ? "text-cream/75 hover:bg-white/10 hover:text-cream" : "text-ink-soft hover:bg-ink/[0.06] hover:text-ink",
  );

  return (
    <div
      className={cn(
        "inline-flex items-center gap-0.5 rounded-full p-0.5",
        dark ? "bg-white/[0.08]" : "border border-line bg-surface p-1",
        className,
      )}
    >
      <button type="button" onClick={() => step(-1)} aria-label="Previous month" className={arrow}>
        <CaretLeft size={15} weight="bold" />
      </button>
      <div className="flex min-w-[8.5rem] items-baseline justify-center gap-1.5 px-1">
        <span className={cn("font-display text-[17px] leading-none font-semibold", dark ? "text-cream" : "text-ink")}>
          {BS_MONTHS_EN[m - 1]} {y}
        </span>
        <span className={cn("np hidden text-[12px] sm:inline", dark ? "text-cream/55" : "text-muted")} lang="ne">
          {BS_MONTHS_NP[m - 1]}
        </span>
      </div>
      <button type="button" onClick={() => step(1)} aria-label="Next month" className={arrow}>
        <CaretRight size={15} weight="bold" />
      </button>
      {!isCurrent ? (
        <button
          type="button"
          onClick={() => onChange(today.y, today.m)}
          className={cn(
            "ml-0.5 h-8 rounded-full px-3 text-xs font-semibold transition",
            dark ? "bg-cream/15 text-cream hover:bg-cream/25" : "text-brand hover:bg-brand-soft",
          )}
        >
          This month
        </button>
      ) : null}
    </div>
  );
}
