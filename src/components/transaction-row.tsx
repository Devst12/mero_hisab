"use client";

import { ArrowsLeftRight, PencilSimple, Trash } from "@phosphor-icons/react";
import { formatBsDayMonth } from "@/lib/bs";
import { isAutoSaving } from "@/lib/autosave";
import { cn } from "@/lib/cn";
import { categoryById } from "@/lib/selectors";
import { useFin } from "@/lib/store";
import type { Transaction } from "@/lib/types";
import { CategoryIcon } from "./category-icon";
import { requestEdit } from "./settings-provider";
import { IconButton } from "./ui";

export function TransactionRow({
  tx,
  onEdit,
  onDelete,
  showActions = false,
  hideDate = false,
}: {
  tx: Transaction;
  onEdit?: (tx: Transaction) => void;
  onDelete?: (tx: Transaction) => void;
  showActions?: boolean;
  hideDate?: boolean;
}) {
  const { state, fmt } = useFin();
  const editInSheet = () => {
    if (!onEdit) return;
    requestEdit(tx);
  };
  const category = categoryById(state.categories, tx.categoryId);
  const account = state.accounts.find((a) => a.id === tx.accountId);
  const toAccount = state.accounts.find((a) => a.id === tx.toAccountId);

  const auto = isAutoSaving(tx);
  const title = auto ? tx.note || "Auto-saved" : tx.type === "transfer" ? "Transfer" : (category?.name ?? "Uncategorised");
  const color = tx.type === "transfer" ? "#2F4F8F" : (category?.color ?? "#4B5A55");
  const meta = auto
    ? `${account?.name ?? "—"} to ${toAccount?.name ?? "Save"}${tx.autoDaily ? " · daily" : " · from an expense"}`
    : tx.type === "transfer"
      ? `${account?.name ?? "—"} to ${toAccount?.name ?? "—"}${tx.note ? `, ${tx.note}` : ""}`
      : `${account?.name ?? "—"}${tx.note ? `, ${tx.note}` : ""}`;

  const amountText = tx.type === "income" ? fmt(tx.amount, { sign: true }) : tx.type === "expense" ? `-${fmt(tx.amount)}` : fmt(tx.amount);
  const amountClass = tx.type === "income" ? "text-brand" : tx.type === "expense" ? "text-expense" : "text-lapis";

  const main = (
    <span className="flex min-w-0 flex-1 items-center gap-3">
      <span
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
        style={{ background: `${color}18`, color }}
        aria-hidden="true"
      >
        {tx.type === "transfer" ? <ArrowsLeftRight size={17} weight="bold" /> : <CategoryIcon name={category?.icon ?? "dots"} size={18} weight="fill" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] leading-tight font-semibold text-ink">{title}</span>
        <span className="mt-1 block truncate text-xs text-muted">{meta}</span>
      </span>
      <span className="shrink-0 text-right">
        <span className={cn("tnum font-display block text-[20px] leading-none font-semibold", amountClass)}>{amountText}</span>
        {!hideDate ? <span className="tnum mt-1 block text-[11px] text-muted">{formatBsDayMonth(tx.date)}</span> : null}
      </span>
    </span>
  );

  return (
    <div className="group flex items-center gap-1 px-2 transition">
      {onEdit ? (
        <button
          type="button"
          onClick={editInSheet}
          className="flex min-w-0 flex-1 items-center rounded-2xl px-1 py-2.5 text-left transition hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          aria-label={`Edit ${title} of ${fmt(tx.amount)} on ${formatBsDayMonth(tx.date)}`}
        >
          {main}
        </button>
      ) : (
        <div className="flex min-w-0 flex-1 items-center px-1 py-2.5">{main}</div>
      )}
      {showActions ? (
        <span className="flex shrink-0 items-center gap-0.5 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
          {onEdit ? (
            <span className="hidden sm:inline-flex">
              <IconButton label="Edit transaction" onClick={editInSheet}>
                <PencilSimple size={16} />
              </IconButton>
            </span>
          ) : null}
          {onDelete ? (
            <IconButton label="Delete transaction" tone="danger" onClick={() => onDelete(tx)}>
              <Trash size={16} />
            </IconButton>
          ) : null}
        </span>
      ) : null}
    </div>
  );
}
