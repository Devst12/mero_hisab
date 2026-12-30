"use client";

// The lock state is read from localStorage once on mount (it cannot be read during
// prerender), and it flips to "locked" when the app returns from the background.
/* eslint-disable react-hooks/set-state-in-effect */

import { Fingerprint, WarningCircle } from "@phosphor-icons/react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  LOCK_AFTER_MS,
  UNRECOGNISED_AFTER_MS,
  LockError,
  enrollFingerprint,
  eraseEverything,
  readLockConfig,
  saveLockConfig,
  verifyFingerprint,
  type LockConfig,
} from "@/lib/applock";
import { cn } from "@/lib/cn";
import { getDevice } from "@/lib/sync";
import { ConfirmDialog } from "./ui";

export type LockStatus = "loading" | "off" | "locked" | "unlocked";

interface AppLockValue {
  status: LockStatus;
  config: LockConfig | null;
  busy: boolean;
  error: string | null;
  /** True when nothing was recognised for a while; the lock screen then says so. */
  unrecognised: boolean;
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
  const [unrecognised, setUnrecognised] = useState(false);
  const configRef = useRef<LockConfig | null>(null);
  const attempts = useRef(0);
  const firstTryAt = useRef(0);

  useEffect(() => {
    const stored = readLockConfig();
    configRef.current = stored;
    setConfig(stored);
    console.log("DBG lock initial read", stored ? "locked" : "off");
    setStatus(stored ? "locked" : "off");
    setTimeout(() => {
      console.log("DBG lock 500ms later", JSON.stringify((window as unknown as Record<string, unknown>).__dbgLock));
    }, 500);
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
    const started = Date.now();
    if (attempts.current === 0) firstTryAt.current = started;
    try {
      await verifyFingerprint(current);
      attempts.current = 0;
      setUnrecognised(false);
      setError(null);
      setStatus("unlocked");
      return true;
    } catch (err) {
      attempts.current += 1;
      const longEnough = Date.now() - firstTryAt.current >= UNRECOGNISED_AFTER_MS;
      if (attempts.current >= 2 || (err instanceof LockError && err.notRecognised && longEnough)) {
        setUnrecognised(true);
      }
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
    () => ({ status, config, busy, error, unrecognised, enable, disable, unlock, erase }),
    [status, config, busy, error, unrecognised, enable, disable, unlock, erase],
  );
  if (typeof window !== "undefined") {
    (window as unknown as Record<string, unknown>).__dbgLock = { status, busy, error, unrecognised };
  }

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
  const { busy, error, unrecognised, unlock, erase } = useAppLock();
  const [confirmErase, setConfirmErase] = useState(false);

  // Trying the fingerprint as soon as the screen appears saves a tap; the button stays as the manual retry.
  const tried = useRef(false);
  useEffect(() => {
    if (tried.current) return;
    tried.current = true;
    const timer = window.setTimeout(() => void unlock(), 350);
    return () => window.clearTimeout(timer);
    // Only on mount: later renders must not re-trigger the prompt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="relative flex min-h-[100dvh] flex-col overflow-hidden bg-sidebar">
      <div
        className="pointer-events-none absolute inset-0"
        aria-hidden="true"
        style={{
          background:
            "radial-gradient(90% 55% at 50% 0%, rgb(217 146 18 / 0.16) 0%, transparent 60%), radial-gradient(100% 60% at 50% 110%, rgb(27 94 79 / 0.55) 0%, transparent 65%)",
        }}
      />

      <main className="relative mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-6 text-center">
        <button
          type="button"
          onClick={() => void unlock()}
          disabled={busy}
          aria-label="Unlock with fingerprint"
          className="group relative flex h-44 w-44 items-center justify-center rounded-full outline-none transition active:scale-[0.97] disabled:opacity-80"
        >
          <span aria-hidden="true" className={cn("absolute inset-0 rounded-full bg-brand/35", busy && "animate-[pulse-ring_1.6s_ease-out_infinite]")} />
          <span aria-hidden="true" className={cn("absolute inset-5 rounded-full bg-brand/45", busy && "animate-[pulse-ring_1.6s_ease-out_0.4s_infinite]")} />
          <span
            aria-hidden="true"
            className="relative flex h-24 w-24 items-center justify-center rounded-full bg-cream shadow-[0_18px_40px_-16px_rgba(0,0,0,0.6)] transition group-hover:scale-[1.03]"
          >
            <Fingerprint size={52} weight="duotone" className="text-brand-deep" />
          </span>
        </button>

        <p className="font-display mt-8 text-[26px] leading-none font-semibold text-cream">
          {busy ? "Check your fingerprint" : "Tap to unlock"}
        </p>

        {error ? (
          <p
            role="alert"
            className="mt-4 flex max-w-[36ch] items-start gap-2 rounded-2xl bg-expense px-3.5 py-2.5 text-left text-sm leading-snug text-white"
          >
            <WarningCircle size={18} weight="fill" className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </p>
        ) : null}

        {unrecognised && !busy ? (
          <button
            type="button"
            onClick={() => setConfirmErase(true)}
            className="mt-6 rounded-full px-4 py-2 text-xs font-medium text-cream/50 underline decoration-cream/25 underline-offset-4 transition hover:text-cream"
          >
            Fingerprint not working? Erase and start over
          </button>
        ) : null}
      </main>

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
