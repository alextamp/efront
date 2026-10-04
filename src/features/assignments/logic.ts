import type { Submission } from '@/types/firestore';

export type SubmissionState = 'missing' | 'submitted' | 'late' | 'graded';

type SubmissionLike = Pick<Submission, 'submittedAt' | 'gradedAt'>;

/** Η κατάσταση μιας παράδοσης σε σχέση με την προθεσμία της εργασίας. */
export function submissionState(
  submission: SubmissionLike | undefined,
  dueAt: Date,
): SubmissionState {
  if (!submission) return 'missing';
  if (submission.gradedAt) return 'graded';
  return submission.submittedAt.getTime() > dueAt.getTime() ? 'late' : 'submitted';
}

/** Παραδόθηκε μετά την προθεσμία (ανεξάρτητα από το αν βαθμολογήθηκε). */
export const wasLate = (submission: Pick<Submission, 'submittedAt'>, dueAt: Date) =>
  submission.submittedAt.getTime() > dueAt.getTime();

/** Ο μαθητής μπορεί να αλλάξει την παράδοση μόνο μέχρι να βαθμολογηθεί (το επιβάλλουν και τα Rules). */
export const canResubmit = (submission: Pick<Submission, 'gradedAt'> | undefined) =>
  !submission?.gradedAt;

export interface SubmissionCounts {
  total: number;
  submitted: number;
  graded: number;
  missing: number;
}

/** Σύνοψη παραδόσεων για τον καθηγητή (σε σχέση με τη λίστα μαθητών του τμήματος). */
export function countSubmissions(
  studentIds: readonly string[],
  submissions: readonly Pick<Submission, 'studentId' | 'gradedAt'>[],
): SubmissionCounts {
  const byStudent = new Map(submissions.map((s) => [s.studentId, s]));
  let submitted = 0;
  let graded = 0;
  for (const id of studentIds) {
    const s = byStudent.get(id);
    if (!s) continue;
    submitted += 1;
    if (s.gradedAt) graded += 1;
  }
  return { total: studentIds.length, submitted, graded, missing: studentIds.length - submitted };
}
