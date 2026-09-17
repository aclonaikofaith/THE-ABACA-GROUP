/**
 * All display formatting funnels through here so that Asia/Manila and ₱ are
 * stated once. Business dates are plain `date` values in Postgres — they are
 * formatted, never timezone-converted, or a 2025-01-01 sale drifts into
 * December on a machine set to UTC.
 */

export const TIME_ZONE = "Asia/Manila";
export const LOCALE = "en-PH";

const peso = new Intl.NumberFormat(LOCALE, {
  style: "currency",
  currency: "PHP",
  maximumFractionDigits: 2,
});

const pesoCompact = new Intl.NumberFormat(LOCALE, {
  style: "currency",
  currency: "PHP",
  notation: "compact",
  maximumFractionDigits: 1,
});

export function formatCurrency(value: number | null | undefined, compact = false) {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return compact ? pesoCompact.format(value) : peso.format(value);
}

export function formatNumber(value: number | null | undefined, decimals = 0) {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return new Intl.NumberFormat(LOCALE, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatPercent(value: number | null | undefined, decimals = 1) {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return `${new Intl.NumberFormat(LOCALE, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value * 100)}%`;
}

/**
 * Formats a `YYYY-MM-DD` business date without going through Date's timezone
 * machinery.
 */
export function formatBusinessDate(
  isoDate: string | null | undefined,
  style: "short" | "long" = "short",
) {
  if (!isoDate) return "—";
  const [y, m, d] = isoDate.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat(LOCALE, {
    timeZone: "UTC",
    day: "numeric",
    month: style === "long" ? "long" : "short",
    year: "numeric",
  }).format(dt);
}

/** Formats a true timestamp (created_at, uploaded_at) in Manila time. */
export function formatTimestamp(iso: string | null | undefined) {
  if (!iso) return "—";
  return new Intl.DateTimeFormat(LOCALE, {
    timeZone: TIME_ZONE,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

/** Today in Manila as `YYYY-MM-DD`, for date-input defaults. */
export function todayInManila(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/** "Breakfast 6–10" reads better than "6 - 10". end_hour is exclusive. */
export function formatHourRange(startHour: number, endHour: number) {
  const label = (h: number) => `${String(h % 24).padStart(2, "0")}:00`;
  return `${label(startHour)}–${label(endHour)}`;
}
