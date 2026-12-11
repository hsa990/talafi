/** Formatting for data. Unknown is never rendered as zero. */
import { intlTag, type Locale } from './i18n/core';

export const TZ = 'Asia/Riyadh';

export function fmtInt(n: number | null | undefined, l: Locale): string | null {
  if (n === null || n === undefined || Number.isNaN(n)) return null;
  return new Intl.NumberFormat(intlTag(l), { maximumFractionDigits: 0 }).format(n);
}
export function fmtSigned(n: number | null | undefined, l: Locale): string | null {
  if (n === null || n === undefined) return null;
  const s = fmtInt(Math.abs(n), l)!;
  return n > 0 ? `+${s}` : n < 0 ? `−${s}` : s;
}
/** Halalas (integer SAR minor units) to "SAR 1,234.50". */
export function fmtSar(halalas: number | bigint | null | undefined, l: Locale): string | null {
  if (halalas === null || halalas === undefined) return null;
  const h = typeof halalas === 'bigint' ? halalas : BigInt(halalas);
  const neg = h < 0n;
  const abs = neg ? -h : h;
  const whole = abs / 100n;
  const frac = (abs % 100n).toString().padStart(2, '0');
  const wholeStr = new Intl.NumberFormat(intlTag(l)).format(whole);
  return `${neg ? '−' : ''}SAR ${wholeStr}.${frac}`;
}
export function fmtPct(x: number | null | undefined, l: Locale, digits = 1): string | null {
  if (x === null || x === undefined || Number.isNaN(x)) return null;
  return new Intl.NumberFormat(intlTag(l), { style: 'percent', maximumFractionDigits: digits, minimumFractionDigits: digits }).format(x);
}
export function fmtDateTime(d: Date | string | null | undefined, l: Locale, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }): string | null {
  if (!d) return null;
  return new Intl.DateTimeFormat(intlTag(l), { timeZone: TZ, hour12: false, ...opts }).format(new Date(d));
}
export function fmtTime(d: Date | string | null | undefined, l: Locale) {
  return fmtDateTime(d, l, { hour: '2-digit', minute: '2-digit' });
}
export function fmtDate(d: Date | string | null | undefined, l: Locale) {
  return fmtDateTime(d, l, { day: 'numeric', month: 'short', year: 'numeric' });
}
/** Minutes from shift start to clock time. */
export function shiftClock(start: Date | string, mins: number, l: Locale) {
  return fmtTime(new Date(new Date(start).getTime() + mins * 60_000), l);
}
export function ageLabel(hours: number, t: (k: string, p?: Record<string, string | number>) => string) {
  if (hours < 1) return t('common.lessThanHour');
  if (hours < 48) return t('common.hours', { n: hours });
  return t('common.days', { n: Math.floor(hours / 24) });
}
