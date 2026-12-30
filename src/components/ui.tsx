"use client";

import { X } from "@phosphor-icons/react";
import {
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";

/* ------------------------------------------------------------------ Button */

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "soft" | "dangerGhost" | "dangerOutline" | "cream";
type ButtonSize = "sm" | "md" | "lg";

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-brand text-white hover:bg-brand-deep",
  secondary: "border border-line-strong bg-surface text-ink hover:bg-surface-2",
  ghost: "text-ink-soft hover:bg-ink/[0.06] hover:text-ink",
  danger: "bg-expense text-white hover:brightness-95",
  soft: "bg-brand-soft text-brand-deep hover:bg-brand-soft/70",
  dangerGhost: "text-expense hover:bg-expense-soft",
  dangerOutline: "border border-expense/35 bg-surface text-expense hover:bg-expense-soft",
  cream: "bg-cream text-sidebar hover:bg-white",
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: "h-9 gap-1.5 px-4 text-[13px]",
  md: "h-11 gap-2 px-5 text-sm",
  lg: "h-12 gap-2 px-6 text-[15px]",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export function Button({ variant = "primary", size = "md", className, type = "button", ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold whitespace-nowrap transition duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45",
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        className,
      )}
      {...props}
    />
  );
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  tone?: "default" | "danger";
}

export function IconButton({ label, tone = "default", className, type = "button", ...props }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink-soft transition hover:bg-ink/[0.06] hover:text-ink active:scale-95 disabled:pointer-events-none disabled:opacity-40",
        tone === "danger" && "hover:bg-expense-soft hover:text-expense",
        className,
      )}
      {...props}
    />
  );
}

/* -------------------------------------------------------------------- Card */

export function Card({ className, children, ...rest }: ComponentPropsWithoutRef<"section">) {
  return (
    <section className={cn("rounded-[28px] border border-line bg-surface", className)} {...rest}>
      {children}
    </section>
  );
}

export function CardHeader({
  title,
  subtitle,
  action,
  className,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-start justify-between gap-3 px-5 pt-5", className)}>
      <div className="min-w-0">
        <h3 className="font-display text-[22px] leading-tight font-semibold text-ink">{title}</h3>
        {subtitle ? <p className="mt-0.5 text-[13px] leading-relaxed text-ink-soft">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

/* ------------------------------------------------------------------ Inputs */

export const inputClass =
  "h-12 w-full rounded-2xl border border-line-strong bg-surface px-3.5 text-base text-ink placeholder:text-muted/75 transition focus:border-brand focus:ring-2 focus:ring-brand/15 focus-visible:outline-none disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-muted";

export const selectClass = cn(inputClass, "appearance-none bg-[length:14px] bg-[right_0.9rem_center] bg-no-repeat pr-10");

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
  className,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string | null;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <label htmlFor={htmlFor} className="text-sm font-semibold text-ink">
        {label}
      </label>
      {children}
      {error ? (
        <p className="text-xs font-medium text-expense" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs leading-relaxed text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

/* --------------------------------------------------------------- Segmented */

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  className,
  ariaLabel,
}: {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  ariaLabel?: string;
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn("inline-flex rounded-full border border-line bg-surface-2 p-1", className)}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.value)}
            className={cn(
              "inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-semibold whitespace-nowrap transition",
              active ? "bg-surface text-ink shadow-[0_1px_2px_rgba(20,33,29,0.1)]" : "text-ink-soft hover:text-ink",
            )}
          >
            {opt.icon}
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------- ProgressBar */

export function ProgressBar({
  value,
  max,
  color = "var(--color-brand)",
  className,
  label,
}: {
  value: number;
  max: number;
  color?: string;
  className?: string;
  label?: string;
}) {
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const over = max > 0 && value > max;
  return (
    <div
      className={cn("h-2.5 w-full overflow-hidden rounded-full bg-ink/[0.08]", className)}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(value, max)}
      aria-label={label}
    >
      <div
        className="h-full rounded-full transition-[width] duration-500 ease-out"
        style={{ width: `${Math.max(ratio * 100, value > 0 ? 3 : 0)}%`, background: over ? "var(--color-expense)" : color }}
      />
    </div>
  );
}

/* ---------------------------------------------------------------- EmptyState */

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-12 text-center", className)}>
      {icon ? (
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-line bg-surface-2 text-brand">
          {icon}
        </div>
      ) : null}
      <h3 className="font-display text-[24px] leading-tight font-semibold text-ink">{title}</h3>
      {description ? <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-ink-soft">{description}</p> : null}
      {action ? <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div> : null}
    </div>
  );
}

/* ------------------------------------------------------------------- Modal */

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = "md",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusFirst = window.setTimeout(() => {
      const panel = panelRef.current;
      if (!panel) return;
      const target = panel.querySelector<HTMLElement>("[data-autofocus]") ?? panel;
      target.focus({ preventScroll: true });
    }, 40);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const panel = panelRef.current;
      if (!panel) return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === panel)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(focusFirst);
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      previous?.focus?.();
    };
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <div className="animate-fade absolute inset-0 bg-sidebar/55 backdrop-blur-[2px]" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={cn(
          "animate-sheet relative z-10 flex max-h-[93dvh] w-full flex-col overflow-hidden rounded-t-[30px] border border-line bg-surface shadow-[0_30px_80px_-24px_rgba(16,36,31,0.55)] outline-none sm:animate-pop sm:rounded-[30px]",
          size === "sm" ? "sm:max-w-md" : size === "lg" ? "sm:max-w-2xl" : "sm:max-w-lg",
        )}
      >
        <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden="true">
          <span className="h-1.5 w-10 rounded-full bg-line-strong" />
        </div>
        <div className="flex items-start justify-between gap-4 px-5 pb-2 pt-2 sm:px-6 sm:pb-3 sm:pt-5">
          <div className="min-w-0">
            <h2 className="font-display text-[28px] leading-none font-semibold text-ink">{title}</h2>
            {description ? <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{description}</p> : null}
          </div>
          <IconButton label="Close dialog" onClick={onClose} className="-mr-1.5 -mt-1">
            <X size={18} weight="bold" />
          </IconButton>
        </div>
        <div className="overflow-y-auto px-5 pb-5 pt-2 sm:px-6">{children}</div>
        {footer ? (
          <div className="flex gap-2 border-t border-line bg-surface-2/70 px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] [&>button]:min-w-0 [&>button]:flex-1 sm:justify-end sm:px-6 sm:pb-4 sm:[&>button]:flex-none">
            {footer}
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = "Delete",
  tone = "danger",
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  tone?: "danger" | "primary";
}) {
  const id = useId();
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant={tone === "danger" ? "danger" : "primary"}
            onClick={() => {
              onConfirm();
              onClose();
            }}
            data-autofocus
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p id={id} className="text-sm leading-relaxed text-ink-soft">
        {description}
      </p>
    </Modal>
  );
}

/* ------------------------------------------------------------------- Sheet */

/** Slightly taller bottom sheet with its own scroll area; used for the quick-add flow. */
export function Sheet({
  open,
  onClose,
  title,
  description,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseRef.current();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <div className="animate-fade absolute inset-0 bg-sidebar/55 backdrop-blur-[2px]" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="animate-sheet relative z-10 flex max-h-[93dvh] w-full flex-col overflow-hidden rounded-t-[30px] border border-line bg-surface shadow-[0_30px_80px_-24px_rgba(16,36,31,0.55)] outline-none sm:max-w-lg sm:rounded-[30px]"
      >
        <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden="true">
          <span className="h-1.5 w-10 rounded-full bg-line-strong" />
        </div>
        <div className="flex items-start justify-between gap-4 px-5 pb-2 pt-2 sm:px-6 sm:pb-3 sm:pt-5">
          <div className="min-w-0">
            <h2 className="font-display text-[28px] leading-none font-semibold text-ink">{title}</h2>
            {description ? <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{description}</p> : null}
          </div>
          <IconButton label="Close dialog" onClick={onClose} className="-mr-1.5 -mt-1">
            <X size={18} weight="bold" />
          </IconButton>
        </div>
        <div className="overflow-y-auto overscroll-contain px-5 pb-5 pt-2 sm:px-6">{children}</div>
        {footer ? (
          <div className="flex gap-2 border-t border-line bg-surface-2/70 px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] [&>button]:min-w-0 [&>button]:flex-1 sm:justify-end sm:px-6 sm:pb-4 sm:[&>button]:flex-none">
            {footer}
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
