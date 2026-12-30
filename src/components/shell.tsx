"use client";

import {
  ArrowsClockwise,
  ArrowsLeftRight,
  ChartLineUp,
  CloudCheck,
  CloudSlash,
  DotsThreeOutline,
  Eye,
  EyeSlash,
  Flag,
  GearSix,
  House,
  Plus,
  Target,
  Wallet,
  WarningCircle,
  type Icon,
} from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { BS_MONTHS_EN, formatBsNepali, fromBsKey, todayBs, toBsKey, weekdayName, type BsDate } from "@/lib/bs";
import { cn } from "@/lib/cn";
import { useFin } from "@/lib/store";
import { LockScreen, LockSplash, useAppLock } from "./app-lock";
import { usePwa } from "./pwa";
import { TransactionModal } from "./transaction-modal";

interface NavItem {
  href: string;
  label: string;
  icon: Icon;
}

const SIDEBAR_NAV: NavItem[] = [
  { href: "/", label: "Home", icon: House },
  { href: "/transactions", label: "Activity", icon: ArrowsLeftRight },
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

function SidebarBody({ today, onNavigate }: { today: BsDate | null; onNavigate?: () => void }) {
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
        onClick={() => window.dispatchEvent(new Event("hisab-quick-add"))}
        className="mt-6 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-cream text-sm font-semibold text-sidebar transition hover:bg-white active:scale-[0.98]"
      >
        <Plus size={17} weight="bold" /> Add transaction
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
  const todayKey = useSyncExternalStore(
    subscribeToNothing,
    () => toBsKey(todayBs()),
    () => "",
  );
  const today: BsDate | null = todayKey ? fromBsKey(todayKey) : null;
  const pathname = usePathname();
  const { state, ready, storageOk, setSettings } = useFin();
  const { online } = usePwa();
  const lock = useAppLock();
  const [addOpen, setAddOpen] = useState(false);
  const hidden = state.settings.hideAmounts;
  const moreActive = MORE_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));

  // The desktop sidebar button asks the shell to open the quick-add sheet.
  useEffect(() => {
    const onQuickAdd = () => setAddOpen(true);
    window.addEventListener("hisab-quick-add", onQuickAdd);
    return () => window.removeEventListener("hisab-quick-add", onQuickAdd);
  }, []);

  // Fingerprint lock: nothing from the ledger is rendered until it is unlocked.
  if (lock.status === "loading") return <LockSplash />;
  if (lock.status === "locked") return <LockScreen />;

  return (
    <div className="flex min-h-[100dvh]">
      <aside className="sticky top-0 hidden h-[100dvh] w-[268px] shrink-0 bg-sidebar px-4 py-5 lg:block">
        <SidebarBody today={today} />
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
          <div className="flex items-center gap-1">
            {!online ? (
              <span className="mr-1 inline-flex h-8 items-center gap-1.5 rounded-full bg-brand-soft px-2.5 text-[11px] font-semibold text-brand-deep">
                <CloudSlash size={14} /> Offline
              </span>
            ) : null}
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

        <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 pt-4 pb-[calc(6.5rem+var(--safe-bottom))] sm:px-6 lg:px-10 lg:pt-8 lg:pb-12">{children}</main>
      </div>

      {/* Phone bottom navigation */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur-md lg:hidden"
        aria-label="Main"
      >
        <div className="mx-auto grid h-[62px] max-w-lg grid-cols-5 items-stretch px-2">
          <BottomTab href="/" label="Home" icon={House} active={pathname === "/"} />
          <BottomTab href="/transactions" label="Activity" icon={ArrowsLeftRight} active={isActive(pathname, "/transactions")} />
          <div className="flex flex-col items-center justify-end pb-1.5">
            <button
              type="button"
              onClick={() => setAddOpen(true)}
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

      <TransactionModal open={addOpen} onClose={() => setAddOpen(false)} />
    </div>
  );
}
