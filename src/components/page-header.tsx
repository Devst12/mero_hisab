import type { ReactNode } from "react";

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 sm:mb-7">
      <div className="min-w-0">
        <h1 className="font-display text-[38px] leading-[0.95] font-semibold text-ink sm:text-[46px]">{title}</h1>
        {subtitle ? <p className="mt-2 max-w-[58ch] text-sm leading-relaxed text-ink-soft">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">{actions}</div> : null}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="animate-fade" aria-busy="true" aria-label="Loading">
      <div className="skeleton mb-6 h-10 w-48 rounded-2xl" />
      <div className="skeleton h-44 rounded-[32px]" />
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="skeleton h-24 rounded-[24px]" />
        ))}
      </div>
      <div className="skeleton mt-4 h-64 rounded-[28px]" />
    </div>
  );
}
