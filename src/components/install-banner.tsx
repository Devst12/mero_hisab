"use client";

import { DeviceMobile, X } from "@phosphor-icons/react";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { usePwa } from "./pwa";

const DISMISS_KEY = "hisab.install.dismissed";

function subscribeDismiss(onChange: () => void): () => void {
  window.addEventListener("hisab-install-dismissed", onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener("hisab-install-dismissed", onChange);
    window.removeEventListener("storage", onChange);
  };
}

function readDismissed(): boolean {
  try {
    return window.localStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

function dismissBanner(): void {
  try {
    window.localStorage.setItem(DISMISS_KEY, "1");
  } catch {
    // Dismissal is cosmetic; ignore blocked storage.
  }
  window.dispatchEvent(new Event("hisab-install-dismissed"));
}

/** A quiet prompt on the home screen, only when Hisab is not already installed. */
export function InstallBanner() {
  const { canInstall, isStandalone, install } = usePwa();
  const dismissed = useSyncExternalStore(subscribeDismiss, readDismissed, () => true);

  if (isStandalone || dismissed) return null;

  const handleInstall = async () => {
    const outcome = await install();
    if (outcome === "accepted") dismissBanner();
  };

  return (
    <section className="flex items-center gap-3 rounded-[24px] border border-marigold/30 bg-marigold-soft px-4 py-3.5">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface text-marigold">
        <DeviceMobile size={20} weight="fill" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm leading-tight font-semibold text-ink">Put Hisab on your home screen</p>
        <p className="mt-0.5 text-xs leading-snug text-ink-soft">It opens like an app and keeps working without signal.</p>
      </div>
      {canInstall ? (
        <button
          type="button"
          onClick={handleInstall}
          className="h-9 shrink-0 rounded-full bg-ink px-4 text-[13px] font-semibold text-cream transition active:scale-95"
        >
          Install
        </button>
      ) : (
        <Link
          href="/more#install"
          className="inline-flex h-9 shrink-0 items-center rounded-full border border-ink/15 bg-surface px-4 text-[13px] font-semibold text-ink transition hover:bg-surface-2"
        >
          How
        </Link>
      )}
      <button
        type="button"
        onClick={dismissBanner}
        aria-label="Dismiss install prompt"
        className="-mr-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-soft transition hover:bg-ink/[0.06]"
      >
        <X size={15} weight="bold" />
      </button>
    </section>
  );
}
