"use client";

import { FinProvider } from "@/lib/store";
import type { ReactNode } from "react";
import { AppLockProvider } from "./app-lock";
import { PwaProvider } from "./pwa";
import { ToastProvider } from "./toast";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <FinProvider>
      <PwaProvider>
        <AppLockProvider>
          <ToastProvider>{children}</ToastProvider>
        </AppLockProvider>
      </PwaProvider>
    </FinProvider>
  );
}
