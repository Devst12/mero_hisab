"use client";

// The lock state is read from localStorage once on mount (it cannot be read during
// prerender), and it flips to "locked" when the app returns from the background.
/* eslint-disable react-hooks/set-state-in-effect */

import { Fingerprint, WarningCircle } from "@phosphor-icons/react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  LOCK_AFTER_MS,
  LockError,
  enrollFingerprint,
  eraseEverything,
  readLockConfig,
  saveLockConfig,
  verifyFingerprint,
  type LockConfig,
} from "@/lib/applock";
import { getDevice } from "@/lib/sync";
import { Button, ConfirmDialog } from "./ui";

export type LockStatus = "loading" | "off" | "locked" | "unlocked";

interface AppLockValue {
  status: LockStatus;
  config: LockConfig | null;
  busy: boolean;
  error: string | null;
  enable(): Promise<boolean>;
  disable(): Promise<boolean>;
  unlock(): Promise<boolean>;
  erase(): void;
}

const AppLockContext = createContext<AppLockValue | null>(null);

function messageOf(error: unknown, fallback: string): string {
  return error instanceof LockError ? error.message : fallback;
}

export function AppLockProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<LockStatus>("loading");
  const [config, setConfig] = useState<LockConfig | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const configRef = useRef<LockConfig | null>(null);

  useEffect(() => {
    const stored = readLockConfig();
    configRef.current = stored;
    setConfig(stored);
    setStatus(stored ? "locked" : "off");
  }, []);

  // Lock again after the app has been out of sight for a while, or when the page
  // comes back from the back/forward cache.
  useEffect(() => {
    if (status !== "unlocked" || !config) return;
    let hiddenAt = 0;
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now();
        return;
      }
      if (hiddenAt > 0 && Date.now() - hiddenAt >= LOCK_AFTER_MS) {
        setError(null);
        setStatus("locked");
      }
      hiddenAt = 0;
    };
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        setError(null);
        setStatus("locked");
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [status, config]);

  const enable = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const next = await enrollFingerprint(getDevice().label);
      configRef.current = next;
      setConfig(next);
      setStatus("unlocked");
      return true;
    } catch (err) {
      setError(messageOf(err, "Could not set up the fingerprint lock. Try again."));
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  const unlock = useCallback(async () => {
    const current = configRef.current;
    if (!current) {
      setStatus("off");
      return true;
    }
    setBusy(true);
    setError(null);
    try {
      await verifyFingerprint(current);
      setStatus("unlocked");
      return true;
    } catch (err) {
      setError(messageOf(err, "Fingerprint check failed. Touch the sensor and try again."));
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  const disable = useCallback(async () => {
    const current = configRef.current;
    if (!current) {
      setStatus("off");
      return true;
    }
    setBusy(true);
    setError(null);
    try {
      await verifyFingerprint(current);
      saveLockConfig(null);
      configRef.current = null;
      setConfig(null);
      setStatus("off");
      return true;
    } catch (err) {
      setError(messageOf(err, "Fingerprint check failed. Touch the sensor and try again."));
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  const erase = useCallback(() => {
    eraseEverything();
    // A full document reload is intentional: it resets every provider with the cleared storage.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = "/";
  }, []);

  const value = useMemo<AppLockValue>(
    () => ({ status, config, busy, error, enable, disable, unlock, erase }),
    [status, config, busy, error, enable, disable, unlock, erase],
  );

  return <AppLockContext.Provider value={value}>{children}</AppLockContext.Provider>;
}

export function useAppLock(): AppLockValue {
  const ctx = useContext(AppLockContext);
  if (!ctx) throw new Error("useAppLock must be used inside <AppLockProvider>");
  return ctx;
}

/* ------------------------------------------------------------- lock screen */

/** Neutral screen shown for the instant before the lock state is known. Carries no ledger data. */
export function LockSplash() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-paper" aria-busy="true" aria-label="Opening Hisab">
      <span className="np flex h-12 w-12 items-center justify-center rounded-2xl bg-sidebar text-xl leading-none font-bold text-cream">
        हि
      </span>
    </div>
  );
}

export function LockScreen() {
  const { busy, error, unlock, erase } = useAppLock();
  const [confirmErase, setConfirmErase] = useState(false);

  return (
    <div className="relative flex min-h-[100dvh] flex-col overflow-hidden bg-paper">
      <div
        className="pointer-events-none absolute inset-0 opacity-70"
        aria-hidden="true"
        style={{
          background:
            "radial-gradient(120% 70% at 50% -10%, var(--color-brand-soft) 0%, transparent 55%), radial-gradient(90% 50% at 50% 115%, var(--color-surface-2) 0%, transparent 60%)",
        }}
      />
      <div className="relative mx-auto flex w-full max-w-md flex-1 flex-col px-6 pt-[max(1.75rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <header className="flex items-center justify-center gap-2.5">
          <span className="np flex h-10 w-10 items-center justify-center rounded-[14px] bg-sidebar text-[18px] leading-none font-bold text-cream">
            हि
          </span>
          <span className="font-display text-[26px] leading-none font-semibold text-ink">Hisab</span>
        </header>

        <main className="flex flex-1 flex-col items-center justify-center py-10 text-center">
          <div className="relative flex h-32 w-32 items-center justify-center" aria-hidden="true">
            <span className="absolute inset-0 rounded-full bg-brand-soft" />
            <span className="absolute inset-[10px] rounded-full border border-brand/25" />
            <span className="absolute inset-[22px] rounded-full bg-surface" />
            <Fingerprint size={54} weight="duotone" className="relative text-brand-deep" />
          </div>

          <h1 className="font-display mt-7 text-[42px] leading-[0.95] font-semibold text-ink">Hisab is locked</h1>
          <p className="mt-3 max-w-[31ch] text-[15px] leading-relaxed text-ink-soft">
            Touch the fingerprint sensor to open your ledger. Only a fingerprint set up on this phone can unlock it.
          </p>

          <Button
            size="lg"
            className="mt-7 h-14 min-w-[260px] px-8 text-base"
            onClick={() => void unlock()}
            disabled={busy}
          >
            <Fingerprint size={22} weight="bold" />
            {busy ? "Waiting for fingerprint…" : "Unlock with fingerprint"}
          </Button>

          {error ? (
            <p
              role="alert"
              className="mt-4 flex max-w-[36ch] items-start gap-2 rounded-2xl bg-expense-soft px-3.5 py-2.5 text-left text-sm leading-snug text-expense"
            >
              <WarningCircle size={18} weight="fill" className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </p>
          ) : null}

          <p className="mt-5 text-xs font-semibold text-muted">No PIN. No passcode. No other way in.</p>
        </main>

        <footer className="flex flex-col items-center gap-2 text-center">
          <button
            type="button"
            onClick={() => setConfirmErase(true)}
            className="rounded-full px-4 py-2 text-xs font-medium text-muted underline decoration-line-strong underline-offset-4 transition hover:text-ink"
          >
            Fingerprint not working? Erase Hisab and start over
          </button>
          <p className="max-w-[36ch] text-[11px] leading-relaxed text-muted/80">
            Erasing deletes the ledger on this phone. It does not unlock it.
          </p>
        </footer>
      </div>

      <ConfirmDialog
        open={confirmErase}
        onClose={() => setConfirmErase(false)}
        onConfirm={erase}
        title="Erase Hisab and start over?"
        description="This permanently deletes every transaction, account, budget and goal on this phone and turns the fingerprint lock off. It cannot be undone, and there is no backup unless you exported one earlier."
        confirmLabel="Erase everything"
      />
    </div>
  );
}
