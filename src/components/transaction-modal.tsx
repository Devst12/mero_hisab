"use client";

// Dialog forms copy their values into local state when they open; that sync-on-open is intentional.
/* eslint-disable react-hooks/set-state-in-effect */

import { ArrowDownLeft, ArrowUpRight, ArrowsLeftRight } from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { formatBs, fromBsKey, todayBs, toBsKey } from "@/lib/bs";
import { cn } from "@/lib/cn";
import { parseAmount } from "@/lib/format";
import { useFin, type TxInput } from "@/lib/store";
import type { Transaction, TxType } from "@/lib/types";
import { BsDateField } from "./bs-date-picker";
import { CategoryIcon } from "./category-icon";
import { useToast } from "./toast";
import { Button, Field, Modal, Segmented, inputClass } from "./ui";

const TYPE_OPTIONS = [
  { value: "expense" as const, label: "Expense", icon: <ArrowUpRight size={15} weight="bold" /> },
  { value: "income" as const, label: "Income", icon: <ArrowDownLeft size={15} weight="bold" /> },
  { value: "transfer" as const, label: "Transfer", icon: <ArrowsLeftRight size={15} weight="bold" /> },
];

export function TransactionModal({
  open,
  onClose,
  editing,
  defaultDate,
}: {
  open: boolean;
  onClose: () => void;
  editing?: Transaction | null;
  defaultDate?: string;
}) {
  const { state, addTransaction, updateTransaction } = useFin();
  const { toast } = useToast();

  const [type, setType] = useState<TxType>("expense");
  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [accountId, setAccountId] = useState("");
  const [toAccountId, setToAccountId] = useState("");
  const [date, setDate] = useState(() => toBsKey(todayBs()));
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<{ amount?: string; category?: string; account?: string; toAccount?: string }>({});

  useEffect(() => {
    if (!open) return;
    setErrors({});
    if (editing) {
      setType(editing.type);
      setAmount(String(editing.amount));
      setCategoryId(editing.categoryId ?? "");
      setAccountId(editing.accountId);
      setToAccountId(editing.toAccountId ?? "");
      setDate(editing.date);
      setNote(editing.note);
    } else {
      const second = state.accounts.find((a) => a.id !== state.accounts[0]?.id) ?? state.accounts[0];
      setType("expense");
      setAmount("");
      setCategoryId("");
      setAccountId(state.accounts[0]?.id ?? "");
      setToAccountId(second?.id ?? "");
      setDate(defaultDate ?? toBsKey(todayBs()));
      setNote("");
    }
    // Only re-initialise when the dialog opens or the record being edited changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing, defaultDate]);

  const categories = state.categories.filter((c) => c.type === type);
  const hasAccounts = state.accounts.length > 0;

  const changeType = (next: TxType) => {
    setType(next);
    setCategoryId("");
    setErrors((prev) => ({ ...prev, category: undefined }));
    if (next === "income" && !editing) {
      const bank = state.accounts.find((a) => a.type === "bank");
      if (bank) setAccountId(bank.id);
    }
    if (next === "expense" && !editing) {
      const cash = state.accounts.find((a) => a.type === "cash");
      if (cash) setAccountId(cash.id);
    }
    if (next === "transfer") {
      if (toAccountId === accountId) {
        const other = state.accounts.find((a) => a.id !== accountId);
        if (other) setToAccountId(other.id);
      }
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next: typeof errors = {};
    const parsed = parseAmount(amount);
    if (parsed === null) next.amount = "Enter an amount greater than zero.";
    if (type !== "transfer" && !categoryId) next.category = "Pick a category.";
    if (!accountId) next.account = "Pick an account.";
    if (type === "transfer") {
      if (!toAccountId) next.toAccount = "Pick the destination account.";
      else if (toAccountId === accountId) next.toAccount = "Choose a different account.";
    }
    if (Object.keys(next).length > 0 || parsed === null) {
      setErrors(next);
      return;
    }
    const input: TxInput = {
      type,
      amount: parsed,
      categoryId: type === "transfer" ? null : categoryId,
      accountId,
      toAccountId: type === "transfer" ? toAccountId : null,
      date,
      note: note.trim(),
    };
    if (editing) {
      updateTransaction(editing.id, input);
      toast("Transaction updated");
    } else {
      addTransaction(input);
      toast(type === "transfer" ? "Transfer recorded" : "Transaction added");
    }
    onClose();
  };

  const accountLabel = type === "expense" ? "Paid from" : type === "income" ? "Deposited to" : "From account";

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? "Edit transaction" : "Add transaction"}
      description={editing ? `Recorded on ${formatBs(fromBsKey(editing.date))}` : "Amounts are in Nepali rupees (NPR)."}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="tx-form" disabled={!hasAccounts}>
            {editing ? "Save changes" : "Add transaction"}
          </Button>
        </>
      }
    >
      {!hasAccounts ? (
        <p className="text-sm text-ink-soft">
          Add an account first on the{" "}
          <Link href="/accounts" className="font-medium text-brand underline underline-offset-2" onClick={onClose}>
            Accounts page
          </Link>
          .
        </p>
      ) : (
        <form id="tx-form" onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <Segmented options={TYPE_OPTIONS} value={type} onChange={changeType} className="grid w-full grid-cols-3" ariaLabel="Transaction type" />

          <Field label="Amount (NPR)" htmlFor="tx-amount" error={errors.amount}>
            <div className="relative">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-display text-xl font-semibold text-muted">Rs.</span>
              <input
                id="tx-amount"
                data-autofocus
                inputMode="decimal"
                autoComplete="off"
                placeholder="0"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  if (errors.amount) setErrors((prev) => ({ ...prev, amount: undefined }));
                }}
                className={cn(
                  inputClass,
                  "tnum font-display h-16 rounded-[22px] pl-14 text-[34px] leading-none font-semibold",
                  errors.amount && "border-expense focus:border-expense focus:ring-expense/15",
                )}
              />
            </div>
          </Field>

          {type !== "transfer" ? (
            <div className="flex flex-col gap-2">
              <span className="text-sm font-semibold text-ink">Category</span>
              {categories.length === 0 ? (
                <p className="text-sm text-ink-soft">
                  No {type} categories yet.{" "}
                  <Link href="/settings" className="font-medium text-brand underline underline-offset-2" onClick={onClose}>
                    Add one in Settings
                  </Link>
                  .
                </p>
              ) : (
                <div
                  role="radiogroup"
                  aria-label="Category"
                  className="grid max-h-56 grid-cols-2 gap-2 overflow-y-auto pr-0.5 sm:grid-cols-3"
                >
                  {categories.map((c) => {
                    const active = c.id === categoryId;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => {
                          setCategoryId(c.id);
                          if (errors.category) setErrors((prev) => ({ ...prev, category: undefined }));
                        }}
                        className={cn(
                          "flex min-h-12 items-center gap-2 rounded-2xl border px-3 py-2 text-left text-[13px] font-medium transition active:scale-[0.98]",
                          active
                            ? "border-brand bg-brand-soft text-brand-deep"
                            : "border-line bg-surface text-ink-soft hover:border-line-strong hover:text-ink",
                        )}
                      >
                        <span
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                          style={{ background: `${c.color}1a`, color: c.color }}
                        >
                          <CategoryIcon name={c.icon} size={15} weight="fill" />
                        </span>
                        <span className="truncate">{c.name}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              {errors.category ? (
                <p className="text-xs font-medium text-expense" role="alert">
                  {errors.category}
                </p>
              ) : null}
            </div>
          ) : null}

          {type === "transfer" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={accountLabel} htmlFor="tx-account" error={errors.account}>
                <select
                  id="tx-account"
                  value={accountId}
                  onChange={(e) => {
                    setAccountId(e.target.value);
                    if (errors.account) setErrors((prev) => ({ ...prev, account: undefined }));
                  }}
                  className={inputClass}
                >
                  {state.accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="To account" htmlFor="tx-to-account" error={errors.toAccount}>
                <select
                  id="tx-to-account"
                  value={toAccountId}
                  onChange={(e) => {
                    setToAccountId(e.target.value);
                    if (errors.toAccount) setErrors((prev) => ({ ...prev, toAccount: undefined }));
                  }}
                  className={inputClass}
                >
                  {state.accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          ) : (
            <Field label={accountLabel} htmlFor="tx-account" error={errors.account}>
              <select
                id="tx-account"
                value={accountId}
                onChange={(e) => {
                  setAccountId(e.target.value);
                  if (errors.account) setErrors((prev) => ({ ...prev, account: undefined }));
                }}
                className={inputClass}
              >
                {state.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </Field>
          )}

          <Field label="Date (Bikram Sambat)" htmlFor="tx-date">
            <BsDateField id="tx-date" value={date} onChange={setDate} />
          </Field>

          <Field label="Note" htmlFor="tx-note" hint="Optional — what was this for?">
            <input
              id="tx-note"
              type="text"
              maxLength={120}
              placeholder="e.g. Bhatbhateni groceries"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className={inputClass}
            />
          </Field>
        </form>
      )}
    </Modal>
  );
}
