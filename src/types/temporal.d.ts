declare namespace Temporal {
  interface DurationLike {
    years?: number;
    months?: number;
    weeks?: number;
    days?: number;
    hours?: number;
    minutes?: number;
    seconds?: number;
  }

  interface DurationResult {
    years: number;
    months: number;
    weeks: number;
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
  }

  class Instant {
    static from(isoString: string): Instant;
    static compare(a: Instant, b: Instant): number;
    add(duration: DurationLike): Instant;
    subtract(duration: DurationLike): Instant;
    toZonedDateTimeISO(timeZone: string): ZonedDateTime;
    toString(): string;
    toLocaleString(locales?: string | string[], options?: Intl.DateTimeFormatOptions): string;
  }

  class ZonedDateTime {
    toPlainDate(): PlainDate;
  }

  class PlainDate {
    static from(value: string | { year: number; month: number; day: number }): PlainDate;
    static compare(a: PlainDate, b: PlainDate): number;
    add(duration: DurationLike): PlainDate;
    subtract(duration: DurationLike): PlainDate;
    since(other: PlainDate): DurationResult;
    toString(): string;
    toLocaleString(locales?: string | string[], options?: Intl.DateTimeFormatOptions): string;
  }

  class PlainTime {
    static from(value: string | { hour: number; minute: number; second?: number }): PlainTime;
    toLocaleString(locales?: string | string[], options?: Intl.DateTimeFormatOptions): string;
  }

  namespace Now {
    function instant(): Instant;
    function plainDateISO(): PlainDate;
  }
}