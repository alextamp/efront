import { Timestamp } from 'firebase/firestore';
import { z } from 'zod';

import { roleSchema, userProfileSchema } from './user';

/**
 * Zod schemas για κάθε collection του Firestore. Είναι η μοναδική πηγή αλήθειας
 * για τους τύπους (z.infer) και επικυρώνουν τα δεδομένα που διαβάζονται από τη βάση.
 * Οι ημερομηνίες-με-ώρα είναι Timestamp → Date· οι ημερολογιακές ημερομηνίες είναι
 * strings 'YYYY-MM-DD' (αποφεύγουν προβλήματα ζώνης ώρας και ταξινομούνται λεξικογραφικά).
 */

const timestamp = z.instanceof(Timestamp).transform((t) => t.toDate());
const optionalTimestamp = timestamp.nullish();
export const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const timeString = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

export const attachmentSchema = z.object({
  path: z.string(),
  name: z.string(),
  size: z.number(),
  contentType: z.string(),
});
export type Attachment = z.infer<typeof attachmentSchema>;

// ---- users (βλ. user.ts) + push tokens
export { userProfileSchema };
export const pushTokenSchema = z.object({
  token: z.string(),
  platform: z.enum(['ios', 'android']),
  updatedAt: timestamp,
});
export type PushToken = z.infer<typeof pushTokenSchema> & { id: string };

// ---- schools/{schoolId}: το ίδιο το σχολείο (tenant)
export const schoolPlanSchema = z.enum(['free', 'basic', 'pro']);
export const schoolStatusSchema = z.enum(['active', 'suspended']);

export const schoolSchema = z.object({
  name: z.string(),
  slug: z.string().default(''),
  logoUrl: z.string().nullish(),
  /** Χρώμα του σχολείου (#RRGGBB)· αλλάζει το κύριο χρώμα του θέματος. */
  accentColor: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .default('#1D3E8A'),
  plan: schoolPlanSchema.default('free'),
  status: schoolStatusSchema.default('active'),
});
export type School = z.infer<typeof schoolSchema> & { id: string };

// ---- settings/school
export const schoolSettingsSchema = z.object({
  name: z.string(),
  address: z.string(),
  phone: z.string(),
  email: z.string(),
  hours: z.array(z.string()).default([]),
  mapUrl: z.string().nullish(),
});
export type SchoolSettings = z.infer<typeof schoolSettingsSchema>;

// ---- subjects
export const subjectSchema = z.object({ name: z.string() });
export type Subject = z.infer<typeof subjectSchema> & { id: string };

// ---- classes (+ roster, syllabusItems)
export const scheduleSlotSchema = z.object({
  /** 1 = Δευτέρα … 7 = Κυριακή. */
  day: z.number().int().min(1).max(7),
  start: timeString,
  end: timeString,
});
export type ScheduleSlot = z.infer<typeof scheduleSlotSchema>;

/** Τρόπος εγγραφής σε μάθημα: ανοιχτή, με κωδικό, ή μόνο από τη γραμματεία (eclass-style). */
export const enrollmentModeSchema = z.enum(['open', 'code', 'closed']);
export type EnrollmentMode = z.infer<typeof enrollmentModeSchema>;

export const classSchema = z.object({
  name: z.string(),
  subjectId: z.string(),
  schoolYear: z.string().nullish(),
  room: z.string().nullish(),
  teacherIds: z.array(z.string()).default([]),
  studentIds: z.array(z.string()).default([]),
  schedule: z.array(scheduleSlotSchema).default([]),
  /** Τα παλιά τμήματα χωρίς το πεδίο θεωρούνται κλειστά (ασφαλής προεπιλογή). */
  enrollmentMode: enrollmentModeSchema.default('closed'),
});
export type SchoolClass = z.infer<typeof classSchema> & { id: string };

/** classes/{id}/roster/{studentId}: αντίγραφο στοιχείων μαθητή για καθηγητές (όνομα, γονείς). */
export const rosterEntrySchema = z.object({
  fullName: z.string(),
  avatarUrl: z.string().nullish(),
  parents: z.array(z.object({ id: z.string(), fullName: z.string() })).default([]),
});
export type RosterEntry = z.infer<typeof rosterEntrySchema> & { id: string };

export const syllabusStatusSchema = z.enum(['notStarted', 'inProgress', 'completed']);
export type SyllabusStatus = z.infer<typeof syllabusStatusSchema>;

export const syllabusItemSchema = z.object({
  title: z.string(),
  position: z.number().int(),
  status: syllabusStatusSchema,
  startedAt: optionalTimestamp,
  completedAt: optionalTimestamp,
});
export type SyllabusItem = z.infer<typeof syllabusItemSchema> & { id: string };

// ---- sessions / attendance
export const sessionSchema = z.object({
  classId: z.string(),
  date: dateString,
  start: timeString,
  end: timeString,
  topic: z.string().nullish(),
  createdBy: z.string().nullish(),
  createdAt: optionalTimestamp,
});
export type Session = z.infer<typeof sessionSchema> & { id: string };

export const attendanceStatusSchema = z.enum(['present', 'absent', 'late', 'excused']);
export type AttendanceStatus = z.infer<typeof attendanceStatusSchema>;

export const attendanceSchema = z.object({
  classId: z.string(),
  sessionId: z.string(),
  studentId: z.string(),
  date: dateString,
  status: attendanceStatusSchema,
  note: z.string().nullish(),
  markedBy: z.string(),
  markedAt: timestamp,
});
export type Attendance = z.infer<typeof attendanceSchema> & { id: string };

// ---- grades (κλίμακα 0–20)
export const gradeSchema = z.object({
  classId: z.string(),
  subjectId: z.string(),
  studentId: z.string(),
  /** Το τεστ στο οποίο ανήκει ο βαθμός· το id του εγγράφου είναι {testId}_{studentId}. */
  testId: z.string().default(''),
  title: z.string(),
  score: z.number().min(0).max(20),
  date: dateString,
  comment: z.string().nullish(),
  teacherId: z.string(),
  createdAt: timestamp,
});
export type Grade = z.infer<typeof gradeSchema> & { id: string };

// ---- homework / homeworkStatus
export const homeworkSchema = z.object({
  classId: z.string(),
  title: z.string(),
  description: z.string().nullish(),
  dueAt: timestamp,
  attachments: z.array(attachmentSchema).default([]),
  createdBy: z.string(),
  createdAt: timestamp,
});
export type Homework = z.infer<typeof homeworkSchema> & { id: string };

export const homeworkStatusSchema = z.object({
  homeworkId: z.string(),
  classId: z.string(),
  studentId: z.string(),
  done: z.boolean(),
  doneAt: optionalTimestamp,
});
export type HomeworkStatus = z.infer<typeof homeworkStatusSchema> & { id: string };

// ---- assignments / submissions
export const assignmentSchema = homeworkSchema;
export type Assignment = Homework;

export const submissionSchema = z.object({
  assignmentId: z.string(),
  classId: z.string(),
  studentId: z.string(),
  files: z.array(attachmentSchema).default([]),
  submittedAt: timestamp,
  score: z.number().min(0).max(20).nullish(),
  feedback: z.string().nullish(),
  gradedAt: optionalTimestamp,
  gradedBy: z.string().nullish(),
});
export type Submission = z.infer<typeof submissionSchema> & { id: string };

// ---- conversations / messages
export const participantSchema = z.object({ name: z.string(), role: z.string() });

export const conversationSchema = z.object({
  type: z.enum(['direct', 'broadcast']),
  memberIds: z.array(z.string()),
  classId: z.string().nullish(),
  /** Τίτλος για τα μηνύματα τμήματος (το όνομα του τμήματος). */
  title: z.string().nullish(),
  /** Ονόματα συμμετεχόντων (direct: και οι δύο, broadcast: οι καθηγητές). */
  participants: z.record(z.string(), participantSchema).default({}),
  lastMessage: z.object({ text: z.string(), senderId: z.string(), at: timestamp }).nullish(),
  /** uid → πότε διάβασε τελευταία φορά (αποδείξεις ανάγνωσης). */
  lastReadAt: z.record(z.string(), timestamp).default({}),
  /** uid → αριθμός αδιάβαστων μηνυμάτων (το αυξάνει η Cloud Function, το μηδενίζει ο ίδιος ο χρήστης). */
  unread: z.record(z.string(), z.number()).default({}),
  createdAt: optionalTimestamp,
});
export type Conversation = z.infer<typeof conversationSchema> & { id: string };

export const messageSchema = z.object({
  senderId: z.string(),
  body: z.string(),
  createdAt: timestamp,
});
export type Message = z.infer<typeof messageSchema> & { id: string };

// ---- announcements
export const announcementAudienceSchema = z.enum(['all', 'class', 'role']);
export type AnnouncementAudience = z.infer<typeof announcementAudienceSchema>;

export const announcementSchema = z.object({
  authorId: z.string(),
  /** Αντίγραφο του ονόματος συγγραφέα (οι μαθητές δεν διαβάζουν προφίλ διαχειριστών). */
  authorName: z.string().default(''),
  title: z.string(),
  body: z.string(),
  audience: announcementAudienceSchema,
  classId: z.string().nullable(),
  role: roleSchema.nullable(),
  pinned: z.boolean(),
  createdAt: timestamp,
});
export type Announcement = z.infer<typeof announcementSchema> & { id: string };
