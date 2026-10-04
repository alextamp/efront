import type { AttendanceStatus } from '@/types/firestore';

export interface AttendanceCounts {
  total: number;
  present: number;
  late: number;
  absent: number;
  excused: number;
  /** Όλες οι απουσίες (άδικες + δικαιολογημένες). */
  absences: number;
  /** (παρών + καθυστέρηση) / σύνολο μαθημάτων, σε ποσοστό 0–100· null αν δεν υπάρχουν μαθήματα. */
  attendedPercent: number | null;
}

/** Σύνοψη ιστορικού παρουσιών: μετρά καταστάσεις και υπολογίζει το ποσοστό παρουσίας. */
export function summarizeAttendance(statuses: readonly AttendanceStatus[]): AttendanceCounts {
  const counts = { present: 0, late: 0, absent: 0, excused: 0 };
  for (const status of statuses) counts[status] += 1;
  const total = statuses.length;
  return {
    total,
    ...counts,
    absences: counts.absent + counts.excused,
    attendedPercent:
      total === 0 ? null : Math.round(((counts.present + counts.late) / total) * 100),
  };
}

/** Κατάσταση που βλέπει ο καθηγητής στην οθόνη: η "δικαιολογημένη" είναι απουσία με σημαία. */
export interface DraftMark {
  status: 'present' | 'absent' | 'late';
  excused: boolean;
}

export const toStoredStatus = (mark: DraftMark): AttendanceStatus =>
  mark.status === 'absent' && mark.excused ? 'excused' : mark.status;

export const fromStoredStatus = (status: AttendanceStatus): DraftMark =>
  status === 'excused' ? { status: 'absent', excused: true } : { status, excused: false };
