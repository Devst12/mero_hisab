// Nepali rupee formatting (lakh/crore grouping via the en-IN locale) and small helpers.

const NUMBER = new Intl.NumberFormat("en-IN", {
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

export function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return "0";
  return NUMBER.format(n);
}

/** "Rs. 1,23,456.5" — negative values render as "-Rs. …". */
export function formatNpr(n: number, opts: { sign?: boolean } = {}): string {
  if (!Number.isFinite(n)) return "Rs. 0";
  const body = `Rs. ${NUMBER.format(Math.abs(n))}`;
  if (n < 0) return `-${body}`;
  if (opts.sign && n > 0) return `+${body}`;
  return body;
}

/** Short form for tight spaces: 1.2L, 45.3K, 2.1Cr. */
export function formatNprShort(n: number): string {
  const abs = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  if (abs >= 10_000_000) return `${sign}Rs. ${(abs / 10_000_000).toFixed(1)}Cr`;
  if (abs >= 100_000) return `${sign}Rs. ${(abs / 100_000).toFixed(1)}L`;
  if (abs >= 1_000) return `${sign}Rs. ${(abs / 1_000).toFixed(1)}K`;
  return `${sign}Rs. ${NUMBER.format(abs)}`;
}

export function formatPercent(ratio: number, digits = 0): string {
  if (!Number.isFinite(ratio)) return "0%";
  return `${(ratio * 100).toFixed(digits)}%`;
}

/** Parse a user-typed amount ("1,250.50", "Rs 900") into a number, or null. */
export function parseAmount(input: string): number | null {
  const cleaned = input.replace(/[,\s]/g, "").replace(/^rs\.?/i, "");
  if (!cleaned) return null;
  const n = Number(cleaned);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n * 100) / 100;
}

export function maskAmount(value: string): string {
  return value.replace(/[0-9]/g, "•");
}
