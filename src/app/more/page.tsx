"use client";

import {
  ArrowsClockwise,
  Activity,
  CaretRight,
  ChartLineUp,
  CheckCircle,
  CloudCheck,
  CloudSlash,
  DeviceMobile,
  Fingerprint,
  Flag,
  GearSix,
  ShieldCheck,
  Target,
  Wallet,
  type Icon,
} from "@phosphor-icons/react";
import Link from "next/link";
import { useAppLock } from "@/components/app-lock";
import { PageHeader, PageSkeleton } from "@/components/page-header";
import { usePwa } from "@/components/pwa";
import { Button } from "@/components/ui";
import { spendableAccounts } from "@/lib/autosave";
import { totalBalance } from "@/lib/selectors";
import { useFin } from "@/lib/store";

function Row({
  href,
  icon: RowIcon,
  title,
  subtitle,
  external = false,
}: {
  href: string;
  icon: Icon;
  title: string;
  subtitle: string;
  external?: boolean;
}) {
  const body = (
    <>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-2 text-brand">
        <RowIcon size={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] leading-tight font-semibold text-ink">{title}</span>
        <span className="mt-1 block text-[13px] leading-snug text-ink-soft">{subtitle}</span>
      </span>
      <CaretRight size={16} weight="bold" className="shrink-0 text-muted" />
    </>
  );
  const className = "flex w-full items-center gap-3 px-4 py-3.5 text-left transition active:bg-surface-2";
  return external ? (
    <a href={href} className={className}>
      {body}
    </a>
  ) : (
    <Link href={href} className={className}>
      {body}
    </Link>
  );
}

export default function MorePage() {
  const { state, ready, fmt } = useFin();
  const { canInstall, isStandalone, isIos, online, install } = usePwa();
  const lock = useAppLock();

  if (!ready) return <PageSkeleton />;

  const total = totalBalance(state);
  const spendableCount = spendableAccounts(state).length;
  const totalBudget = state.categories.filter((c) => c.type === "expense").reduce((sum, c) => sum + (c.budget ?? 0), 0);

  return (
    <div className="animate-fade">
      <PageHeader
        title="More"
        subtitle="Your accounts, reports and sync — plus the switch to keep Hisab on your home screen."
      />

      <section id="install" className="scroll-mt-20 rounded-[28px] bg-sidebar p-5 text-cream sm:p-6">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-cream">
            <DeviceMobile size={22} />
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-[26px] leading-none font-semibold">Install Hisab on this phone</h2>
            <p className="mt-2 max-w-[48ch] text-sm leading-relaxed text-cream/70">
              Add it to your home screen and it opens full screen like any other app. No app store, no account.
            </p>
          </div>
        </div>

        <div className="mt-5 rounded-[22px] bg-white/[0.06] p-4 text-sm leading-relaxed text-cream/80">
          {isStandalone ? (
            <p className="flex items-start gap-2.5">
              <CheckCircle size={20} weight="fill" className="mt-0.5 shrink-0 text-[#8fd6bd]" />
              <span>
                <span className="block font-semibold text-cream">Hisab is installed on this phone.</span>
                Open it from your home screen. It works without signal once the pages you use have loaded.
              </span>
            </p>
          ) : isIos ? (
            <div>
              <p className="font-semibold text-cream">On iPhone or iPad, install from Safari:</p>
              <ol className="mt-2 flex list-decimal flex-col gap-1.5 pl-5 text-cream/75">
                <li>Tap the Share button in Safari&apos;s toolbar.</li>
                <li>Scroll down and tap Add to Home Screen.</li>
                <li>Tap Add. Hisab appears with its own icon.</li>
              </ol>
            </div>
          ) : canInstall ? (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p>
                <span className="block font-semibold text-cream">Ready to install.</span>
                Your browser can add Hisab to the home screen in one tap.
              </p>
              <Button
                variant="cream"
                onClick={async () => {
                  await install();
                }}
              >
                Install Hisab
              </Button>
            </div>
          ) : (
            <div>
              <p className="font-semibold text-cream">Add it from your browser menu:</p>
              <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-cream/75">
                <li>On Android Chrome, open the three-dot menu and choose Install app or Add to Home screen.</li>
                <li>On iPhone or iPad Safari, tap Share, then Add to Home Screen.</li>
                <li>On a computer, look for the install icon in the address bar.</li>
              </ul>
            </div>
          )}
        </div>

        <p className="mt-4 flex items-center gap-2 text-xs text-cream/55">
          {online ? <CloudCheck size={16} /> : <CloudSlash size={16} />}
          {online
            ? "Works offline once installed. Pages you open are saved on this device."
            : "You are offline now. Everything you record is saved on this phone."}
        </p>
      </section>

      <h2 className="mt-7 mb-2.5 px-1 font-display text-[26px] leading-none font-semibold text-ink">Your money</h2>
      <div className="divide-y divide-line rounded-[28px] border border-line bg-surface px-1.5">
        <Row href="/fitness" icon={Activity} title="Fitness" subtitle="Day and night workouts, milestones, and linked Hisab rewards" />
        <Row
          href="/accounts"
          icon={Wallet}
          title="Accounts"
          subtitle={`${spendableCount} account${spendableCount === 1 ? "" : "s"}, ${fmt(total)} to spend · hidden Save kept separate`}
        />
        <Row
          href="/goals"
          icon={Flag}
          title="Savings goals"
          subtitle={state.goals.length === 0 ? "No goals yet" : `${state.goals.length} goal${state.goals.length === 1 ? "" : "s"} in progress`}
        />
        <Row
          href="/budgets"
          icon={Target}
          title="Budgets"
          subtitle={totalBudget > 0 ? `${fmt(totalBudget)} budgeted each month` : "No monthly limits set yet"}
        />
        <Row href="/reports" icon={ChartLineUp} title="Reports" subtitle="Income, spending and savings across BS months" />
        <Row href="/sync" icon={ArrowsClockwise} title="Sync between phones" subtitle="Send your ledger with a code. No account, no sign-in." />
      </div>

      <h2 className="mt-7 mb-2.5 px-1 font-display text-[26px] leading-none font-semibold text-ink">This app</h2>
      <div className="divide-y divide-line rounded-[28px] border border-line bg-surface px-1.5">
        <Row
          href="/settings#app-lock"
          icon={Fingerprint}
          title="App lock"
          subtitle={lock.config ? "On. Fingerprint only, no PIN or passcode" : "Off. Unlock Hisab with your fingerprint"}
        />
        <Row href="/settings" icon={GearSix} title="Settings" subtitle="Your name, categories, backup and reset" />
        <div className="flex items-start gap-3 px-4 py-3.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-2 text-brand">
            <ShieldCheck size={20} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] leading-tight font-semibold text-ink">Private by default</span>
            <span className="mt-1 block text-[13px] leading-snug text-ink-soft">
              No account, no analytics, no server. Your ledger lives in this browser and only moves when you send a sync code.
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}
