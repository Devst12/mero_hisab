"use client";

import type { Transaction } from "@/lib/types";

/**
 * Window event asking the shell (which owns the single quick-add sheet) to open it.
 * detail = Transaction to edit, or null for a new entry. One owner for the sheet state
 * means opening it is a single component update, so a tap can never be lost.
 */
export const QUICK_ADD_EVENT = "hisab-quick-add";

export function openQuickAdd(tx: Transaction | null): void {
  window.dispatchEvent(new CustomEvent<Transaction | null>(QUICK_ADD_EVENT, { detail: tx }));
}

export function requestEdit(tx: Transaction): void {
  openQuickAdd(tx);
}
