import type { Metadata, Viewport } from "next";
import { Khand, Mukta } from "next/font/google";
import { Suspense } from "react";
import { Providers } from "@/components/providers";
import { AppShell } from "@/components/shell";
import "./globals.css";

// Both families are Devanagari-first: Khand carries the calendar-leaf numerals
// and headings, Mukta keeps body copy and forms clear on a phone.
const khand = Khand({
  variable: "--font-khand",
  subsets: ["latin", "devanagari"],
  weight: ["500", "600", "700"],
  display: "swap",
});

const mukta = Mukta({
  variable: "--font-mukta",
  subsets: ["latin", "devanagari"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Hisab — Personal finance in Bikram Sambat",
    template: "%s · Hisab",
  },
  description:
    "A private pocket ledger for Nepali rupees, dated in Bikram Sambat. Install it on your phone, use it offline, and sync between devices with a code — no account needed.",
  applicationName: "Hisab",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Hisab",
    statusBarStyle: "default",
  },
  formatDetection: { telephone: false },
  other: {
    "mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  themeColor: "#e9efe8",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  colorScheme: "light",
};

// Captured before React hydrates so the install prompt is not missed on a cold load.
const installPromptCatcher = `
window.addEventListener('beforeinstallprompt', function (event) {
  event.preventDefault();
  window.__hisabInstallPrompt = event;
  window.dispatchEvent(new Event('hisab-install-ready'));
});
`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${khand.variable} ${mukta.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: installPromptCatcher }} />
      </head>
      <body className="min-h-full">
        <Providers>
          <Suspense
            fallback={
              <div className="flex min-h-[100dvh] items-center justify-center" aria-busy="true" aria-label="Loading Hisab">
                <div className="flex items-center gap-3">
                  <span className="np flex h-10 w-10 items-center justify-center rounded-2xl bg-sidebar text-lg font-bold leading-none text-cream">
                    हि
                  </span>
                  <div className="skeleton h-5 w-24 rounded-md" />
                </div>
              </div>
            }
          >
            <AppShell>{children}</AppShell>
          </Suspense>
        </Providers>
      </body>
    </html>
  );
}
