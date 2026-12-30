"use client";

// The sheet copies its fields into local state when it opens; that sync-on-open is intentional.
/* eslint-disable react-hooks/set-state-in-effect */

import {
  ArrowCircleUp,
  ArrowCounterClockwise,
  ArrowDownLeft,
  Check,
  HandCoins,
  ShieldCheck,
  Wallet,
} from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { savingForExpense, spendableAccounts } from "@/lib/autosave";
import { formatBs, fromBsKey, todayBs, toBsKey } from "@/lib/bs";
import { cn } from "@/lib/cn";
import { formatNpr, parseAmount } from "@/lib/format";
import { useFin, type TxInput } from "@/lib/store";
import type { Account, Transaction, TxType } from "@/lib/types";
import { BsDateField } from "./bs-date-picker";
import { AccountIcon, CategoryIcon } from "./category-icon";
import { useToast } from "./toast";
import { Button, Field, Segmented, Sheet, inputClass } from "./ui";

const TYPE_OPTIONS = [
  { value: "expense" as const, label: "Expense" },
  { value: "income" as const, label: "Income" },
  { value: "transfer" as const, label: "Transfer" },
];

type Step = "form" | "done";

interface DoneInfo {
  kind: "expense" | "income";
  amount: number;
  saved: number;
  categoryName: string;
  accountName: string;
  date: string;
  wasEdit: boolean;
}

/**
 * Three-tap entry: type an amount, tap a category, done.
 * The account is remembered from the last entry and only changed when needed, so the
 * saving transfer for an expense happens without any extra screen or tap.
 */
export function QuickAddSheet({
  open,
  onClose,
  editing,
}: {
  open: boolean;
  onClose: () => void;
  editing?: Transaction | null;
}) {
  const { state, addTransaction, updateTransaction } = useFin();
  const { toast } = useToast();
  console.log("DBG QuickAddSheet render open=", open, "editing=", editing ? editing.id : null);

  const accounts = spendableAccounts(state);
  const allAccounts = state.accounts;
  const lastAccount = accounts.find((a) => a.type === "cash") ?? accounts[0];

  const [type, setType] = useState<TxType>("expense");
  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [accountId, setAccountId] = useState("");
  const [toAccountId, setToAccountId] = useState("");
  const [date, setDate] = useState(() => toBsKey(todayBs()));
  const [note, setNote] = useState("");
  const [showDetails, setShowDetails] = useState(false);
  const [errors, setErrors] = useState<{ amount?: string; category?: string; account?: string; toAccount?: string }>({});
  const [step, setStep] = useState<Step>("form");
  const [done, setDone] = useState<DoneInfo | null>(null);

  useEffect(() => {
    console.log("DBG QuickAdd effect open=", open);
    if (!open) return;
    setErrors({});
    setStep("form");
    setDone(null);
    if (editing) {
      setType(editing.type);
      setAmount(String(editing.amount));
      setCategoryId(editing.categoryId ?? "");
      setAccountId(editing.accountId);
      setToAccountId(editing.toAccountId ?? "");
      setDate(editing.date);
      setNote(editing.note);
      setShowDetails(true);
    } else {
      const defaultAccount = accounts.find((a) => a.type === "cash") ?? lastAccount;
      const other = accounts.find((a) => a.id !== defaultAccount?.id) ?? defaultAccount;
      setType("expense");
      setAmount("");
      setCategoryId("");
      setAccountId(defaultAccount?.id ?? "");
      setToAccountId(other?.id ?? "");
      setDate(toBsKey(todayBs()));
      setNote("");
      setShowDetails(false);
    }
    // Only re-initialise when the sheet opens or the record being edited changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing]);

  // Focus the amount field on open so the number pad is ready on a phone.
  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      const input = document.getElementById("tx-amount") as HTMLInputElement | null;
      input?.focus({ preventScroll: true });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [open]);

  const categories = state.categories.filter((c) => c.type === type);
  const parsedAmount = type === "transfer" ? parseAmount(amount) : null;
  const previewSave =
    type === "expense" && !editing && parsedAmount !== null && accountId
      ? savingForExpense(state.settings.autoSave, parsedAmount)
      : 0;

  const switchType = (next: TxType) => {
    setType(next);
    setCategoryId("");
    setErrors({});
    if (next === "transfer" && toAccountId === accountId) {
      const other = accounts.find((a) => a.id !== accountId);
      if (other) setToAccountId(other.id);
    }
    if (next === "expense" && !accountId) {
      setAccountId((accounts.find((a) => a.type === "cash") ?? accounts[0])?.id ?? "");
    }
  };

  const commit = () => {
    const next: { amount?: string; category?: string; account?: string; toAccount?: string } = {};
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
      if (next.account || next.toAccount) setShowDetails(true);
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
      onClose();
      return;
    }

    const category = state.categories.find((c) => c.id === categoryId);
    const account = state.accounts.find((a) => a.id === accountId);
    const toAccount = state.accounts.find((a) => a.id === toAccountId);
    addTransaction(input);

    if (type === "transfer") {
      toast(`Moved ${formatNpr(parsed)} from ${account?.name ?? ""} to ${toAccount?.name ?? ""}`);
      onClose();
      return;
    }

    const saved = type === "expense" ? savingForExpense(state.settings.autoSave, parsed) : 0;
    setDone({
      kind: type,
      amount: parsed,
      saved,
      categoryName: category?.name ?? "",
      accountName: account?.name ?? "",
      date,
      wasEdit: false,
    });
    setStep("done");
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    commit();
  };

  const close = () => {
    setStep("form");
    setDone(null);
    onClose();
  };

  const footer =
    step === "form" ? (
      <>
        <Button variant="secondary" onClick={close}>
          Cancel
        </Button>
        <Button type="submit" form="quick-tx-form" disabled={accounts.length === 0}>
          {editing ? "Save changes" : type === "transfer" ? "Move money" : "Save transaction"}
        </Button>
      </>
    ) : (
      <>
        <Button variant="secondary" onClick={() => setStep("form")}>
          <ArrowCounterClockwise size={16} /> Add another
        </Button>
        {done && done.saved >= 1 ? (
          <Link
            href={`/goals?add=${Math.round(done.saved)}`}
            onClick={close}
            className="inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-full bg-brand px-5 text-sm font-semibold text-white transition hover:bg-brand-deep active:scale-[0.98]"
          >
            <ShieldCheck size={16} weight="bold" /> Put in a goal
          </Link>
        ) : (
          <Button onClick={close}>Done</Button>
        )}
      </>
    );

  return (
    <Sheet
      open={open}
      onClose={close}
      title={editing ? "Edit transaction" : step === "done" ? "Saved" : "Add transaction"}
      description={editing ? `Recorded on ${formatBs(fromBsKey(editing.date))}` : undefined}
      footer={footer}
    >
      {state.accounts.length === 0 ? (
        <p className="text-sm text-ink-soft">
          Add an account first on the{" "}
          <Link href="/accounts" className="font-medium text-brand underline underline-offset-2" onClick={close}>
            Accounts page
          </Link>
          .
        </p>
      ) : step === "done" && done ? (
        <DonePanel done={done} />
      ) : (
        <form id="quick-tx-form" onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <Segmented options={TYPE_OPTIONS} value={type} onChange={switchType} className="grid w-full grid-cols-3" ariaLabel="Transaction type" />

          <Field label="Amount (NPR)" htmlFor="tx-amount" error={errors.amount}>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 font-display text-xl font-semibold text-muted">Rs.</span>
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

          {previewSave >= 1 && parsedAmount !== null ? (
            <p className="-mt-1 inline-flex items-center gap-1.5 self-start rounded-full bg-brand-soft px-3 py-1.5 text-[12px] font-semibold text-brand-deep">
              <ArrowCircleUp size={14} weight="fill" />
              {formatNpr(previewSave)} goes to Save automatically
            </p>
          ) : null}

          {type === "transfer" ? (
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-2">
                <span className="text-sm font-semibold text-ink">Move from</span>
                <AccountChips accounts={allAccounts} value={accountId} onChange={setAccountId} />
              </div>
              <div className="flex flex-col gap-2">
                <span className="text-sm font-semibold text-ink">Move to</span>
                <AccountChips accounts={allAccounts} value={toAccountId} onChange={setToAccountId} />
              </div>
              {errors.account || errors.toAccount ? (
                <p className="text-xs font-medium text-expense" role="alert">
                  {errors.account ?? errors.toAccount}
                </p>
              ) : null}
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <span className="text-sm font-semibold text-ink">Category</span>
              {categories.length === 0 ? (
                <p className="text-sm text-ink-soft">
                  No {type} categories yet.{" "}
                  <Link href="/settings" className="font-medium text-brand underline underline-offset-2" onClick={close}>
                    Add one in Settings
                  </Link>
                  .
                </p>
              ) : (
                <div role="radiogroup" aria-label="Category" className="grid grid-cols-3 gap-2">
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
                          "flex min-h-[72px] flex-col items-center justify-center gap-1.5 rounded-2xl border px-1.5 py-2 text-center text-[12px] leading-tight font-medium transition active:scale-[0.97]",
                          active
                            ? "border-brand bg-brand-soft text-brand-deep"
                            : "border-line bg-surface text-ink-soft hover:border-line-strong hover:text-ink",
                        )}
                      >
                        <span
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                          style={{ background: `${c.color}1a`, color: c.color }}
                        >
                          <CategoryIcon name={c.icon} size={18} weight="fill" />
                        </span>
                        <span className="line-clamp-2">{c.name}</span>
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
          )}

          {/* Paid from / deposited to: one line, remembered between entries. */}
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => setShowDetails((v) => !v)}
              aria-expanded={showDetails}
              className="flex items-center justify-between rounded-2xl bg-surface-2 px-3.5 py-3 text-left transition active:scale-[0.99]"
            >
              <span className="min-w-0">
                <span className="block text-[11px] font-medium text-muted">
                  {type === "income" ? "Into" : type === "expense" ? "Paid from" : "Account"}
                </span>
                <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                  <Wallet size={15} className="text-brand" />
                  {state.accounts.find((a) => a.id === accountId)?.name ?? "Choose account"}
                  <span className="font-normal text-muted">· {formatBs(fromBsKey(date))}</span>
                </span>
              </span>
              <span className="shrink-0 text-[12px] font-semibold text-brand">{showDetails ? "Fewer options" : "Change"}</span>
            </button>

            {showDetails ? (
              <div className="flex flex-col gap-3 rounded-2xl border border-line p-3">
                {errors.account ? <p className="text-xs font-medium text-expense">{errors.account}</p> : null}
                <AccountChips accounts={accounts} value={accountId} onChange={setAccountId} />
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
              </div>
            ) : null}
          </div>
        </form>
      )}
    </Sheet>
  );
}

function AccountChips({ accounts, value, onChange }: { accounts: Account[]; value: string; onChange: (id: string) => void }) {
  return (
    <div role="radiogroup" aria-label="Account" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {accounts.map((a) => {
        const active = a.id === value;
        return (
          <button
            key={a.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(a.id)}
            className={cn(
              "flex min-h-11 items-center gap-2 rounded-2xl border px-3 py-2 text-left text-[13px] font-semibold transition active:scale-[0.98]",
              active ? "border-brand bg-brand-soft text-brand-deep" : "border-line bg-surface text-ink-soft hover:border-line-strong hover:text-ink",
            )}
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg" style={{ background: `${a.color}18`, color: a.color }}>
              <AccountIcon type={a.type} size={15} />
            </span>
            <span className="truncate">{a.name}</span>
          </button>
        );
      })}
    </div>
  );
}

function DonePanel({ done }: { done: DoneInfo }) {
  const { state, fmt } = useFin();
  return (
    <div className="flex flex-col items-center pb-2 text-center">
      <span
        className={cn(
          "flex h-16 w-16 items-center justify-center rounded-full",
          done.kind === "income" ? "bg-brand text-white" : "bg-expense text-white",
        )}
        aria-hidden="true"
      >
        {done.kind === "income" ? <ArrowDownLeft size={28} weight="bold" /> : <Check size={28} weight="bold" />}
      </span>
      <p className="font-display mt-4 text-[34px] leading-none font-semibold text-ink">
        {done.kind === "income" ? "+" : "−"}
        {fmt(done.amount)}
      </p>
      <p className="mt-1.5 text-sm text-ink-soft">
        {done.categoryName} · {done.accountName}
      </p>

      {done.saved >= 1 ? (
        <div className="mt-5 flex w-full items-start gap-3 rounded-[22px] bg-brand-soft p-4 text-left">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand text-white">
            <ArrowCircleUp size={20} weight="fill" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-brand-deep">{fmt(done.saved)} moved to Save</span>
            <span className="mt-0.5 block text-[13px] leading-relaxed text-ink-soft">
              {state.settings.autoSave.percent > 0 ? `${state.settings.autoSave.percent}% of this expense` : "Round-up"}
              {state.settings.autoSave.roundUp && state.settings.autoSave.percent > 0 ? " plus the round-up" : ""} went from{" "}
              {done.accountName} into your hidden Save account.
            </span>
          </span>
        </div>
      ) : (
        <div className="mt-5 flex w-full items-start gap-3 rounded-[22px] bg-surface-2 p-4 text-left">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface text-brand">
            <HandCoins size={19} />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-ink">Nothing saved on this one</span>
            <span className="mt-0.5 block text-[13px] leading-relaxed text-ink-soft">
              <Link href="/settings#auto-save" className="font-semibold text-brand underline underline-offset-2">
                Turn on expense saving
              </Link>{" "}
              to set aside a percent of every spend automatically.
            </span>
          </span>
        </div>
      )}
    </div>
  );
}
