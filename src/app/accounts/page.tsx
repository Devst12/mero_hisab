"use client";

// Dialog forms copy their values into local state when they open; that sync-on-open is intentional.
/* eslint-disable react-hooks/set-state-in-effect */

import { Eye, EyeSlash, PencilSimple, Plus, Trash, Wallet } from "@phosphor-icons/react";
import { useEffect, useState, type FormEvent } from "react";
import { AccountIcon } from "@/components/category-icon";
import { PageHeader, PageSkeleton } from "@/components/page-header";
import { useToast } from "@/components/toast";
import { Button, Card, ConfirmDialog, EmptyState, Field, IconButton, Modal, inputClass } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatNpr } from "@/lib/format";
import { spendableAccounts } from "@/lib/autosave";
import { accountBalance, savedBalance, totalBalance } from "@/lib/selectors";
import { useFin } from "@/lib/store";
import { ACCOUNT_COLORS, ACCOUNT_TYPE_LABEL, type Account, type AccountType } from "@/lib/types";

const ACCOUNT_TYPES: AccountType[] = ["cash", "bank", "wallet", "savings", "credit"];

function parseBalance(input: string): number | null {
  const cleaned = input.replace(/[,\s]/g, "").replace(/^rs\.?/i, "");
  if (cleaned === "" || cleaned === "-") return null;
  const n = Number(cleaned);
  if (!Number.isFinite(n)) return null;
  return Math.round(n * 100) / 100;
}

export default function AccountsPage() {
  const { state, ready, fmt, addAccount, updateAccount, deleteAccount } = useFin();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Account | null>(null);
  const [deleting, setDeleting] = useState<Account | null>(null);
  const [showSave, setShowSave] = useState(false);

  const [name, setName] = useState("");
  const [type, setType] = useState<AccountType>("bank");
  const [opening, setOpening] = useState("0");
  const [color, setColor] = useState<string>(ACCOUNT_COLORS[0]);
  const [errors, setErrors] = useState<{ name?: string; opening?: string }>({});

  useEffect(() => {
    if (!open) return;
    setErrors({});
    if (editing) {
      setName(editing.name);
      setType(editing.type);
      setOpening(String(editing.openingBalance));
      setColor(editing.color);
    } else {
      setName("");
      setType("bank");
      setOpening("0");
      setColor(ACCOUNT_COLORS[state.accounts.length % ACCOUNT_COLORS.length]);
    }
  }, [open, editing, state.accounts.length]);

  if (!ready) return <PageSkeleton />;

  const total = totalBalance(state);
  const spendable = spendableAccounts(state);
  const vault = state.accounts.find((a) => a.vault);
  const saved = savedBalance(state);
  const openNew = () => {
    setEditing(null);
    setOpen(true);
  };
  const openEdit = (account: Account) => {
    setEditing(account);
    setOpen(true);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next: typeof errors = {};
    if (!name.trim()) next.name = "Give the account a name.";
    const parsed = parseBalance(opening);
    if (parsed === null) next.opening = "Enter a number (0 is fine).";
    if (Object.keys(next).length > 0 || parsed === null) {
      setErrors(next);
      return;
    }
    const payload = { name: name.trim(), type, openingBalance: parsed, color };
    if (editing) {
      updateAccount(editing.id, payload);
      toast("Account updated");
    } else {
      addAccount(payload);
      toast("Account added");
    }
    setOpen(false);
  };

  const requestDelete = (account: Account) => {
    const used = state.transactions.filter((t) => t.accountId === account.id || t.toAccountId === account.id).length;
    if (used > 0) {
      toast(`${account.name} is used by ${used} transaction${used === 1 ? "" : "s"}. Delete those first.`, "error");
      return;
    }
    setDeleting(account);
  };

  return (
    <div className="animate-fade">
      <PageHeader
        title="Accounts"
        subtitle="Where your money lives. Add one for each bank, wallet or cash you use — the balance updates with every entry."
        actions={
          <Button onClick={openNew}>
            <Plus size={16} weight="bold" /> Add account
          </Button>
        }
      />

      <Card className="mb-5 flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-soft text-brand">
            <Wallet size={22} />
          </span>
          <div>
            <p className="text-[13px] font-medium text-ink-soft">Total balance</p>
            <p className="tnum font-display text-[34px] leading-none font-semibold tracking-tight text-ink">{fmt(total)}</p>
          </div>
        </div>
        <p className="max-w-[42ch] text-xs leading-relaxed text-muted">
          Spendable money across your accounts. Money you set aside is kept in the hidden Save account below.
        </p>
      </Card>

      {vault ? (
        <section className="mb-5 rounded-[28px] border border-line bg-sidebar p-5 text-cream" aria-label="Hidden Save account">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10 text-[#f0c36b]">
                <span className="font-display text-[20px] leading-none font-semibold">Rs</span>
              </span>
              <div>
                <p className="text-sm font-semibold">Save · hidden account</p>
                <p className="mt-0.5 text-xs text-cream/60">Only automatic savings go in here. It stays out of your spendable total.</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowSave((v) => !v)}
              aria-label={showSave ? "Hide Save balance" : "Show Save balance"}
              aria-pressed={showSave}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-cream/70 transition hover:bg-white/10 hover:text-cream"
            >
              {showSave ? <Eye size={19} /> : <EyeSlash size={19} />}
            </button>
          </div>
          <p className="tnum font-display mt-4 text-[38px] leading-none font-semibold tracking-tight">{showSave ? fmt(saved) : "Rs. •••••"}</p>
          <p className="mt-2 text-xs text-cream/55">To take money out, record a Transfer from Save to one of your other accounts.</p>
        </section>
      ) : null}

      {spendable.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Wallet size={22} />}
            title="No accounts yet"
            description="Add where your money lives — cash, a bank account, or a wallet like eSewa or Khalti."
            action={
              <Button onClick={openNew}>
                <Plus size={16} weight="bold" /> Add account
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {spendable.map((account) => {
            const balance = accountBalance(account, state.transactions);
            const count = state.transactions.filter((t) => t.accountId === account.id || t.toAccountId === account.id).length;
            return (
              <Card key={account.id} className="animate-rise group relative overflow-hidden p-5">
                <span className="absolute inset-x-0 top-0 h-1" style={{ background: account.color }} aria-hidden="true" />
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                      style={{ background: `${account.color}18`, color: account.color }}
                    >
                      <AccountIcon type={account.type} size={20} />
                    </span>
                    <div className="min-w-0">
                      <h3 className="truncate text-[15px] font-semibold tracking-tight text-ink">{account.name}</h3>
                      <p className="text-xs text-muted">{ACCOUNT_TYPE_LABEL[account.type]}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-0.5 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                    <IconButton label={`Edit ${account.name}`} onClick={() => openEdit(account)}>
                      <PencilSimple size={16} />
                    </IconButton>
                    <IconButton label={`Delete ${account.name}`} tone="danger" onClick={() => requestDelete(account)}>
                      <Trash size={16} />
                    </IconButton>
                  </div>
                </div>
                <p className={cn("tnum font-display mt-5 text-[32px] leading-none font-semibold tracking-tight", balance < 0 ? "text-expense" : "text-ink")}>{fmt(balance)}</p>
                <p className="mt-1 text-xs text-muted">
                  {count} transaction{count === 1 ? "" : "s"} · opening {formatNpr(account.openingBalance)}
                </p>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? "Edit account" : "Add account"}
        description={editing ? "Changes recalculate the balance from all its transactions." : "Where does this money live?"}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="account-form">
              {editing ? "Save changes" : "Add account"}
            </Button>
          </>
        }
      >
        <form id="account-form" onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <Field label="Account name" htmlFor="acc-name" error={errors.name}>
            <input
              id="acc-name"
              data-autofocus
              type="text"
              maxLength={40}
              placeholder="e.g. Nabil Bank, eSewa, Cash"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
              }}
              className={inputClass}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Type" htmlFor="acc-type">
              <select id="acc-type" value={type} onChange={(e) => setType(e.target.value as AccountType)} className={inputClass}>
                {ACCOUNT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {ACCOUNT_TYPE_LABEL[t]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Opening balance (NPR)" htmlFor="acc-opening" error={errors.opening} hint="What is in it before your first recorded transaction.">
              <input
                id="acc-opening"
                inputMode="decimal"
                autoComplete="off"
                value={opening}
                onChange={(e) => {
                  setOpening(e.target.value);
                  if (errors.opening) setErrors((prev) => ({ ...prev, opening: undefined }));
                }}
                className={cn(inputClass, "tnum", errors.opening && "border-expense")}
              />
            </Field>
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-medium text-ink">Colour</span>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Account colour">
              {ACCOUNT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={color === c}
                  aria-label={`Colour ${c}`}
                  onClick={() => setColor(c)}
                  className={cn(
                    "h-8 w-8 rounded-full transition active:scale-95",
                    color === c ? "ring-2 ring-ink ring-offset-2 ring-offset-surface" : "hover:scale-105",
                  )}
                  style={{ background: c }}
                />
              ))}
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) {
            const ok = deleteAccount(deleting.id);
            toast(ok ? "Account deleted" : "Could not delete: account has transactions", ok ? "success" : "error");
            setDeleting(null);
          }
        }}
        title={deleting ? `Delete ${deleting.name}?` : "Delete account?"}
        description="The account has no transactions, so nothing else changes."
        confirmLabel="Delete account"
      />
    </div>
  );
}
