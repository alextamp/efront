import { weekdayLabel } from '@/i18n';
import type { ScheduleSlot } from '@/types/firestore';

const pad = (n: number) => String(n).padStart(2, '0');

/** 'YYYY-MM-DD' στην τοπική ζώνη ώρας της συσκευής. */
export function dateString(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** 1 = Δευτέρα … 7 = Κυριακή. */
export function isoWeekday(date: Date = new Date()): number {
  return date.getDay() === 0 ? 7 : date.getDay();
}

export function slotsForDay(schedule: readonly ScheduleSlot[], isoDay: number): ScheduleSlot[] {
  return schedule
    .filter((slot) => slot.day === isoDay)
    .sort((a, b) => a.start.localeCompare(b.start));
}

/** π.χ. "Δευ 17:00–18:30 · Τετ 17:00–18:30". */
export function scheduleSummary(schedule: readonly ScheduleSlot[]): string {
  return [...schedule]
    .sort((a, b) => a.day - b.day || a.start.localeCompare(b.start))
    .map((slot) => `${weekdayLabel(slot.day, 'short')} ${slot.start}–${slot.end}`)
    .join(' · ');
}

/** Το επόμενο ακέραιο τέταρτο της ώρας ("HH:mm") — προεπιλογή για έκτακτα μαθήματα. */
export function nextQuarterHour(now: Date = new Date()): string {
  const total = Math.min(now.getHours() * 60 + Math.ceil(now.getMinutes() / 15) * 15, 23 * 60 + 45);
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

/** Προσθέτει λεπτά σε ώρα "HH:mm" (με άνω όριο 23:59). */
export function addMinutes(time: string, minutes: number): string {
  const [h, m] = time.split(':').map(Number) as [number, number];
  const total = Math.min(h * 60 + m + minutes, 23 * 60 + 59);
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}
