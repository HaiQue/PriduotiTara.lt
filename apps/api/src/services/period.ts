import { sql, type SQL, type AnyColumn } from 'drizzle-orm';

export const TIMEZONE = 'Europe/Vilnius';

/** Dabartinis laikotarpis (YYYY-MM) pagal Lietuvos laiką. */
export function currentPeriod(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE, year: 'numeric', month: '2-digit' }).formatToParts(now);
  const y = parts.find((p) => p.type === 'year')!.value;
  const m = parts.find((p) => p.type === 'month')!.value;
  return `${y}-${m}`;
}

export function isPeriod(s: unknown): s is string {
  return typeof s === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
}

/** SQL sąlyga: laiko žyma patenka į laikotarpį (pagal Lietuvos laiką). */
export function inPeriod(column: AnyColumn, period: string): SQL {
  return sql`to_char(${column} at time zone ${TIMEZONE}, 'YYYY-MM') = ${period}`;
}
