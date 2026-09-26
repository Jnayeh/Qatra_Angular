import type { OperatingHours } from '@/app/shared/models/operating-hours.model';
import type { CenterSummary } from '@/app/shared/models/center.model';

const DAY_KEYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;

function toMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function localDateString(d: Date): string {
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

export function isCenterOpenNow(center: Pick<CenterSummary, 'operatingHours' | 'status'>): boolean {
  if (center.status !== 'ACTIVE') return false;
  const hours = center.operatingHours;
  if (!hours) return false;

  const now = new Date();
  const schedule = hours[DAY_KEYS[now.getDay()]];
  if (!schedule) return false;

  const minutes = now.getHours() * 60 + now.getMinutes();
  if (minutes < toMinutes(schedule.opens) || minutes >= toMinutes(schedule.closes)) return false;

  const today = localDateString(now);
  for (const w of hours.closedWindows ?? []) {
    if (w.date !== today) continue;
    if (w.allDay) return false;
    if (w.startTime && w.endTime && minutes >= toMinutes(w.startTime) && minutes < toMinutes(w.endTime)) {
      return false;
    }
  }

  return true;
}