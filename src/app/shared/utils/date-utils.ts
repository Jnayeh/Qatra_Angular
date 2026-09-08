export function nowUTC(): Temporal.Instant {
  return Temporal.Now.instant();
}

export function todayUTC(): Temporal.PlainDate {
  return Temporal.Now.plainDateISO();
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
  const plain = Temporal.PlainDate.from(iso);
  return plain.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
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

export function daysFromNow(days: number): Temporal.Instant {
  return nowUTC().add({ days });
}

export function toIsoDate(instant: Temporal.Instant): string {
  return instant.toZonedDateTimeISO('UTC').toPlainDate().toString();
}

export function toLocalIsoDate(date: Date): string {
  return Temporal.PlainDate.from({
    year: date.getFullYear(),
    month: date.getMonth() + 1,
    day: date.getDate(),
  }).toString();
}

export function toIsoDateTime(instant: Temporal.Instant): string {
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

export function parseHHmm(hhmm: string): Temporal.PlainTime {
  const [h, m] = hhmm.split(':').map(Number);
  return Temporal.PlainTime.from({ hour: h, minute: m });
}