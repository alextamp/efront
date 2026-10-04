import {
  type CollectionReference,
  type DocumentData,
  type DocumentReference,
  type FirestoreDataConverter,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
  type SnapshotOptions,
  type WithFieldValue,
} from 'firebase/firestore';
import type { z } from 'zod';

import {
  announcementSchema,
  assignmentSchema,
  attendanceSchema,
  classSchema,
  conversationSchema,
  gradeSchema,
  homeworkSchema,
  homeworkStatusSchema,
  messageSchema,
  pushTokenSchema,
  rosterEntrySchema,
  schoolSettingsSchema,
  sessionSchema,
  subjectSchema,
  submissionSchema,
  syllabusItemSchema,
  type Announcement,
  type Assignment,
  type Attendance,
  type Conversation,
  type Grade,
  type Homework,
  type HomeworkStatus,
  type Message,
  type PushToken,
  type RosterEntry,
  type SchoolClass,
  type SchoolSettings,
  type Session,
  type Subject,
  type Submission,
  type SyllabusItem,
} from '@/types/firestore';
import { userProfileSchema, type UserProfile } from '@/types/user';
import { tcollection, tdoc } from './tenant';

/**
 * Converter που επικυρώνει με zod ό,τι διαβάζεται από τη βάση και προσθέτει το `id`.
 * Στην εγγραφή αφαιρεί το `id` (είναι το document id, όχι πεδίο).
 */
function converter<S extends z.ZodType, M extends { id: string }>(
  schema: S,
): FirestoreDataConverter<M, DocumentData> {
  return {
    toFirestore(model: WithFieldValue<M>): DocumentData {
      const { id: _id, ...data } = model as DocumentData;
      return data;
    },
    fromFirestore(snapshot: QueryDocumentSnapshot, options?: SnapshotOptions): M {
      const data = schema.parse(snapshot.data(options)) as object;
      return { ...data, id: snapshot.id } as M;
    },
  };
}

type Col<M extends { id: string }> = CollectionReference<M, DocumentData>;
type Ref<M extends { id: string }> = DocumentReference<M, DocumentData>;

const typed = <M extends { id: string }>(path: string, schema: z.ZodType): Col<M> =>
  tcollection(path).withConverter(converter<z.ZodType, M>(schema));

// ---------------------------------------------------------------- collections

export const usersCol = () => typed<UserProfile>('users', userProfileSchema);
export const subjectsCol = () => typed<Subject>('subjects', subjectSchema);
export const classesCol = () => typed<SchoolClass>('classes', classSchema);
export const sessionsCol = () => typed<Session>('sessions', sessionSchema);
export const attendanceCol = () => typed<Attendance>('attendance', attendanceSchema);
export const gradesCol = () => typed<Grade>('grades', gradeSchema);
export const homeworkCol = () => typed<Homework>('homework', homeworkSchema);
export const homeworkStatusCol = () =>
  typed<HomeworkStatus>('homeworkStatus', homeworkStatusSchema);
export const assignmentsCol = () => typed<Assignment>('assignments', assignmentSchema);
export const submissionsCol = () => typed<Submission>('submissions', submissionSchema);
export const conversationsCol = () => typed<Conversation>('conversations', conversationSchema);
export const announcementsCol = () =>
  typed<Announcement & { id: string }>('announcements', announcementSchema);

// Υποσυλλογές
export const rosterCol = (classId: string) =>
  typed<RosterEntry>(`classes/${classId}/roster`, rosterEntrySchema);
export const syllabusCol = (classId: string) =>
  typed<SyllabusItem>(`classes/${classId}/syllabusItems`, syllabusItemSchema);
export const messagesCol = (conversationId: string) =>
  typed<Message>(`conversations/${conversationId}/messages`, messageSchema);
export const pushTokensCol = (uid: string) =>
  typed<PushToken>(`users/${uid}/pushTokens`, pushTokenSchema);

export const schoolSettingsRef = (): Ref<SchoolSettings & { id: string }> =>
  tdoc('settings', 'school').withConverter(
    converter<z.ZodType, SchoolSettings & { id: string }>(schoolSettingsSchema),
  );

// ------------------------------------------------------------ ντετερμινιστικά ids
// Τα ids ταυτίζονται με αυτά που απαιτούν τα Security Rules (αποφεύγουν διπλότυπα).

const hhmm = (time: string) => time.replace(':', '');

export const sessionId = (classId: string, date: string, start: string) =>
  `${classId}_${date}_${hhmm(start)}`;
export const attendanceId = (sessionId_: string, studentId: string) => `${sessionId_}_${studentId}`;
export const homeworkStatusId = (homeworkId: string, studentId: string) =>
  `${homeworkId}_${studentId}`;
export const submissionId = (assignmentId: string, studentId: string) =>
  `${assignmentId}_${studentId}`;
/** Ένα direct chat ανά ζεύγος χρηστών (ταξινομημένα uid). */
export const directConversationId = (a: string, b: string) => `direct_${[a, b].sort().join('_')}`;

/**
 * Επιστρέφει τα έγγραφα που περνούν την επικύρωση του schema. Ένα κατεστραμμένο έγγραφο
 * παραλείπεται (με προειδοποίηση) αντί να κρατά ολόκληρη τη λίστα εκτός λειτουργίας.
 */
export function validDocs<M>(snapshot: QuerySnapshot<M>): M[] {
  const items: M[] = [];
  for (const d of snapshot.docs) {
    try {
      items.push(d.data());
    } catch (error) {
      console.warn(`Άκυρο έγγραφο ${d.ref.path}`, error);
    }
  }
  return items;
}
