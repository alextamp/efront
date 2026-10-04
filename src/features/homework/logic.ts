import type { Homework } from '@/types/firestore';

export type DueState = 'done' | 'overdue' | 'dueSoon' | 'upcoming';

/** "Λήγει σύντομα" = μέσα στις επόμενες 48 ώρες. */
const SOON_MS = 48 * 60 * 60 * 1000;

export function dueState(dueAt: Date, done: boolean, now: Date): DueState {
  if (done) return 'done';
  if (dueAt.getTime() < now.getTime()) return 'overdue';
  return dueAt.getTime() - now.getTime() <= SOON_MS ? 'dueSoon' : 'upcoming';
}

/** Επερχόμενα (πλησιέστερη προθεσμία πρώτα) και παλαιότερα (νεότερα πρώτα). */
export function splitHomework<T extends Pick<Homework, 'dueAt'>>(
  items: readonly T[],
  now: Date,
): { upcoming: T[]; past: T[] } {
  const upcoming = items
    .filter((h) => h.dueAt.getTime() >= now.getTime())
    .sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime());
  const past = items
    .filter((h) => h.dueAt.getTime() < now.getTime())
    .sort((a, b) => b.dueAt.getTime() - a.dueAt.getTime());
  return { upcoming, past };
}

/** Συνδυάζει ημερομηνία 'YYYY-MM-DD' και ώρα 'HH:mm' σε τοπική ημερομηνία-ώρα· null αν άκυρες. */
export function combineDueDate(isoDate: string, time: string): Date | null {
  const t = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time.trim());
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!t || !d) return null;
  const date = new Date(Number(d[1]), Number(d[2]) - 1, Number(d[3]), Number(t[1]), Number(t[2]));
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Πόσοι από τους μαθητές το έκαναν (μόνο όσοι ανήκουν στη λίστα του τμήματος). */
export function completionCount(
  studentIds: readonly string[],
  statuses: readonly { studentId: string; done: boolean }[],
): { done: number; total: number } {
  const done = new Set(statuses.filter((s) => s.done).map((s) => s.studentId));
  return { done: studentIds.filter((id) => done.has(id)).length, total: studentIds.length };
}
