import { getDocs, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';

import { submissionId, submissionsCol, validDocs } from '@/lib/firestore';
import type { PickedFile } from '@/lib/files';
import { deleteFiles, uploadFile } from '@/lib/upload';
import type { Attachment, Submission } from '@/types/firestore';
import { tdoc } from '@/lib/tenant';

/** Όλες οι παραδόσεις μιας εργασίας (καθηγητής). */
export async function fetchAssignmentSubmissions(
  classId: string,
  assignmentId: string,
): Promise<Submission[]> {
  const snap = await getDocs(
    query(
      submissionsCol(),
      where('classId', '==', classId),
      where('assignmentId', '==', assignmentId),
    ),
  );
  return validDocs(snap);
}

/** Όλες οι παραδόσεις ενός μαθητή σε ένα μάθημα (μαθητής/γονέας). */
export async function fetchStudentSubmissions(
  classId: string,
  studentId: string,
): Promise<Submission[]> {
  const snap = await getDocs(
    query(submissionsCol(), where('classId', '==', classId), where('studentId', '==', studentId)),
  );
  return validDocs(snap);
}

/** Όλες οι παραδόσεις ενός τμήματος (καθηγητής — για τη λίστα εργασιών). */
export async function fetchClassSubmissions(classId: string): Promise<Submission[]> {
  return validDocs(await getDocs(query(submissionsCol(), where('classId', '==', classId))));
}

export interface SubmitInput {
  assignment: { id: string; classId: string };
  studentId: string;
  /** Υπάρχουσα παράδοση (ενημέρωση) ή undefined (πρώτη παράδοση). */
  existing: Submission | undefined;
  keep: Attachment[];
  upload: PickedFile[];
  removed: Attachment[];
}

/**
 * Παράδοση ή ενημέρωση παράδοσης: ανεβάζει πρώτα τα νέα αρχεία στον φάκελο του μαθητή και μετά
 * γράφει το έγγραφο. Αν η εγγραφή αποτύχει, διαγράφονται τα αρχεία που μόλις ανέβηκαν.
 */
export async function submitAssignment(input: SubmitInput): Promise<void> {
  const { assignment, studentId } = input;
  const folder = `submissions/${assignment.classId}/${assignment.id}/${studentId}`;
  const uploaded: Attachment[] = [];
  try {
    for (const file of input.upload) uploaded.push(await uploadFile(folder, file));
    const files = [...input.keep, ...uploaded];
    const ref = tdoc('submissions', submissionId(assignment.id, studentId));
    if (input.existing) {
      await updateDoc(ref, { files, submittedAt: serverTimestamp() });
    } else {
      await setDoc(ref, {
        assignmentId: assignment.id,
        classId: assignment.classId,
        studentId,
        files,
        submittedAt: serverTimestamp(),
      });
    }
    await deleteFiles(input.removed);
  } catch (error) {
    await deleteFiles(uploaded);
    throw error;
  }
}

export interface GradeInput {
  assignmentId: string;
  studentId: string;
  score: number;
  feedback: string;
  teacherId: string;
}

/** Βαθμός 0–20 και σχόλιο καθηγητή για μια παράδοση. */
export async function gradeSubmission(input: GradeInput): Promise<void> {
  await updateDoc(tdoc('submissions', submissionId(input.assignmentId, input.studentId)), {
    score: input.score,
    feedback: input.feedback.trim() || null,
    gradedAt: serverTimestamp(),
    gradedBy: input.teacherId,
  });
}
