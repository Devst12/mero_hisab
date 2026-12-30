"use client";

import { CheckCircle, Info, WarningCircle, X } from "@phosphor-icons/react";
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";

type ToastKind = "success" | "error" | "info";

interface ToastItem {
  id: number;
  message: string;
  kind: ToastKind;
}

interface ToastContextValue {
  toast(message: string, kind?: ToastKind): void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const counter = useRef(0);

  const dismiss = useCallback((id: number) => {
    setItems((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    (message: string, kind: ToastKind = "success") => {
      const id = ++counter.current;
      setItems((prev) => [...prev.slice(-2), { id, message, kind }]);
      window.setTimeout(() => dismiss(id), 3200);
    },
    [dismiss],
  );

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+var(--safe-bottom))] z-[100] flex flex-col items-center gap-2 px-4 lg:bottom-6 lg:items-end lg:px-6"
        aria-live="polite"
        role="status"
      >
        {items.map((item) => (
          <div
            key={item.id}
            className="animate-pop pointer-events-auto flex max-w-sm items-start gap-2.5 rounded-2xl border border-white/10 bg-sidebar px-4 py-3 text-sm text-cream shadow-[0_16px_36px_-14px_rgba(16,36,31,0.7)]"
          >
            {item.kind === "success" ? (
              <CheckCircle size={18} weight="fill" className="mt-0.5 shrink-0 text-[#7fd1b9]" />
            ) : item.kind === "error" ? (
              <WarningCircle size={18} weight="fill" className="mt-0.5 shrink-0 text-[#f0a48f]" />
            ) : (
              <Info size={18} weight="fill" className="mt-0.5 shrink-0 text-[#e8c98a]" />
            )}
            <span className="leading-snug">{item.message}</span>
            <button
              type="button"
              onClick={() => dismiss(item.id)}
              className="ml-1 rounded-md p-0.5 text-cream/60 transition hover:bg-white/10 hover:text-cream"
              aria-label="Dismiss notification"
            >
              <X size={14} weight="bold" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}
