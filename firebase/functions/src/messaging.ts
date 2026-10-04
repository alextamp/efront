import { FieldPath, FieldValue, Timestamp } from 'firebase-admin/firestore';
import { onDocumentCreated } from 'firebase-functions/firestore';
import { HttpsError, onCall } from 'firebase-functions/https';
import type { CallableRequest } from 'firebase-functions/https';
import { z } from 'zod';

import { parseInput, requireMember } from './common';
import { preview as pushPreview, sendPush } from './push';
import { tenant } from './tenant';

type Role = 'student' | 'parent' | 'teacher';

interface Participant {
  name: string;
  role: string;
}

const directId = (a: string, b: string) => `direct_${[a, b].sort().join('_')}`;
const preview = (text: string) => (text.length > 140 ? `${text.slice(0, 137)}…` : text);

function requireMessagingRole(request: CallableRequest<unknown>): {
  uid: string;
  schoolId: string;
  role: Role;
} {
  const caller = requireMember(request);
  if (caller.role !== 'teacher' && caller.role !== 'student' && caller.role !== 'parent') {
    throw new HttpsError(
      'permission-denied',
      'Τα μηνύματα είναι διαθέσιμα σε καθηγητές, μαθητές και γονείς.',
    );
  }
  return { uid: caller.uid, schoolId: caller.schoolId, role: caller.role };
}

/**
 * Ξεκινά (ή επιστρέφει την υπάρχουσα) ιδιωτική συνομιλία. Επιτρέπεται μόνο καθηγητής ↔ μαθητής
 * ή γονέας του ΙΔΙΟΥ σχολείου, όταν ο μαθητής (ή κάποιο παιδί του γονέα) είναι σε τμήμα που
 * διδάσκει ο καθηγητής.
 */
export const startConversation = onCall(async (request) => {
  const caller = requireMessagingRole(request);
  const { otherUserId } = parseInput(z.object({ otherUserId: z.string().min(1) }), request.data);
  if (otherUserId === caller.uid) {
    throw new HttpsError('invalid-argument', 'Δεν μπορείς να στείλεις μήνυμα στον εαυτό σου.');
  }
  const school = tenant(caller.schoolId);

  const [meDoc, otherDoc] = await Promise.all([
    school.doc(`users/${caller.uid}`).get(),
    school.doc(`users/${otherUserId}`).get(),
  ]);
  if (!otherDoc.exists || otherDoc.get('active') === false) {
    throw new HttpsError('not-found', 'Ο χρήστης δεν βρέθηκε.');
  }
  const otherRole = otherDoc.get('role') as string;

  // Επιτρεπτά ζεύγη: καθηγητής ↔ μαθητής/γονέας (και αντίστροφα). Όλα τα υπόλοιπα απορρίπτονται.
  const meIsTeacher = caller.role === 'teacher';
  const allowedPair = meIsTeacher
    ? otherRole === 'student' || otherRole === 'parent'
    : otherRole === 'teacher';
  if (!allowedPair) {
    throw new HttpsError(
      'permission-denied',
      'Μπορείς να στείλεις μήνυμα μόνο σε καθηγητές των τμημάτων σου.',
    );
  }

  const teacherId = meIsTeacher ? caller.uid : otherUserId;
  const learnerDoc = meIsTeacher ? otherDoc : meDoc;
  const learnerStudentIds: string[] =
    learnerDoc.get('role') === 'student'
      ? [learnerDoc.id]
      : ((learnerDoc.get('childIds') as string[] | undefined) ?? []);

  const taught = await school
    .collection('classes')
    .where('teacherIds', 'array-contains', teacherId)
    .get();
  const related = taught.docs.some((c) =>
    ((c.get('studentIds') as string[] | undefined) ?? []).some((id) =>
      learnerStudentIds.includes(id),
    ),
  );
  if (!related) {
    throw new HttpsError(
      'permission-denied',
      'Μπορείς να στείλεις μήνυμα μόνο σε καθηγητές και μαθητές/γονείς των τμημάτων σου.',
    );
  }

  const id = directId(caller.uid, otherUserId);
  const ref = school.doc(`conversations/${id}`);
  if (!(await ref.get()).exists) {
    await ref.set({
      type: 'direct',
      memberIds: [caller.uid, otherUserId],
      classId: null,
      title: null,
      participants: {
        [caller.uid]: { name: meDoc.get('fullName'), role: caller.role },
        [otherUserId]: { name: otherDoc.get('fullName'), role: otherRole },
      } satisfies Record<string, Participant>,
      lastMessage: null,
      lastReadAt: {},
      unread: { [caller.uid]: 0, [otherUserId]: 0 },
      createdAt: FieldValue.serverTimestamp(),
    });
  }
  return { conversationId: id };
});

/**
 * Μήνυμα προς ολόκληρο το τμήμα (μαθητές + γονείς). Υπάρχει ένα μόνιμο νήμα ανά τμήμα· σε κάθε
 * αποστολή ανανεώνεται η λίστα μελών με βάση το τρέχον τμήμα. Απαντήσεις γίνονται σε ιδιωτικό chat.
 */
export const sendClassBroadcast = onCall(async (request) => {
  const caller = requireMessagingRole(request);
  if (caller.role !== 'teacher') {
    throw new HttpsError('permission-denied', 'Μόνο οι καθηγητές στέλνουν μήνυμα στο τμήμα.');
  }
  const { classId, body } = parseInput(
    z.object({
      classId: z.string().min(1),
      body: z.string().trim().min(1, 'Γράψε μήνυμα.').max(2000),
    }),
    request.data,
  );
  const school = tenant(caller.schoolId);

  const classRef = school.doc(`classes/${classId}`);
  const cls = await classRef.get();
  if (!cls.exists) throw new HttpsError('not-found', 'Το τμήμα δεν βρέθηκε.');
  const teacherIds = (cls.get('teacherIds') as string[] | undefined) ?? [];
  if (!teacherIds.includes(caller.uid)) {
    throw new HttpsError('permission-denied', 'Δεν διδάσκεις σε αυτό το τμήμα.');
  }
  const studentIds = (cls.get('studentIds') as string[] | undefined) ?? [];

  const roster = await classRef.collection('roster').get();
  const parentIds = new Set<string>();
  for (const entry of roster.docs) {
    for (const p of (entry.get('parents') as { id: string }[] | undefined) ?? [])
      parentIds.add(p.id);
  }
  const memberIds = [...new Set([...teacherIds, ...studentIds, ...parentIds])];

  const teacherDocs = await Promise.all(teacherIds.map((id) => school.doc(`users/${id}`).get()));
  const participants: Record<string, Participant> = {};
  for (const d of teacherDocs) {
    if (d.exists) participants[d.id] = { name: d.get('fullName') as string, role: 'teacher' };
  }

  const id = `broadcast_${classId}`;
  const ref = school.doc(`conversations/${id}`);
  const existing = await ref.get();
  if (existing.exists) {
    await ref.update({ memberIds, participants, title: cls.get('name') });
  } else {
    await ref.set({
      type: 'broadcast',
      memberIds,
      classId,
      title: cls.get('name'),
      participants,
      lastMessage: null,
      lastReadAt: {},
      unread: {},
      createdAt: FieldValue.serverTimestamp(),
    });
  }
  await ref.collection('messages').add({
    senderId: caller.uid,
    body,
    createdAt: FieldValue.serverTimestamp(),
  });
  return { conversationId: id, recipients: memberIds.length - teacherIds.length };
});

/**
 * Κάθε νέο μήνυμα ενημερώνει τη συνομιλία: τελευταίο μήνυμα, αύξηση των αδιάβαστων για τους
 * υπόλοιπους και ένδειξη "διαβασμένο" για τον αποστολέα, και στέλνει push στους υπόλοιπους.
 */
export const onMessageCreated = onDocumentCreated(
  'schools/{schoolId}/conversations/{conversationId}/messages/{messageId}',
  async (event) => {
    const message = event.data?.data();
    if (!message) return;
    // Μηνύματα που εισάγονται μαζικά (seed, μεταφορά δεδομένων) δεν αλλάζουν lastMessage/αδιάβαστα.
    if (message['silent'] === true) return;
    const school = tenant(event.params.schoolId);
    const ref = school.doc(`conversations/${event.params.conversationId}`);
    const conversation = await ref.get();
    if (!conversation.exists) return;

    const senderId = message['senderId'] as string;
    const at = (message['createdAt'] as Timestamp | undefined) ?? Timestamp.now();
    const members = (conversation.get('memberIds') as string[] | undefined) ?? [];

    const updates: unknown[] = [
      'lastMessage',
      { text: preview(String(message['body'] ?? '')), senderId, at },
      new FieldPath('lastReadAt', senderId),
      at,
      new FieldPath('unread', senderId),
      0,
    ];
    for (const member of members) {
      if (member !== senderId)
        updates.push(new FieldPath('unread', member), FieldValue.increment(1));
    }
    const [first, second, ...rest] = updates as [string, unknown, ...unknown[]];
    await ref.update(first, second, ...rest);

    // Push προς τους υπόλοιπους: σε ιδιωτική συνομιλία τίτλος = όνομα αποστολέα, σε τμήμα = όνομα τμήματος.
    const participants =
      (conversation.get('participants') as Record<string, Participant> | undefined) ?? {};
    const senderName = participants[senderId]?.name ?? '';
    const isBroadcast = conversation.get('type') === 'broadcast';
    await sendPush(
      school,
      members.filter((m) => m !== senderId),
      {
        title: isBroadcast
          ? String(conversation.get('title') ?? 'Μήνυμα τμήματος')
          : senderName || 'Νέο μήνυμα',
        body: pushPreview(
          isBroadcast && senderName ? `${senderName}: ${message['body']}` : String(message['body']),
        ),
        data: { kind: 'message', conversationId: event.params.conversationId },
      },
    );
  },
);
