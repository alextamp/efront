import {
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';

import {
  assignmentsCol,
  homeworkCol,
  homeworkStatusCol,
  homeworkStatusId,
  validDocs,
} from '@/lib/firestore';
import { deleteFiles, uploadFile } from '@/lib/upload';
import type { PickedFile } from '@/lib/files';
import type { Attachment, Homework, HomeworkStatus } from '@/types/firestore';
import { tcollection, tdoc } from '@/lib/tenant';

/** Το homework και οι εργασίες έχουν ίδιο σχήμα και ζουν σε δύο collections. */
export type TaskKind = 'homework' | 'assignments';
const colFor = (kind: TaskKind) => (kind === 'homework' ? homeworkCol() : assignmentsCol());

export async function fetchClassHomework(
  classId: string,
  kind: TaskKind = 'homework',
): Promise<Homework[]> {
  const snap = await getDocs(query(colFor(kind), where('classId', '==', classId)));
  return validDocs(snap);
}

export async function fetchHomework(
  homeworkId: string,
  kind: TaskKind = 'homework',
): Promise<Homework | null> {
  const snap = await getDoc(doc(colFor(kind), homeworkId));
  return snap.exists() ? snap.data() : null;
}

/** Οι ενδείξεις "έγινε" ενός μαθητή σε ένα μάθημα. */
export async function fetchStudentStatuses(
  classId: string,
  studentId: string,
): Promise<HomeworkStatus[]> {
  const snap = await getDocs(
    query(
      homeworkStatusCol(),
      where('classId', '==', classId),
      where('studentId', '==', studentId),
    ),
  );
  return validDocs(snap);
}

/** Οι ενδείξεις όλων των μαθητών ενός μαθήματος (καθηγητής). */
export async function fetchClassStatuses(classId: string): Promise<HomeworkStatus[]> {
  const snap = await getDocs(query(homeworkStatusCol(), where('classId', '==', classId)));
  return validDocs(snap);
}

export async function setDone(
  homework: Pick<Homework, 'id' | 'classId'>,
  studentId: string,
  done: boolean,
): Promise<void> {
  await setDoc(tdoc('homeworkStatus', homeworkStatusId(homework.id, studentId)), {
    homeworkId: homework.id,
    classId: homework.classId,
    studentId,
    done,
    doneAt: done ? serverTimestamp() : null,
  });
}

export interface SaveHomeworkInput {
  kind?: TaskKind;
  /** Αν δοθεί, ενημερώνεται το υπάρχον homework. */
  id?: string;
  classId: string;
  title: string;
  description: string;
  dueAt: Date;
  /** Συνημμένα που διατηρούνται (ήδη ανεβασμένα). */
  keep: Attachment[];
  /** Νέα αρχεία προς ανέβασμα. */
  upload: PickedFile[];
  /** Συνημμένα που αφαιρέθηκαν και πρέπει να διαγραφούν από το Storage μετά την αποθήκευση. */
  removed: Attachment[];
  teacherId: string;
}

/**
 * Ανεβάζει πρώτα τα νέα αρχεία και μετά γράφει το έγγραφο. Αν η εγγραφή αποτύχει, τα αρχεία που
 * μόλις ανέβηκαν διαγράφονται ώστε να μην μένουν ορφανά στο Storage.
 */
export async function saveHomework(input: SaveHomeworkInput): Promise<string> {
  const uploaded: Attachment[] = [];
  try {
    for (const file of input.upload) {
      uploaded.push(await uploadFile(`attachments/${input.classId}`, file));
    }
    const attachments = [...input.keep, ...uploaded];
    const fields = {
      title: input.title.trim(),
      description: input.description.trim() || null,
      dueAt: input.dueAt,
      attachments,
    };

    const kind = input.kind ?? 'homework';
    let id = input.id;
    if (id) {
      await updateDoc(tdoc(kind, id), fields);
    } else {
      const ref = doc(tcollection(kind));
      id = ref.id;
      await setDoc(ref, {
        ...fields,
        classId: input.classId,
        createdBy: input.teacherId,
        createdAt: serverTimestamp(),
      });
    }
    await deleteFiles(input.removed);
    return id;
  } catch (error) {
    await deleteFiles(uploaded);
    throw error;
  }
}

export async function deleteHomework(
  homework: Pick<Homework, 'id' | 'attachments'>,
  kind: TaskKind = 'homework',
): Promise<void> {
  await deleteDoc(tdoc(kind, homework.id));
  await deleteFiles(homework.attachments);
}
