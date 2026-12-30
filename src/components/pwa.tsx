"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

declare global {
  interface Window {
    __hisabInstallPrompt?: BeforeInstallPromptEvent | null;
  }
}

type InstallOutcome = "accepted" | "dismissed" | "unavailable";

interface PwaContextValue {
  online: boolean;
  canInstall: boolean;
  isStandalone: boolean;
  isIos: boolean;
  install(): Promise<InstallOutcome>;
}

const PwaContext = createContext<PwaContextValue | null>(null);

/* -------------------------------------------------------- online / offline */

function subscribeOnline(onChange: () => void): () => void {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

/* ------------------------------------------------------------ install state */

let capturedPrompt: BeforeInstallPromptEvent | null = null;
const installListeners = new Set<() => void>();

function emitInstallChange(): void {
  for (const listener of installListeners) listener();
}

function readPrompt(): BeforeInstallPromptEvent | null {
  if (typeof window === "undefined") return null;
  if (!capturedPrompt && window.__hisabInstallPrompt) capturedPrompt = window.__hisabInstallPrompt;
  return capturedPrompt;
}

function subscribeInstall(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  readPrompt();
  const onReady = () => {
    capturedPrompt = window.__hisabInstallPrompt ?? null;
    emitInstallChange();
  };
  const onInstalled = () => {
    capturedPrompt = null;
    window.__hisabInstallPrompt = null;
    emitInstallChange();
  };
  window.addEventListener("hisab-install-ready", onReady);
  window.addEventListener("appinstalled", onInstalled);
  installListeners.add(onChange);
  return () => {
    window.removeEventListener("hisab-install-ready", onReady);
    window.removeEventListener("appinstalled", onInstalled);
    installListeners.delete(onChange);
  };
}

function getCanInstall(): boolean {
  return readPrompt() !== null;
}

/* ---------------------------------------------------------------- standalone */

function isStandaloneNow(): boolean {
  if (typeof window === "undefined") return false;
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return window.matchMedia("(display-mode: standalone)").matches || iosStandalone;
}

function subscribeStandalone(onChange: () => void): () => void {
  const query = window.matchMedia("(display-mode: standalone)");
  query.addEventListener("change", onChange);
  window.addEventListener("appinstalled", onChange);
  return () => {
    query.removeEventListener("change", onChange);
    window.removeEventListener("appinstalled", onChange);
  };
}

const subscribeNothing = () => () => {};

function isIosNow(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

/* ------------------------------------------------------------------ provider */

export function PwaProvider({ children }: { children: ReactNode }) {
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const canInstall = useSyncExternalStore(subscribeInstall, getCanInstall, () => false);
  const isStandalone = useSyncExternalStore(subscribeStandalone, isStandaloneNow, () => false);
  const isIos = useSyncExternalStore(subscribeNothing, isIosNow, () => false);

  // Keep the app shell available offline. Registration is production-only so the
  // dev server never serves a stale cached shell while you edit.
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;

    let reloading = false;
    const hadController = Boolean(navigator.serviceWorker.controller);
    const onControllerChange = () => {
      if (!hadController || reloading) return;
      reloading = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);

    const register = () => {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
        // Offline support is an enhancement; the ledger keeps working without it.
      });
    };
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });

    return () => {
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
      window.removeEventListener("load", register);
    };
  }, []);

  const install = useCallback(async (): Promise<InstallOutcome> => {
    const prompt = readPrompt();
    if (!prompt) return "unavailable";
    await prompt.prompt();
    const choice = await prompt.userChoice;
    capturedPrompt = null;
    window.__hisabInstallPrompt = null;
    emitInstallChange();
    return choice.outcome;
  }, []);

  const value = useMemo<PwaContextValue>(
    () => ({ online, canInstall, isStandalone, isIos, install }),
    [online, canInstall, isStandalone, isIos, install],
  );

  return <PwaContext.Provider value={value}>{children}</PwaContext.Provider>;
}

export function usePwa(): PwaContextValue {
  const ctx = useContext(PwaContext);
  if (!ctx) throw new Error("usePwa must be used inside <PwaProvider>");
  return ctx;
}
