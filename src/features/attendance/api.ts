import { doc, getDocs, query, serverTimestamp, where, writeBatch } from 'firebase/firestore';

import { db } from '@/lib/firebase';
import {
  attendanceCol,
  attendanceId,
  rosterCol,
  sessionId as makeSessionId,
  sessionsCol,
  validDocs,
} from '@/lib/firestore';
import type { Attendance, RosterEntry, ScheduleSlot, Session } from '@/types/firestore';
import { toStoredStatus, type DraftMark } from './summary';
import { tcollection } from '@/lib/tenant';

export async function fetchRoster(classId: string): Promise<RosterEntry[]> {
  const entries = validDocs(await getDocs(rosterCol(classId)));
  return entries.sort((a, b) => a.fullName.localeCompare(b.fullName, 'el'));
}

export async function fetchSessionsOn(classId: string, date: string): Promise<Session[]> {
  return validDocs(
    await getDocs(query(sessionsCol(), where('classId', '==', classId), where('date', '==', date))),
  );
}

export async function fetchSessionAttendance(
  classId: string,
  sessionId: string,
): Promise<Attendance[]> {
  return validDocs(
    await getDocs(
      query(attendanceCol(), where('classId', '==', classId), where('sessionId', '==', sessionId)),
    ),
  );
}

/** Ιστορικό ενός μαθητή σε ένα μάθημα, νεότερα πρώτα (ταξινόμηση στον client: λίγες εγγραφές, χωρίς σύνθετο index). */
export async function fetchStudentAttendance(
  studentId: string,
  classId: string,
): Promise<Attendance[]> {
  const records = validDocs(
    await getDocs(
      query(attendanceCol(), where('studentId', '==', studentId), where('classId', '==', classId)),
    ),
  );
  return records.sort((a, b) => b.date.localeCompare(a.date));
}

export interface SaveAttendanceInput {
  classId: string;
  date: string;
  slot: Pick<ScheduleSlot, 'start' | 'end'>;
  /** true όταν η συνεδρία δεν υπάρχει ακόμα και πρέπει να δημιουργηθεί. */
  createSession: boolean;
  marks: Readonly<Record<string, DraftMark>>;
  teacherId: string;
}

/**
 * Αποθηκεύει ΟΛΗ την τάξη με ένα μόνο batch (ένα round-trip, ατομικά): τη συνεδρία της
 * ημέρας (αν δεν υπάρχει) και μία εγγραφή παρουσίας ανά μαθητή.
 */
export async function saveAttendance(input: SaveAttendanceInput): Promise<string> {
  const sessionId = makeSessionId(input.classId, input.date, input.slot.start);
  const batch = writeBatch(db);

  if (input.createSession) {
    batch.set(doc(tcollection('sessions'), sessionId), {
      classId: input.classId,
      date: input.date,
      start: input.slot.start,
      end: input.slot.end,
      createdBy: input.teacherId,
      createdAt: serverTimestamp(),
    });
  }

  for (const [studentId, mark] of Object.entries(input.marks)) {
    batch.set(doc(tcollection('attendance'), attendanceId(sessionId, studentId)), {
      classId: input.classId,
      sessionId,
      studentId,
      date: input.date,
      status: toStoredStatus(mark),
      markedBy: input.teacherId,
      markedAt: serverTimestamp(),
    });
  }

  await batch.commit();
  return sessionId;
}
