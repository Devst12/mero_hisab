"use client";

import { CalendarBlank, CaretLeft, CaretRight } from "@phosphor-icons/react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  BS_END_YEAR,
  BS_MONTHS_EN,
  BS_MONTHS_NP,
  BS_START_YEAR,
  WEEKDAYS_SHORT_NP,
  bsWeekday,
  daysInBsMonth,
  formatBs,
  formatBsNepali,
  fromBsKey,
  makeBsKey,
  todayBs,
  toBsKey,
} from "@/lib/bs";
import { cn } from "@/lib/cn";
import { inputClass } from "./ui";

interface CalendarProps {
  /** Currently selected BS key "YYYY-MM-DD". */
  value: string;
  onSelect: (key: string) => void;
  /** Optional BS key bounds (inclusive). */
  min?: string;
  max?: string;
}

/**
 * The Bikram Sambat month grid. Sunday-first, Nepali weekday and month names,
 * month lengths from the verified BS table. No AD dates anywhere.
 */
export function BsCalendar({ value, onSelect, min, max }: CalendarProps) {
  const selected = fromBsKey(value);
  const [view, setView] = useState<{ y: number; m: number }>({ y: selected.y, m: selected.m });
  const today = useMemo(() => todayBs(), []);
  const todayKey = toBsKey(today);

  // Keep the visible month in step when the selection changes from outside.
  const [prevValue, setPrevValue] = useState(value);
  if (value !== prevValue) {
    setPrevValue(value);
    const next = fromBsKey(value);
    setView({ y: next.y, m: next.m });
  }

  const totalDays = daysInBsMonth(view.y, view.m);
  const firstWeekday = bsWeekday(view.y, view.m, 1);
  const years = useMemo(() => {
    const out: number[] = [];
    for (let y = BS_END_YEAR; y >= BS_START_YEAR; y--) out.push(y);
    return out;
  }, []);

  const step = (delta: number) => {
    setView((prev) => {
      const zero = prev.y * 12 + (prev.m - 1) + delta;
      const y = Math.floor(zero / 12);
      const m = (zero % 12) + 1;
      if (y < BS_START_YEAR || y > BS_END_YEAR) return prev;
      return { y, m };
    });
  };

  const cells: (number | null)[] = [];
  for (let i = 0; i < firstWeekday; i++) cells.push(null);
  for (let d = 1; d <= totalDays; d++) cells.push(d);

  const canGoPrev = !(view.y === BS_START_YEAR && view.m === 1);
  const canGoNext = !(view.y === BS_END_YEAR && view.m === 12);

  return (
    <div className="w-full">
      <div className="flex items-center justify-between gap-1">
        <button
          type="button"
          onClick={() => step(-1)}
          disabled={!canGoPrev}
          aria-label="Previous BS month"
          className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-soft transition hover:bg-ink/[0.06] hover:text-ink disabled:opacity-30"
        >
          <CaretLeft size={16} weight="bold" />
        </button>
        <div className="flex items-center gap-1">
          <select
            aria-label="BS month"
            value={view.m}
            onChange={(e) => setView((prev) => ({ ...prev, m: Number(e.target.value) }))}
            className="h-8 rounded-lg border border-transparent bg-transparent px-1.5 text-sm font-semibold text-ink transition hover:border-line focus:border-brand focus-visible:outline-none"
          >
            {BS_MONTHS_EN.map((name, index) => (
              <option key={name} value={index + 1}>
                {name}
              </option>
            ))}
          </select>
          <select
            aria-label="BS year"
            value={view.y}
            onChange={(e) => setView((prev) => ({ ...prev, y: Number(e.target.value) }))}
            className="tnum h-8 rounded-lg border border-transparent bg-transparent px-1.5 text-sm font-semibold text-ink transition hover:border-line focus:border-brand focus-visible:outline-none"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={() => step(1)}
          disabled={!canGoNext}
          aria-label="Next BS month"
          className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-soft transition hover:bg-ink/[0.06] hover:text-ink disabled:opacity-30"
        >
          <CaretRight size={16} weight="bold" />
        </button>
      </div>

      <div className="mt-2 grid grid-cols-7 gap-0.5 text-center">
        {WEEKDAYS_SHORT_NP.map((day, index) => (
          <div key={day} className="np pb-1.5 pt-1 text-[11px] font-medium text-muted" title={["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][index]}>
            {day}
          </div>
        ))}
        {cells.map((day, index) => {
          if (day === null) return <div key={`blank-${index}`} aria-hidden="true" />;
          const key = makeBsKey(view.y, view.m, day);
          const isSelected = key === value;
          const isToday = key === todayKey;
          const disabled = (min !== undefined && key < min) || (max !== undefined && key > max);
          const column = index % 7;
          return (
            <button
              key={key}
              type="button"
              disabled={disabled}
              aria-pressed={isSelected}
              aria-label={formatBs({ y: view.y, m: view.m, d: day })}
              onClick={() => onSelect(key)}
              className={cn(
                "tnum relative flex h-10 items-center justify-center rounded-xl text-[14px] transition",
                "hover:bg-brand-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
                isSelected
                  ? "bg-brand font-semibold text-white shadow-[0_2px_6px_rgba(14,110,99,0.35)] hover:bg-brand"
                  : isToday
                    ? "font-semibold text-brand ring-1 ring-brand/50 ring-inset"
                    : column === 6
                      ? "text-expense/90"
                      : "text-ink",
                disabled && "pointer-events-none opacity-30",
              )}
            >
              {day}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3">
        <button
          type="button"
          onClick={() => {
            setView({ y: today.y, m: today.m });
            onSelect(todayKey);
          }}
          className="rounded-lg px-2 py-1 text-[13px] font-medium text-brand transition hover:bg-brand-soft"
        >
          Today
        </button>
        <span className="np text-[13px] text-ink-soft" lang="ne">
          {formatBsNepali(fromBsKey(value))}
        </span>
      </div>
    </div>
  );
}

interface BsDateFieldProps {
  id?: string;
  value: string;
  onChange: (key: string) => void;
  min?: string;
  max?: string;
  disabled?: boolean;
  className?: string;
  /** Open the popover to the right edge (useful in narrow columns). */
  align?: "left" | "right";
}

const POPOVER_WIDTH = 312;
const POPOVER_HEIGHT = 372;

/** A form control showing a BS date; opens the BS calendar in a portal popover. */
export function BsDateField({ id, value, onChange, min, max, disabled, className, align = "left" }: BsDateFieldProps) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{ top: number; left: number; width: number } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const date = fromBsKey(value);

  const place = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const width = Math.min(Math.max(POPOVER_WIDTH, rect.width), window.innerWidth - 16);
    let left = align === "right" ? rect.right - width : rect.left;
    left = Math.min(Math.max(8, left), window.innerWidth - width - 8);
    let top = rect.bottom + 6;
    const fitsBelow = top + POPOVER_HEIGHT <= window.innerHeight - 8;
    if (!fitsBelow && rect.top - POPOVER_HEIGHT - 6 >= 8) top = rect.top - POPOVER_HEIGHT - 6;
    else if (!fitsBelow) top = Math.max(8, window.innerHeight - POPOVER_HEIGHT - 8);
    setPosition({ top, left, width });
  }, [align]);

  useLayoutEffect(() => {
    if (!open) return;
    place();
    const onScrollOrResize = () => place();
    window.addEventListener("resize", onScrollOrResize);
    window.addEventListener("scroll", onScrollOrResize, true);
    return () => {
      window.removeEventListener("resize", onScrollOrResize);
      window.removeEventListener("scroll", onScrollOrResize, true);
    };
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (rootRef.current?.contains(target) || popRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const close = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cn(inputClass, "flex items-center justify-between gap-2 text-left", open && "border-brand ring-2 ring-brand/20")}
      >
        <span className="flex items-center gap-2">
          <CalendarBlank size={16} className="text-muted" />
          <span className="tnum">{formatBs(date)}</span>
        </span>
        <span className="np text-xs text-muted" lang="ne">
          {BS_MONTHS_NP[date.m - 1]}
        </span>
      </button>
      {open && position
        ? createPortal(
            <div
              ref={popRef}
              role="dialog"
              aria-label="Choose a Bikram Sambat date"
              style={{ position: "fixed", top: position.top, left: position.left, width: position.width }}
              className="animate-pop z-[70] rounded-2xl border border-line bg-surface p-3 shadow-[0_18px_50px_-18px_rgba(20,38,34,0.45)]"
            >
              <BsCalendar
                value={value}
                min={min}
                max={max}
                onSelect={(key) => {
                  onChange(key);
                  close();
                }}
              />
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
