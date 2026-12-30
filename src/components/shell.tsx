"use client";

import {
  ArrowCircleUp,
  ArrowsClockwise,
  Bell,
  BellRinging,
  ChartLineUp,
  CloudCheck,
  CloudSlash,
  DotsThreeOutline,
  Eye,
  EyeSlash,
  Flag,
  GearSix,
  House,
  List,
  Plus,
  Target,
  Wallet,
  WarningCircle,
  X,
  type Icon,
} from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { BS_MONTHS_EN, formatBsNepali, fromBsKey, todayBs, toBsKey, weekdayName, type BsDate } from "@/lib/bs";
import { cn } from "@/lib/cn";
import { useFin } from "@/lib/store";
import type { Transaction } from "@/lib/types";
import { LockScreen, LockSplash, useAppLock } from "./app-lock";
import { usePwa } from "./pwa";
import { QuickAddSheet } from "./quick-add";
import { QUICK_ADD_EVENT } from "./settings-provider";
import { IconButton } from "./ui";

interface NavItem {
  href: string;
  label: string;
  icon: Icon;
}

const SIDEBAR_NAV: NavItem[] = [
  { href: "/", label: "Home", icon: House },
  { href: "/transactions", label: "Activity", icon: List },
  { href: "/accounts", label: "Accounts", icon: Wallet },
  { href: "/budgets", label: "Budgets", icon: Target },
  { href: "/goals", label: "Goals", icon: Flag },
  { href: "/reports", label: "Reports", icon: ChartLineUp },
  { href: "/sync", label: "Sync", icon: ArrowsClockwise },
  { href: "/settings", label: "Settings", icon: GearSix },
];

const MORE_PATHS = ["/more", "/accounts", "/goals", "/reports", "/sync", "/settings"];

function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

function Brand({ tone = "dark" }: { tone?: "dark" | "light" }) {
  return (
    <Link href="/" className="flex items-center gap-2.5 rounded-2xl" aria-label="Hisab home">
      <span className="np flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-sidebar text-[18px] leading-none font-bold text-cream">
        हि
      </span>
      <span className="flex flex-col leading-none">
        <span className={cn("font-display text-[26px] font-semibold tracking-tight", tone === "dark" ? "text-cream" : "text-ink")}>
          Hisab
        </span>
        <span className={cn("mt-0.5 text-[11px]", tone === "dark" ? "text-cream/55" : "text-muted")}>Bikram Sambat ledger</span>
      </span>
    </Link>
  );
}

function SidebarBody({ today, onAdd, onNavigate }: { today: BsDate | null; onAdd: () => void; onNavigate?: () => void }) {
  const pathname = usePathname();
  const { state, setSettings } = useFin();
  const { online } = usePwa();
  const hidden = state.settings.hideAmounts;

  return (
    <div className="flex h-full flex-col">
      <div className="px-1">
        <Brand tone="dark" />
      </div>

      <button
        type="button"
        onClick={onAdd}
        className="mt-6 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-cream text-sm font-semibold text-sidebar transition hover:bg-white active:scale-[0.98]"
      >
        <Plus size={17} weight="bold" /> Add expense
      </button>

      <nav className="mt-6 flex flex-col gap-0.5" aria-label="Main">
        {SIDEBAR_NAV.map((item) => {
          const active = isActive(pathname, item.href);
          const ItemIcon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-full px-3.5 py-2.5 text-sm font-medium transition",
                active ? "bg-cream text-sidebar" : "text-cream/65 hover:bg-white/[0.07] hover:text-cream",
              )}
            >
              <ItemIcon size={18} weight={active ? "fill" : "regular"} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto flex flex-col gap-3 pt-6">
        <div className="rounded-[22px] border border-white/10 bg-white/[0.045] p-4">
          <p className="text-xs text-cream/55">Today in Bikram Sambat</p>
          {today ? (
            <div className="mt-2 flex items-end gap-3">
              <span className="font-display text-[46px] leading-[0.8] font-semibold text-cream">{today.d}</span>
              <span className="pb-0.5">
                <span className="block text-sm font-semibold text-cream">
                  {BS_MONTHS_EN[today.m - 1]} {today.y}
                </span>
                <span className="np mt-0.5 block text-[12px] text-cream/60" lang="ne">
                  {weekdayName(today, true)}, {formatBsNepali(today)}
                </span>
              </span>
            </div>
          ) : (
            <div className="skeleton mt-3 h-10 rounded-lg opacity-20" />
          )}
        </div>

        <button
          type="button"
          onClick={() => setSettings({ hideAmounts: !hidden })}
          aria-pressed={hidden}
          className="flex items-center justify-between gap-2 rounded-full px-2 py-2 text-[13px] text-cream/70 transition hover:bg-white/[0.06] hover:text-cream"
        >
          <span className="flex items-center gap-2">
            {hidden ? <EyeSlash size={16} /> : <Eye size={16} />}
            {hidden ? "Show amounts" : "Hide amounts"}
          </span>
          <span aria-hidden="true" className={cn("relative h-5 w-9 rounded-full transition", hidden ? "bg-cream/85" : "bg-white/15")}>
            <span
              className={cn(
                "absolute top-0.5 h-4 w-4 rounded-full bg-sidebar transition-transform",
                hidden ? "translate-x-[18px]" : "translate-x-0.5",
              )}
            />
          </span>
        </button>

        <div className="flex items-center gap-2 px-2 text-[12px] text-cream/55">
          {online ? <CloudCheck size={15} /> : <CloudSlash size={15} />}
          {online ? "Works offline once installed" : "Offline. Entries save on this phone."}
        </div>
        <p className="px-2 text-[11px] leading-relaxed text-cream/35">
          No account. Your ledger stays on this phone until you send a sync code.
        </p>
      </div>
    </div>
  );
}

// The BS date changes at most once a day, so a string snapshot is stable enough
// for useSyncExternalStore and keeps the server render free of the current time.
const subscribeToNothing = () => () => {};

function BottomTab({
  href,
  label,
  icon: TabIcon,
  active,
}: {
  href: string;
  label: string;
  icon: Icon;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-2xl px-1 text-[11px] font-semibold transition",
        active ? "text-brand" : "text-muted hover:text-ink",
      )}
    >
      <TabIcon size={22} weight={active ? "fill" : "regular"} />
      {label}
    </Link>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return <Shell>{children}</Shell>;
}

function Shell({ children }: { children: ReactNode }) {
  const todayKey = useSyncExternalStore(
    subscribeToNothing,
    () => toBsKey(todayBs()),
    () => "",
  );
  const today: BsDate | null = todayKey ? fromBsKey(todayKey) : null;
  const pathname = usePathname();
  const { state, ready, storageOk, setSettings, notices, unread, markNoticesRead, dismissNotice } = useFin();
  const { online } = usePwa();
  const lock = useAppLock();
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [noticesOpen, setNoticesOpen] = useState(false);
  const hidden = state.settings.hideAmounts;
  const moreActive = MORE_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
  const unlocked = lock.status === "unlocked";
  console.log("DBG Shell state snapshot", { addOpen, editing: editing ? editing.id : null, unlocked, noticesOpen });

  const openAdd = useCallback((tx: Transaction | null) => {
    console.log("DBG openAdd", tx ? tx.id : null);
    window.__dbgSet = true;
    setEditing(tx);
    setAddOpen(true);
    console.log("DBG openAdd after setters");
    queueMicrotask(() => console.log("DBG openAdd microtask", JSON.stringify(window.__dbgState)));
    setTimeout(() => console.log("DBG openAdd timeout fired", JSON.stringify(window.__dbgState)), 0);
  }, []);
  const dbgRenderKey = `${addOpen}-${editing ? editing.id : "none"}-${unlocked}`;
  console.log("DBG Shell render", dbgRenderKey);
  if (typeof window !== "undefined") {
    window.__dbgState = { addOpen, editing: editing ? editing.id : null, unlocked };
    (window as unknown as Record<string, unknown>).__dbg = { addOpen, editing, unlocked };
  }
  useEffect(() => {
    console.log("DBG Shell committed", dbgRenderKey);
  });

  // Any page can ask for the sheet to open (new entry or editing a transaction).
  useEffect(() => {
    const onQuickAdd = (event: Event) => {
      const tx = (event as CustomEvent<Transaction | null | undefined>).detail;
      openAdd(tx ?? null);
    };
    window.addEventListener(QUICK_ADD_EVENT, onQuickAdd);
    return () => window.removeEventListener(QUICK_ADD_EVENT, onQuickAdd);
  }, [openAdd]);

  const openNotices = () => {
    setNoticesOpen(true);
    markNoticesRead();
  };

  // Fingerprint lock: nothing from the ledger is rendered until it is unlocked.
  if (lock.status === "loading") return <LockSplash />;
  if (lock.status === "locked") return <LockScreen />;

  return (
    <div className="flex min-h-[100dvh]">
      <aside className="sticky top-0 hidden h-[100dvh] w-[268px] shrink-0 bg-sidebar px-4 py-5 lg:block">
        <SidebarBody today={today} onAdd={() => openAdd(null)} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Phone top bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line/70 bg-paper/90 px-4 backdrop-blur-md lg:hidden">
          <Link href="/" className="flex items-center gap-2.5" aria-label="Hisab home">
            <span className="np flex h-9 w-9 items-center justify-center rounded-xl bg-sidebar text-base leading-none font-bold text-cream">
              हि
            </span>
            <span className="font-display text-[24px] leading-none font-semibold text-ink">Hisab</span>
          </Link>
          <div className="flex items-center gap-0.5">
            {!online ? (
              <span className="mr-1 inline-flex h-8 items-center gap-1.5 rounded-full bg-brand-soft px-2.5 text-[11px] font-semibold text-brand-deep">
                <CloudSlash size={14} /> Offline
              </span>
            ) : null}
            <button
              type="button"
              onClick={openNotices}
              aria-label={unread > 0 ? `Notifications, ${unread} new` : "Notifications"}
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-full text-ink-soft transition hover:bg-ink/[0.06] hover:text-ink"
            >
              {unread > 0 ? <BellRinging size={21} weight="fill" className="text-brand" /> : <Bell size={21} />}
              {unread > 0 ? (
                <span className="tnum absolute top-1 right-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-expense px-1 text-[10px] leading-none font-bold text-white ring-2 ring-paper">
                  {unread > 9 ? "9+" : unread}
                </span>
              ) : null}
            </button>
            <button
              type="button"
              onClick={() => setSettings({ hideAmounts: !hidden })}
              aria-label={hidden ? "Show amounts" : "Hide amounts"}
              aria-pressed={hidden}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full text-ink-soft transition hover:bg-ink/[0.06] hover:text-ink"
            >
              {hidden ? <EyeSlash size={20} /> : <Eye size={20} />}
            </button>
          </div>
        </header>

        {/* Desktop top strip with the notification bell */}
        <div className="hidden justify-end px-10 pt-5 lg:flex">
          <button
            type="button"
            onClick={openNotices}
            aria-label={unread > 0 ? `Notifications, ${unread} new` : "Notifications"}
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-full text-ink-soft transition hover:bg-ink/[0.06] hover:text-ink"
          >
            {unread > 0 ? <BellRinging size={21} weight="fill" className="text-brand" /> : <Bell size={21} />}
            {unread > 0 ? (
              <span className="tnum absolute top-0.5 right-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-expense px-1 text-[10px] leading-none font-bold text-white ring-2 ring-paper">
                {unread > 9 ? "9+" : unread}
              </span>
            ) : null}
          </button>
        </div>

        {!online ? (
          <div className="flex items-start gap-2.5 bg-brand-soft px-4 py-2.5 text-[12px] leading-snug font-medium text-brand-deep sm:px-6 lg:px-10" role="status">
            <CloudSlash size={16} className="mt-0.5 shrink-0" />
            <p>You are offline. Entries save on this phone and are here when you return.</p>
          </div>
        ) : null}

        {ready && !storageOk ? (
          <div className="flex items-start gap-2.5 border-b border-warn/20 bg-warn-soft px-4 py-3 text-[13px] text-warn sm:px-6 lg:px-10" role="alert">
            <WarningCircle size={17} weight="fill" className="mt-0.5 shrink-0" />
            <p>This browser is blocking local storage (private mode or full). Changes will be lost when you close the tab. Export a backup from Settings.</p>
          </div>
        ) : null}

        <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 pt-3 pb-[calc(6.5rem+var(--safe-bottom))] sm:px-6 lg:px-10 lg:pt-2 lg:pb-12">{children}</main>
      </div>

      {/* Phone bottom navigation */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur-md lg:hidden"
        aria-label="Main"
      >
        <div className="mx-auto grid h-[62px] max-w-lg grid-cols-5 items-stretch px-2">
          <BottomTab href="/" label="Home" icon={House} active={pathname === "/"} />
          <BottomTab href="/transactions" label="Activity" icon={List} active={isActive(pathname, "/transactions")} />
          <div className="flex flex-col items-center justify-end pb-1.5">
            <button
              type="button"
              onClick={() => openAdd(null)}
              aria-label="Add transaction"
              className="-mt-7 flex h-14 w-14 items-center justify-center rounded-full bg-expense text-white shadow-[0_10px_22px_-8px_rgba(201,42,62,0.75)] ring-4 ring-paper transition active:scale-95"
            >
              <Plus size={26} weight="bold" />
            </button>
            <span className="mt-0.5 text-[11px] font-semibold text-ink-soft">Add</span>
          </div>
          <BottomTab href="/budgets" label="Budgets" icon={Target} active={isActive(pathname, "/budgets")} />
          <BottomTab href="/more" label="More" icon={DotsThreeOutline} active={moreActive} />
        </div>
        <div className="h-[var(--safe-bottom)]" />
      </nav>

      {/* Only mount the ledger UI and its panels once unlocked. */}
      {unlocked ? (
        <>
          <QuickAddSheet
            open={addOpen}
            editing={editing}
            onClose={() => {
              setAddOpen(false);
              setEditing(null);
            }}
          />
          <NotificationsPanel
            open={noticesOpen}
            onClose={() => setNoticesOpen(false)}
            notices={notices}
            onDismiss={dismissNotice}
          />
        </>
      ) : null}
    </div>
  );
}

function NotificationsPanel({
  open,
  onClose,
  notices,
  onDismiss,
}: {
  open: boolean;
  onClose: () => void;
  notices: ReturnType<typeof useFin>["notices"];
  onDismiss: (id: number) => void;
}) {
  return (
    <aside
      className={cn(
        "fixed inset-0 z-50 flex justify-end transition lg:inset-y-0 lg:left-auto",
        open ? "pointer-events-auto" : "pointer-events-none",
      )}
      aria-hidden={!open}
    >
      <div
        className={cn("absolute inset-0 bg-sidebar/45 backdrop-blur-[2px] transition-opacity", open ? "opacity-100" : "opacity-0")}
        onClick={onClose}
        aria-hidden="true"
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Notifications"
        className={cn(
          "relative flex h-full w-full max-w-md flex-col bg-paper shadow-[-20px_0_60px_-20px_rgba(16,36,31,0.5)] transition-transform duration-300 ease-out",
          open ? "translate-x-0" : "translate-x-full",
        )}
      >
        <header className="flex items-center justify-between gap-3 px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-3">
          <div>
            <h2 className="font-display text-[30px] leading-none font-semibold text-ink">Notifications</h2>
            <p className="mt-1 text-xs text-muted">Saving updates from Hisab</p>
          </div>
          <IconButton label="Close notifications" onClick={onClose}>
            <X size={18} weight="bold" />
          </IconButton>
        </header>
        <div className="flex-1 overflow-y-auto px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          {notices.length === 0 ? (
            <div className="mt-10 flex flex-col items-center text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-surface-2 text-brand">
                <Bell size={28} />
              </span>
              <p className="mt-4 text-sm font-semibold text-ink">Nothing yet</p>
              <p className="mt-1 max-w-[30ch] text-[13px] leading-relaxed text-ink-soft">
                When a daily or expense saving moves money into Save, it shows up here.
              </p>
            </div>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {notices.map((n) => (
                <li
                  key={n.id}
                  className={cn(
                    "flex items-start gap-3 rounded-[22px] border p-4",
                    n.kind === "pass" ? "border-warn/25 bg-warn-soft" : "border-line bg-surface",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-full",
                      n.kind === "pass" ? "bg-warn text-white" : "bg-brand-soft text-brand-deep",
                    )}
                  >
                    {n.kind === "pass" ? <WarningCircle size={19} weight="fill" /> : <ArrowCircleUp size={20} weight="fill" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-semibold text-ink">{n.title}</span>
                    <span className="mt-0.5 block text-[13px] leading-relaxed text-ink-soft">{n.body}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onDismiss(n.id)}
                    aria-label={`Dismiss ${n.title}`}
                    className="rounded-full p-1.5 text-muted transition hover:bg-ink/[0.06] hover:text-ink"
                  >
                    <X size={14} weight="bold" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </aside>
  );
}
