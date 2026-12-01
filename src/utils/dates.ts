const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
// Day before month, month written out: unambiguous for every reader.
const LONG_DATE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" });

/**
 * Parses a `YYYY-MM-DD` calendar date as local midnight. (`new Date("2010-07-23")`
 * would be UTC midnight, which is the previous day west of Greenwich.)
 * Returns null for anything that is not a real date in that format.
 */
export function parseIsoDate(value: string | null | undefined): Date | null {
  const match = ISO_DATE.exec(value ?? "");
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];

  const date = new Date(2000, 0, 1);
  // The Date constructor maps years 0-99 to 1900-1999; setFullYear does not.
  date.setFullYear(year, month - 1, day);
  // Rejects dates such as 2021-02-30, which Date would roll over into March.
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return date;
}

/** The local calendar day of `date` as `YYYY-MM-DD`; `""` for a missing or invalid date. */
export function toIsoDate(date: Date | null | undefined): string {
  if (!date || Number.isNaN(date.getTime())) return "";
  const pad = (n: number, length: number) => String(n).padStart(length, "0");
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1, 2)}-${pad(date.getDate(), 2)}`;
}

/** "23 July 2010". A value that is not an ISO date is returned unchanged. */
export function formatDate(value: string): string {
  const date = parseIsoDate(value);
  return date ? LONG_DATE.format(date) : value;
}

export function yearOf(value: string): number | null {
  return parseIsoDate(value)?.getFullYear() ?? null;
}

/** 1994 -> 1990. */
export function decadeOf(value: string): number | null {
  const year = yearOf(value);
  return year === null ? null : Math.floor(year / 10) * 10;
}
