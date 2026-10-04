import type { SyllabusItem, SyllabusStatus } from '@/types/firestore';

export interface SyllabusProgress {
  total: number;
  completed: number;
  inProgress: number;
  /** Ποσοστό ολοκληρωμένων ενοτήτων 0–100. */
  percent: number;
}

export function syllabusProgress(items: readonly Pick<SyllabusItem, 'status'>[]): SyllabusProgress {
  const completed = items.filter((i) => i.status === 'completed').length;
  const inProgress = items.filter((i) => i.status === 'inProgress').length;
  return {
    total: items.length,
    completed,
    inProgress,
    percent: items.length === 0 ? 0 : Math.round((completed / items.length) * 100),
  };
}

export interface StatusDates {
  startedAt: Date | null;
  completedAt: Date | null;
}

/**
 * Ημερομηνίες που αντιστοιχούν σε μια νέα κατάσταση:
 *  • δεν ξεκίνησε → καμία,
 *  • σε εξέλιξη → έναρξη (διατηρείται η υπάρχουσα),
 *  • ολοκληρώθηκε → έναρξη (αν δεν υπήρχε) και λήξη τώρα.
 */
export function datesForStatus(
  current: Pick<SyllabusItem, 'startedAt'>,
  status: SyllabusStatus,
  now: Date,
): StatusDates {
  if (status === 'notStarted') return { startedAt: null, completedAt: null };
  const startedAt = current.startedAt ?? now;
  return { startedAt, completedAt: status === 'completed' ? now : null };
}

/** Ταξινόμηση ενοτήτων με βάση τη θέση. */
export const byPosition = (a: SyllabusItem, b: SyllabusItem) => a.position - b.position;

/**
 * Ανταλλαγή θέσης με τη γειτονική ενότητα. Επιστρέφει τα νέα {id, position} των δύο ενοτήτων
 * που αλλάζουν, ή null αν η κίνηση δεν είναι δυνατή (πρώτη προς τα πάνω / τελευταία προς τα κάτω).
 */
export function swapPositions(
  sorted: readonly SyllabusItem[],
  index: number,
  direction: -1 | 1,
): { id: string; position: number }[] | null {
  const a = sorted[index];
  const b = sorted[index + direction];
  if (!a || !b) return null;
  return [
    { id: a.id, position: b.position },
    { id: b.id, position: a.position },
  ];
}

/** Θέση για νέα ενότητα στο τέλος της ύλης. */
export const nextPosition = (items: readonly Pick<SyllabusItem, 'position'>[]) =>
  items.reduce((max, i) => Math.max(max, i.position), 0) + 1;
