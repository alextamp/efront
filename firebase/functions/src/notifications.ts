import { FieldValue } from 'firebase-admin/firestore';
import { onDocumentCreated } from 'firebase-functions/firestore';
import { HttpsError, onCall } from 'firebase-functions/https';
import { z } from 'zod';

import { parseInput, requireRole } from './common';
import { preview, sendPush } from './push';
import { activeUsers, classAudience, parentsOfStudents } from './recipients';
import { tenant } from './tenant';

/** Νέα ανακοίνωση → όλοι, τα μέλη του τμήματος ή όσοι έχουν τον ρόλο (εκτός από τον συγγραφέα). */
export const onAnnouncementCreated = onDocumentCreated(
  'schools/{schoolId}/announcements/{announcementId}',
  async (event) => {
    const a = event.data?.data();
    if (!a) return;
    const school = tenant(event.params.schoolId);

    let recipients: string[] = [];
    if (a['audience'] === 'all') recipients = await activeUsers(school);
    else if (a['audience'] === 'role') recipients = await activeUsers(school, a['role'] as string);
    else if (a['audience'] === 'class') {
      const audience = await classAudience(school, a['classId'] as string);
      if (audience) recipients = [...audience.teachers, ...audience.students, ...audience.parents];
    }

    await sendPush(
      school,
      recipients.filter((id) => id !== a['authorId']),
      {
        title: String(a['title']),
        body: preview(`${a['authorName'] ?? ''}: ${a['body'] ?? ''}`),
        data: { kind: 'announcement', id: event.params.announcementId },
      },
    );
  },
);

async function notifyNewTask(
  schoolId: string,
  kind: 'homework' | 'assignment',
  classId: string,
  id: string,
  title: string,
) {
  const school = tenant(schoolId);
  const audience = await classAudience(school, classId);
  if (!audience) return;
  await sendPush(school, [...audience.students, ...audience.parents], {
    title: `${kind === 'homework' ? 'Νέο homework' : 'Νέα εργασία'} — ${audience.className}`,
    body: title,
    data: { kind, classId, id },
  });
}

/** Νέο homework → μαθητές και γονείς του τμήματος. */
export const onHomeworkCreated = onDocumentCreated(
  'schools/{schoolId}/homework/{homeworkId}',
  async (event) => {
    const h = event.data?.data();
    if (h) {
      await notifyNewTask(
        event.params.schoolId,
        'homework',
        h['classId'] as string,
        event.params.homeworkId,
        String(h['title']),
      );
    }
  },
);

/** Νέα εργασία → μαθητές και γονείς του τμήματος. */
export const onAssignmentCreated = onDocumentCreated(
  'schools/{schoolId}/assignments/{assignmentId}',
  async (event) => {
    const a = event.data?.data();
    if (a) {
      await notifyNewTask(
        event.params.schoolId,
        'assignment',
        a['classId'] as string,
        event.params.assignmentId,
        String(a['title']),
      );
    }
  },
);

/**
 * Ειδοποιεί τους γονείς των απόντων μαθητών μετά την αποθήκευση παρουσιών (προαιρετικό, το
 * ζητά ο καθηγητής). Κάθε μαθητής ειδοποιείται το πολύ μία φορά ανά μάθημα, ακόμη κι αν
 * ξαναγίνει αποθήκευση. Οι δικαιολογημένες απουσίες δεν στέλνουν ειδοποίηση.
 */
export const notifyAbsences = onCall(async (request) => {
  const { uid, schoolId } = requireRole(
    request,
    'teacher',
    'Μόνο οι καθηγητές στέλνουν ειδοποιήσεις απουσίας.',
  );
  const { classId, sessionId } = parseInput(
    z.object({ classId: z.string().min(1), sessionId: z.string().min(1) }),
    request.data,
  );
  const school = tenant(schoolId);

  const audience = await classAudience(school, classId);
  if (!audience) throw new HttpsError('not-found', 'Το τμήμα δεν βρέθηκε.');
  if (!audience.teachers.includes(uid)) {
    throw new HttpsError('permission-denied', 'Δεν διδάσκεις σε αυτό το τμήμα.');
  }

  const sessionRef = school.doc(`sessions/${sessionId}`);
  const session = await sessionRef.get();
  if (!session.exists || session.get('classId') !== classId) {
    throw new HttpsError('not-found', 'Το μάθημα δεν βρέθηκε.');
  }
  const alreadyNotified = new Set(
    (session.get('notifiedStudentIds') as string[] | undefined) ?? [],
  );
  const date = session.get('date') as string;

  const absent = await school
    .collection('attendance')
    .where('classId', '==', classId)
    .where('sessionId', '==', sessionId)
    .where('status', '==', 'absent')
    .get();
  const studentIds = absent.docs
    .map((d) => d.get('studentId') as string)
    .filter((id) => !alreadyNotified.has(id));
  if (studentIds.length === 0) return { students: 0, parents: 0 };

  const names = await Promise.all(studentIds.map((id) => school.doc(`users/${id}`).get()));
  const nameOf = new Map(names.map((d) => [d.id, (d.get('fullName') as string | undefined) ?? '']));
  const parents = await parentsOfStudents(school, studentIds);

  let parentCount = 0;
  const [, month, day] = date.split('-');
  for (const studentId of studentIds) {
    const parentIds = parents.get(studentId) ?? [];
    parentCount += parentIds.length;
    await sendPush(school, parentIds, {
      title: `Απουσία — ${audience.className}`,
      body: `${nameOf.get(studentId)} απουσίασε από το μάθημα της ${day}/${month}.`,
      data: { kind: 'attendance', classId, studentId },
    });
  }
  await sessionRef.update({ notifiedStudentIds: FieldValue.arrayUnion(...studentIds) });
  return { students: studentIds.length, parents: parentCount };
});
