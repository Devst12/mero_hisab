"use client";

// Dialog forms copy their values into local state when they open; that sync-on-open is intentional.
/* eslint-disable react-hooks/set-state-in-effect */

import {
  ArrowCircleUp,
  ArrowsClockwise,
  CalendarBlank,
  DeviceMobile,
  DownloadSimple,
  Fingerprint,
  Info,
  PencilSimple,
  Plus,
  ShieldCheck,
  Trash,
  UploadSimple,
  WarningCircle,
} from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useAppLock } from "@/components/app-lock";
import { CategoryIcon, ICON_CHOICES } from "@/components/category-icon";
import { PageHeader, PageSkeleton } from "@/components/page-header";
import { useToast } from "@/components/toast";
import { Button, Card, CardHeader, ConfirmDialog, Field, IconButton, Modal, inputClass } from "@/components/ui";
import { platformAuthenticatorAvailable } from "@/lib/applock";
import { describeAutoSave } from "@/lib/autosave";
import { formatNpr } from "@/lib/format";
import { adToBs, formatBs, formatBsNepali, todayBs, toBsKey } from "@/lib/bs";
import { cn } from "@/lib/cn";
import { downloadFile, parseState, stateToCsv, stateToJson } from "@/lib/storage";
import { useFin } from "@/lib/store";
import { CATEGORY_COLORS, type Category, type FinState } from "@/lib/types";

function Switch({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-start justify-between gap-4 rounded-2xl px-2 py-3 text-left transition hover:bg-surface-2"
    >
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-ink">{label}</span>
        <span className="mt-0.5 block text-[13px] leading-relaxed text-ink-soft">{description}</span>
      </span>
      <span className={cn("relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors", checked ? "bg-brand" : "bg-line-strong")}>
        <span
          className={cn(
            "absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.25)] transition-transform",
            checked ? "translate-x-[22px]" : "translate-x-0.5",
          )}
        />
      </span>
    </button>
  );
}

export default function SettingsPage() {
  const { state, ready, storageOk, setSettings, setAutoSave, addCategory, updateCategory, deleteCategory, replaceState, resetAll } = useFin();
  const { toast } = useToast();
  const today = todayBs();

  // Category dialog
  const [catOpen, setCatOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [catName, setCatName] = useState("");
  const [catType, setCatType] = useState<"expense" | "income">("expense");
  const [catIcon, setCatIcon] = useState("basket");
  const [catColor, setCatColor] = useState<string>(CATEGORY_COLORS[0]);
  const [catError, setCatError] = useState<string | null>(null);
  const [deletingCat, setDeletingCat] = useState<Category | null>(null);

  // Data actions
  const fileRef = useRef<HTMLInputElement>(null);
  const [pendingImport, setPendingImport] = useState<FinState | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  // Fingerprint lock
  const lock = useAppLock();
  const [lockSupported, setLockSupported] = useState<boolean | null>(null);

  // Auto-save inputs are drafts until the user edits them; they save on blur/Enter or with the button.
  const [dailyDraft, setDailyDraft] = useState<string | null>(null);
  const [percentDraft, setPercentDraft] = useState<string | null>(null);

  const autoSave = state.settings.autoSave;
  const dailyValue = dailyDraft ?? String(autoSave.dailyAmount);
  const percentValue = percentDraft ?? String(autoSave.percent);

  const commitDaily = () => {
    if (dailyDraft === null) return;
    const n = Math.round(Number(dailyDraft.replace(/[,\s]/g, "")));
    setDailyDraft(null);
    if (!Number.isFinite(n) || n < 0) {
      toast("Enter a daily amount of 0 or more", "error");
      return;
    }
    setAutoSave({ dailyAmount: Math.min(100_000_000, n) });
    toast(n > 0 ? `Daily saving set to ${formatNpr(n)}` : "Daily saving turned off");
  };

  const commitPercent = () => {
    if (percentDraft === null) return;
    const n = Number(percentDraft.replace(/[,\s]/g, ""));
    setPercentDraft(null);
    if (!Number.isFinite(n) || n < 0 || n > 100) {
      toast("Enter a percent between 0 and 100", "error");
      return;
    }
    const rounded = Math.round(n * 100) / 100;
    setAutoSave({ percent: rounded });
    toast(rounded > 0 ? `Saving ${rounded}% of every expense` : "Expense saving turned off");
  };

  useEffect(() => {
    if (!catOpen) return;
    setCatError(null);
    if (editingCat) {
      setCatName(editingCat.name);
      setCatType(editingCat.type);
      setCatIcon(editingCat.icon);
      setCatColor(editingCat.color);
    } else {
      setCatName("");
      setCatType("expense");
      setCatIcon("basket");
      setCatColor(CATEGORY_COLORS[state.categories.length % CATEGORY_COLORS.length]);
    }
  }, [catOpen, editingCat, state.categories.length]);

  useEffect(() => {
    let alive = true;
    void platformAuthenticatorAvailable().then((ok) => {
      if (alive) setLockSupported(ok);
    });
    return () => {
      alive = false;
    };
  }, []);

  if (!ready) return <PageSkeleton />;

  const expenseCats = state.categories.filter((c) => c.type === "expense");
  const incomeCats = state.categories.filter((c) => c.type === "income");

  const openNewCat = () => {
    setEditingCat(null);
    setCatOpen(true);
  };
  const openEditCat = (c: Category) => {
    setEditingCat(c);
    setCatOpen(true);
  };

  const saveCategory = (event: FormEvent) => {
    event.preventDefault();
    const name = catName.trim();
    if (!name) {
      setCatError("Give the category a name.");
      return;
    }
    const clash = state.categories.some((c) => c.id !== editingCat?.id && c.type === catType && c.name.toLowerCase() === name.toLowerCase());
    if (clash) {
      setCatError(`A ${catType} category called "${name}" already exists.`);
      return;
    }
    if (editingCat) {
      updateCategory(editingCat.id, { name, type: catType, icon: catIcon, color: catColor });
      toast("Category updated");
    } else {
      addCategory({ name, type: catType, icon: catIcon, color: catColor, budget: null });
      toast("Category added");
    }
    setCatOpen(false);
  };

  const requestDeleteCat = (c: Category) => {
    const used = state.transactions.filter((t) => t.categoryId === c.id).length;
    if (used > 0) {
      toast(`${c.name} is used by ${used} transaction${used === 1 ? "" : "s"}. Delete those first.`, "error");
      return;
    }
    setDeletingCat(c);
  };

  const exportJson = () => {
    downloadFile(`hisab-backup-${toBsKey(today)}.json`, stateToJson(state), "application/json");
    toast("Backup downloaded");
  };

  const exportCsv = () => {
    if (state.transactions.length === 0) {
      toast("No transactions to export yet", "info");
      return;
    }
    downloadFile(`hisab-transactions-${toBsKey(today)}.csv`, stateToCsv(state), "text/csv;charset=utf-8");
    toast("CSV downloaded");
  };

  const onFilePicked = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseState(JSON.parse(text));
      if (!parsed) {
        toast("That file is not a valid Hisab backup.", "error");
        return;
      }
      setPendingImport(parsed);
    } catch {
      toast("Could not read that file as JSON.", "error");
    }
  };

  const hasData = state.transactions.length > 0 || state.goals.length > 0;

  const turnOnLock = async () => {
    const ok = await lock.enable();
    toast(ok ? "Fingerprint lock is on" : "Fingerprint lock was not turned on", ok ? "success" : "error");
  };

  const turnOffLock = async () => {
    const ok = await lock.disable();
    toast(ok ? "Fingerprint lock is off" : "Fingerprint not confirmed", ok ? "success" : "error");
  };

  const enrolledOn = lock.config
    ? (() => {
        const d = new Date(lock.config.createdAt);
        return formatBs(adToBs(d.getFullYear(), d.getMonth() + 1, d.getDate()));
      })()
    : "";

  return (
    <div className="animate-fade">
      <PageHeader title="Settings" subtitle="Auto-save, fingerprint lock, your name, categories, and a backup of everything." />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Profile" subtitle="Used for the greeting on your dashboard." />
          <div className="px-5 pb-5 pt-4">
            <Field label="Your name" htmlFor="set-name" hint="Leave empty to just see “Namaste”.">
              <input
                id="set-name"
                type="text"
                maxLength={40}
                placeholder="e.g. Sita"
                value={state.settings.name}
                onChange={(e) => setSettings({ name: e.target.value })}
                className={inputClass}
              />
            </Field>
          </div>
        </Card>

        <Card>
          <CardHeader title="Display" subtitle="Privacy and how dates read." />
          <div className="flex flex-col px-4 pb-4 pt-2">
            <Switch
              checked={state.settings.hideAmounts}
              onChange={(v) => setSettings({ hideAmounts: v })}
              label="Hide amounts"
              description="Replaces every rupee figure with dots — handy when someone is looking over your shoulder. The hidden Save account has its own eye button on the Home and Accounts pages."
            />
            <Switch
              checked={state.settings.nepaliNumerals}
              onChange={(v) => setSettings({ nepaliNumerals: v })}
              label="Nepali numerals"
              description="Show Devanagari digits for the BS date in the header (१५ पुष २०८३). Amounts stay in 0–9."
            />
          </div>
        </Card>

        <Card id="auto-save" className="scroll-mt-24 lg:col-span-2">
          <CardHeader
            title="Auto-save"
            subtitle="Set money aside without lifting a finger. Everything saved goes to a hidden Save account, out of your spendable total."
            action={
              <span className="inline-flex h-9 items-center gap-1.5 rounded-full bg-brand-soft px-3 text-xs font-semibold text-brand-deep">
                <ArrowCircleUp size={14} weight="fill" /> {describeAutoSave(autoSave)}
              </span>
            }
          />
          <div className="px-5 pb-5 pt-2">
            <div className="flex flex-col gap-1">
              <Switch
                checked={autoSave.enabled}
                onChange={(v) => setAutoSave({ enabled: v })}
                label="Automatic saving is on"
                description="The master switch for everything below. Turning it off stops both the daily saving and the saving from expenses."
              />
              <div className={cn("flex flex-col gap-1 transition-opacity", !autoSave.enabled && "pointer-events-none opacity-45")}>
                <div className="flex flex-col gap-3 rounded-2xl bg-surface-2/70 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">Save a fixed amount every day</p>
                    <p className="mt-0.5 text-[13px] leading-relaxed text-ink-soft">
                      Moves this much from your main account into Save once a day, the first time you open Hisab. Never twice a day, and if your
                      account is short nothing happens — you get a reminder instead.
                    </p>
                  </div>
                  <div className="relative w-full shrink-0 sm:w-36">
                    <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm font-medium text-muted">Rs.</span>
                    <input
                      id="auto-daily"
                      aria-label="Daily saving amount"
                      inputMode="numeric"
                      autoComplete="off"
                      value={dailyValue}
                      disabled={!autoSave.enabled}
                      onChange={(e) => setDailyDraft(e.target.value)}
                      onBlur={commitDaily}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") e.currentTarget.blur();
                      }}
                      className={cn(inputClass, "tnum h-11 pl-10 text-base font-semibold")}
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-3 rounded-2xl bg-surface-2/70 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">Save a percent of every expense</p>
                    <p className="mt-0.5 text-[13px] leading-relaxed text-ink-soft">
                      When you record a spend, that share moves from the same account into Save as its own transfer. Edit or delete the spend and
                      its saving follows.
                    </p>
                  </div>
                  <div className="relative w-full shrink-0 sm:w-36">
                    <input
                      id="auto-percent"
                      aria-label="Percent of each expense"
                      inputMode="decimal"
                      autoComplete="off"
                      value={percentValue}
                      disabled={!autoSave.enabled}
                      onChange={(e) => setPercentDraft(e.target.value)}
                      onBlur={commitPercent}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") e.currentTarget.blur();
                      }}
                      className={cn(inputClass, "tnum h-11 pr-9 text-base font-semibold")}
                    />
                    <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-sm font-medium text-muted">%</span>
                  </div>
                </div>

                <Switch
                  checked={autoSave.roundUp}
                  onChange={(v) => setAutoSave({ roundUp: v })}
                  label="Round every expense up to the next Rs. 10"
                  description="The difference is saved too. A Rs. 237 expense saves the round-up of Rs. 3 on top of the percent."
                />
              </div>
            </div>
            <p className="mt-3 rounded-2xl bg-marigold-soft px-3.5 py-2.5 text-[12px] leading-relaxed text-warn">
              The Save account is hidden from your balance and account list. To take money back out, record a Transfer from Save to one of your
              accounts.
            </p>
          </div>
        </Card>

        <Card id="app-lock" className="scroll-mt-24 lg:col-span-2">
          <CardHeader title="App lock" subtitle="Open Hisab with your fingerprint. Nothing else." />
          <div className="px-5 pb-5 pt-4">
            {lockSupported === null ? (
              <p className="text-sm text-muted">Checking this device…</p>
            ) : !lockSupported ? (
              <p className="flex items-start gap-2.5 text-sm leading-relaxed text-ink-soft">
                <Info size={19} className="mt-0.5 shrink-0 text-muted" />
                <span>
                  Fingerprint lock is not available here. It needs Hisab opened over HTTPS (or localhost) on a phone or computer
                  that has a fingerprint sensor set up. When you install Hisab from an HTTPS link, this switch appears.
                </span>
              </p>
            ) : lock.config ? (
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-deep">
                    <Fingerprint size={22} weight="duotone" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">Fingerprint lock is on</p>
                    <p className="mt-1 max-w-[62ch] text-[13px] leading-relaxed text-ink-soft">
                      Set up on this device ({lock.config.deviceLabel}) on {enrolledOn}. Hisab asks for your fingerprint on
                      every refresh and reopen. There is no PIN or passcode inside Hisab.
                    </p>
                  </div>
                </div>
                <Button variant="secondary" onClick={() => void turnOffLock()} disabled={lock.busy}>
                  <Fingerprint size={17} /> {lock.busy ? "Waiting for fingerprint…" : "Turn off lock"}
                </Button>
              </div>
            ) : (
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-2 text-brand">
                    <Fingerprint size={22} weight="duotone" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">Fingerprint lock is off</p>
                    <p className="mt-1 max-w-[62ch] text-[13px] leading-relaxed text-ink-soft">
                      Turn it on and Hisab opens only after this phone confirms your fingerprint. No PIN, no passcode, no reset
                      code: if the fingerprint stops working, the only way forward is erasing Hisab and starting over. Your
                      fingerprint never leaves the phone.
                    </p>
                  </div>
                </div>
                <Button onClick={() => void turnOnLock()} disabled={lock.busy}>
                  <Fingerprint size={17} weight="bold" /> {lock.busy ? "Waiting for fingerprint…" : "Turn on fingerprint lock"}
                </Button>
              </div>
            )}
            {lock.error ? (
              <p
                role="alert"
                className="mt-3 flex items-start gap-2 rounded-2xl bg-expense-soft px-3.5 py-2.5 text-sm leading-snug text-expense"
              >
                <WarningCircle size={18} weight="fill" className="mt-0.5 shrink-0" />
                <span>{lock.error}</span>
              </p>
            ) : null}
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Sync and install" subtitle="Two things that make Hisab feel like a phone app." />
          <div className="grid gap-2 px-4 pb-4 pt-3 sm:grid-cols-2">
            <Link
              href="/sync"
              className="flex items-center gap-3 rounded-2xl border border-line bg-surface-2/60 px-4 py-3.5 transition hover:border-line-strong hover:bg-surface-2"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface text-brand">
                <ArrowsClockwise size={19} />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-ink">Sync between phones</span>
                <span className="mt-0.5 block text-xs leading-snug text-ink-soft">No account. Send a ledger with a code.</span>
              </span>
            </Link>
            <Link
              href="/more#install"
              className="flex items-center gap-3 rounded-2xl border border-line bg-surface-2/60 px-4 py-3.5 transition hover:border-line-strong hover:bg-surface-2"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface text-brand">
                <DeviceMobile size={19} />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-ink">Install on your phone</span>
                <span className="mt-0.5 block text-xs leading-snug text-ink-soft">Home-screen app with offline support.</span>
              </span>
            </Link>
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader
            title="Categories"
            subtitle="Your own labels for income and spending. Budgets for expense categories live on the Budgets page."
            action={
              <Button size="sm" variant="secondary" onClick={openNewCat}>
                <Plus size={14} weight="bold" /> Add category
              </Button>
            }
          />
          <div className="grid gap-6 px-5 pb-5 pt-4 md:grid-cols-2">
            {[
              { title: "Expense categories", items: expenseCats },
              { title: "Income categories", items: incomeCats },
            ].map((group) => (
              <div key={group.title}>
                <h4 className="text-sm font-semibold text-ink-soft">{group.title}</h4>
                <ul className="mt-2 divide-y divide-line">
                  {group.items.map((c) => (
                    <li key={c.id} className="group flex items-center gap-3 py-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl" style={{ background: `${c.color}16`, color: c.color }}>
                        <CategoryIcon name={c.icon} size={16} weight="fill" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-ink">{c.name}</span>
                        {c.type === "expense" && c.budget ? <span className="tnum block text-xs text-muted">Budget Rs. {c.budget.toLocaleString("en-IN")}/month</span> : null}
                      </span>
                      <span className="flex shrink-0 gap-0.5 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                        <IconButton label={`Edit ${c.name}`} onClick={() => openEditCat(c)}>
                          <PencilSimple size={15} />
                        </IconButton>
                        <IconButton label={`Delete ${c.name}`} tone="danger" onClick={() => requestDeleteCat(c)}>
                          <Trash size={15} />
                        </IconButton>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader
            title="Your data"
            subtitle={`Stored only in this browser${storageOk ? "" : " — currently blocked"}. Back it up before clearing browser data.`}
          />
          <div className="flex flex-wrap gap-2 px-5 pb-5 pt-4">
            <Button variant="secondary" onClick={exportJson}>
              <DownloadSimple size={16} /> Export backup (JSON)
            </Button>
            <Button variant="secondary" onClick={exportCsv}>
              <DownloadSimple size={16} /> Export transactions (CSV)
            </Button>
            <Button variant="secondary" onClick={() => fileRef.current?.click()}>
              <UploadSimple size={16} /> Import backup
            </Button>
            <input ref={fileRef} type="file" accept=".json,application/json" onChange={onFilePicked} className="hidden" aria-hidden="true" tabIndex={-1} />
            <Button
              variant="dangerGhost"
              onClick={() => setConfirmReset(true)}
              disabled={!hasData}
            >
              <Trash size={16} /> Reset everything
            </Button>
          </div>
          <div className="flex flex-col gap-2 border-t border-line px-5 py-4 text-[13px] leading-relaxed text-ink-soft">
            <p className="flex items-start gap-2">
              <ShieldCheck size={17} className="mt-0.5 shrink-0 text-brand" />
              <span>
                No account, no server, no analytics. Transactions, accounts, budgets and goals live in localStorage under the key{" "}
                <code className="rounded bg-ink/[0.06] px-1.5 py-0.5 font-mono text-xs">hisab.v1</code>. Nothing leaves this phone
                unless you send a sync code.
              </span>
            </p>
            <p className="flex items-start gap-2">
              <CalendarBlank size={17} className="mt-0.5 shrink-0 text-brand" />
              <span>
                Dates use the Bikram Sambat calendar (BS 2000–2090), Sunday-first weeks, with Nepali month and weekday names. Today is{" "}
                <span className="font-medium text-ink">
                  {formatBs(today)} <span className="np" lang="ne">({formatBsNepali(today)})</span>
                </span>
                . Future months from BS 2084 are projections and may shift by a day once the official calendar is published.
              </span>
            </p>
          </div>
        </Card>
      </div>

      {/* Category modal */}
      <Modal
        open={catOpen}
        onClose={() => setCatOpen(false)}
        title={editingCat ? "Edit category" : "Add category"}
        description="Pick a name, whether it is income or expense, an icon and a colour."
        footer={
          <>
            <Button variant="secondary" onClick={() => setCatOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="category-form">
              {editingCat ? "Save changes" : "Add category"}
            </Button>
          </>
        }
      >
        <form id="category-form" onSubmit={saveCategory} className="flex flex-col gap-4" noValidate>
          <Field label="Name" htmlFor="cat-name" error={catError}>
            <input
              id="cat-name"
              data-autofocus
              type="text"
              maxLength={32}
              placeholder="e.g. Chiya & snacks"
              value={catName}
              onChange={(e) => {
                setCatName(e.target.value);
                if (catError) setCatError(null);
              }}
              className={cn(inputClass, catError && "border-expense")}
            />
          </Field>

          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-medium text-ink">Type</span>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Category type">
              {(["expense", "income"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  role="radio"
                  aria-checked={catType === t}
                  onClick={() => setCatType(t)}
                  className={cn(
                    "h-10 rounded-xl border text-sm font-medium capitalize transition active:scale-[0.98]",
                    catType === t ? "border-brand bg-brand-soft text-brand-deep" : "border-line bg-surface text-ink-soft hover:border-line-strong hover:text-ink",
                  )}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-medium text-ink">Icon</span>
            <div className="grid max-h-40 grid-cols-6 gap-1.5 overflow-y-auto rounded-xl border border-line bg-surface-2 p-2 sm:grid-cols-8" role="radiogroup" aria-label="Category icon">
              {ICON_CHOICES.map((choice) => (
                <button
                  key={choice.key}
                  type="button"
                  role="radio"
                  aria-checked={catIcon === choice.key}
                  aria-label={choice.label}
                  title={choice.label}
                  onClick={() => setCatIcon(choice.key)}
                  className={cn(
                    "flex h-9 items-center justify-center rounded-lg transition active:scale-95",
                    catIcon === choice.key ? "bg-brand text-white" : "text-ink-soft hover:bg-ink/[0.06] hover:text-ink",
                  )}
                >
                  <CategoryIcon name={choice.key} size={18} />
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-medium text-ink">Colour</span>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Category colour">
              {CATEGORY_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={catColor === c}
                  aria-label={`Colour ${c}`}
                  onClick={() => setCatColor(c)}
                  className={cn("h-8 w-8 rounded-full transition active:scale-95", catColor === c ? "ring-2 ring-ink ring-offset-2 ring-offset-surface" : "hover:scale-105")}
                  style={{ background: c }}
                />
              ))}
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deletingCat !== null}
        onClose={() => setDeletingCat(null)}
        onConfirm={() => {
          if (deletingCat) {
            const ok = deleteCategory(deletingCat.id);
            toast(ok ? "Category deleted" : "Could not delete: category has transactions", ok ? "success" : "error");
            setDeletingCat(null);
          }
        }}
        title={deletingCat ? `Delete "${deletingCat.name}"?` : "Delete category?"}
        description="The category has no transactions, so nothing else changes."
        confirmLabel="Delete category"
      />

      <ConfirmDialog
        open={pendingImport !== null}
        onClose={() => setPendingImport(null)}
        onConfirm={() => {
          if (pendingImport) {
            replaceState(pendingImport);
            toast("Backup restored");
            setPendingImport(null);
          }
        }}
        title="Replace everything with this backup?"
        description={
          pendingImport
            ? `The backup has ${pendingImport.transactions.length} transactions, ${pendingImport.accounts.length} accounts and ${pendingImport.goals.length} goals. Your current data will be replaced.`
            : ""
        }
        confirmLabel="Restore backup"
        tone="primary"
      />

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={() => {
          resetAll();
          toast("Everything reset", "info");
        }}
        title="Reset everything?"
        description="All transactions, accounts, budgets, goals and categories are removed and the defaults are restored. Export a backup first if you might want it back."
        confirmLabel="Reset everything"
      />
    </div>
  );
}
