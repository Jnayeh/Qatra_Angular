import type { Temporal as TemporalType } from '@js-temporal/polyfill';

export function nowUTC(): TemporalType.Instant {
  return Temporal.Now.instant();
}

export function todayUTC(): TemporalType.PlainDate {
  return Temporal.Now.plainDateISO();
}

export function safePlainDate(iso: string): TemporalType.PlainDate {
  return Temporal.PlainDate.from(iso.slice(0, 10));
}

export function formatDateTime(iso: string): string {
  const instant = Temporal.Instant.from(iso);
  return instant.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDate(iso: string): string {
  return safePlainDate(iso).toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatTimestamp(iso: string): string {
  const instant = Temporal.Instant.from(iso);
  return instant.toLocaleString('en-GB', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
}

export function formatRelativeTime(iso: string, now: TemporalType.Instant = nowUTC()): string {
  const duration = Temporal.Instant.from(iso)
    .since(now)
    .round({ largestUnit: 'year', relativeTo: Temporal.Now.zonedDateTimeISO() });
  const unit =
    (['years', 'months', 'weeks', 'days', 'hours', 'minutes', 'seconds'] as const).find(
      (u) => duration[u] !== 0,
    ) ?? 'seconds';
  const value = duration[unit] as number;
  const singular = unit.replace(/s$/, '') as Intl.RelativeTimeFormatUnit;
  return new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(value, singular);
}

export function formatTime(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  return Temporal.PlainTime.from({ hour: h, minute: m }).toLocaleString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function isAfterNowUTC(iso: string): boolean {
  return Temporal.Instant.compare(Temporal.Instant.from(iso), nowUTC()) > 0;
}

export function isBeforeNowUTC(iso: string): boolean {
  return Temporal.Instant.compare(Temporal.Instant.from(iso), nowUTC()) < 0;
}

export function daysFromNow(days: number): TemporalType.Instant {
  return nowUTC().add({ hours: days * 24 });
}

export function toIsoDate(instant: TemporalType.Instant): string {
  return instant.toZonedDateTimeISO('UTC').toPlainDate().toString();
}

export function toLocalIsoDate(date: Date): string {
  return Temporal.PlainDate.from({
    year: date.getFullYear(),
    month: date.getMonth() + 1,
    day: date.getDate(),
  }).toString();
}

export function toIsoDateTime(instant: TemporalType.Instant): string {
  return instant.toString();
}

export function addDays(iso: string, days: number): string {
  return Temporal.PlainDate.from(iso).add({ days }).toString();
}

export function diffInDays(isoA: string, isoB: string): number {
  const a = Temporal.PlainDate.from(isoA);
  const b = Temporal.PlainDate.from(isoB);
  return Temporal.PlainDate.compare(a, b) >= 0 ? a.since(b).days : b.since(a).days;
}

export function parseHHmm(hhmm: string): TemporalType.PlainTime {
  const [h, m] = hhmm.split(':').map(Number);
  return Temporal.PlainTime.from({ hour: h, minute: m });
}

// ----- PrimeNG boundary adapters -----
// p-datepicker / ngModel only speak the JS Date built-in, so conversions to/from
// Temporal are confined to these one-liners.
export function plainDateFromJs(date: Date): TemporalType.PlainDate {
  return Temporal.PlainDate.from({
    year: date.getFullYear(),
    month: date.getMonth() + 1,
    day: date.getDate(),
  });
}

export function jsDateFromPlainDate(plain: TemporalType.PlainDate): Date {
  return new Date(plain.year, plain.month - 1, plain.day);
}

export function instantFromJs(date: Date): TemporalType.Instant {
  return Temporal.Instant.from(date.toISOString());
}

export function jsDateFromInstant(instant: TemporalType.Instant): Date {
  return new Date(instant.toString());
}