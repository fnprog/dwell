import { daysBetween, formatGHS, parseDate } from '@subrent/shared';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

/** "2026-11-01" -> "1 Nov 2026". */
export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return 'No end date';
  const { y, m, d } = parseDate(iso);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

export function periodLabel(months: number): string {
  return months === 1 ? '1 month' : `${months} months`;
}

/** Name a lease by its label when set, otherwise by its landlord. */
export function leaseLabel(
  lease: { name?: string | null },
  landlord?: { name?: string | null } | null,
): string {
  const owner = landlord?.name || 'Landlord';
  const name = lease.name?.trim();
  return name ? `${name} · ${owner}` : `${owner}'s lease`;
}

export const money = formatGHS;

/**
 * Dwell shows whole cedi amounts: GHS 1,500 rather than GHS 1,500.00.
 * Pesewas are rounded to the nearest cedi, with a true minus sign for losses.
 */
export function cedi(pesewas: number): string {
  const rounded = Math.round(pesewas / 100);
  const sign = rounded < 0 ? '−' : '';
  return `${sign}GHS ${Math.abs(rounded).toLocaleString('en-US')}`;
}

/** A plain grouped number, e.g. 1,500. */
export function num(value: number): string {
  return value.toLocaleString('en-US');
}

/** Monthly equivalent of an amount charged every `months` months. */
export function monthly(pesewas: number, months: number): number {
  return months > 0 ? Math.round(pesewas / months) : pesewas;
}

/** "2026-11-01" -> "1 Nov". */
export function fmtDayMonth(iso: string | null | undefined): string {
  if (!iso) return '—';
  const { m, d } = parseDate(iso);
  return `${d} ${MONTHS[m - 1]}`;
}

/** "2026-11-01" -> "Sat 1 Nov". */
export function fmtWeekday(iso: string): string {
  const date = new Date(`${iso}T12:00:00`);
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][date.getDay()];
  return `${weekday} ${fmtDayMonth(iso)}`;
}

/** "2026-11-01" -> "November 2026". */
export function fmtMonthYear(iso: string): string {
  const { y, m } = parseDate(iso);
  const long = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ][m - 1];
  return `${long} ${y}`;
}

const LONG_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

/** "2026-11-01" -> "Saturday 31 October" (with the real weekday). */
export function todayLabel(iso: string): string {
  const date = new Date(`${iso}T12:00:00`);
  return `${LONG_DAYS[date.getDay()]} ${fmtDayMonth(iso)}`;
}

/** A compact relative label: "today", "tomorrow", "89 days", "3 days ago". */
export function dueIn(iso: string, asOf: string): string {
  const days = daysBetween(asOf, iso);
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days === -1) return 'yesterday';
  return `${Math.abs(days)} days`;
}

/** Initials for an avatar: "Abena Mensah" -> "AM". */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0]}${parts[parts.length - 1]![0]}`.toUpperCase();
}

/** "2026-11" for calendar grouping. */
export function monthKey(iso: string): string {
  return iso.slice(0, 7);
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** "3 days ago", "today", "in 12 days" relative to `asOf`. */
export function relativeDays(iso: string, asOf: string): string {
  const days = daysBetween(asOf, iso);
  if (days === 0) return 'today';
  if (days > 0) return `in ${plural(days, 'day')}`;
  return `${plural(-days, 'day')} ago`;
}

/** What a person types into a money box: "1,250.50" -> pesewas. Empty = null. */
export function parseMoneyField(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed === '') return null;
  const cleaned = trimmed.replace(/[,\s]/g, '').replace(/^GHS/i, '');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) throw new Error(`"${value}" is not a valid amount. Use numbers like 1500 or 1500.50.`);
  const [whole = '0', frac = ''] = cleaned.split('.');
  return Number(whole) * 100 + Number(frac.padEnd(2, '0'));
}

/** Pesewas -> what to put back in a money box ("1500" or "1500.50"). */
export function toMoneyField(pesewas: number | null | undefined): string {
  if (pesewas === null || pesewas === undefined) return '';
  const whole = Math.floor(pesewas / 100);
  const frac = pesewas % 100;
  return frac === 0 ? String(whole) : `${whole}.${String(frac).padStart(2, '0')}`;
}
