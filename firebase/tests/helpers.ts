import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc as fbDoc, setDoc, Timestamp } from 'firebase/firestore';

import { doc, SCHOOL_A, SCHOOL_B } from './tenant';

const root = join(__dirname, '..');

/** Τα ids/claims των χαρακτήρων που χρησιμοποιούν όλα τα tests. */
export const actors = {
  admin: { uid: 'admin1', claims: { role: 'admin', schoolId: SCHOOL_A } },
  teacherA: { uid: 'tA', claims: { role: 'teacher', schoolId: SCHOOL_A } },
  teacherB: { uid: 'tB', claims: { role: 'teacher', schoolId: SCHOOL_A } },
  student1: { uid: 's1', claims: { role: 'student', schoolId: SCHOOL_A } },
  student2: { uid: 's2', claims: { role: 'student', schoolId: SCHOOL_A } },
  /** Μαθητής που ΔΕΝ ανήκει στο τμήμα A. */
  student3: { uid: 's3', claims: { role: 'student', schoolId: SCHOOL_A } },
  /** Γονέας του student1. */
  parent1: { uid: 'p1', claims: { role: 'parent', schoolId: SCHOOL_A, children: ['s1'] } },
  /** Γονέας του student3 (άσχετος με το τμήμα A). */
  parent2: { uid: 'p2', claims: { role: 'parent', schoolId: SCHOOL_A, children: ['s3'] } },
} as const;

/** Χρήστες του σχολείου Β — για τα tests απομόνωσης (ίδια uid-ρόλοι με άλλο schoolId). */
export const actorsB = {
  adminB: { uid: 'adminB', claims: { role: 'admin', schoolId: SCHOOL_B } },
  teacherB1: { uid: 'tB1', claims: { role: 'teacher', schoolId: SCHOOL_B } },
  studentB1: { uid: 'sB1', claims: { role: 'student', schoolId: SCHOOL_B } },
  parentB1: { uid: 'pB1', claims: { role: 'parent', schoolId: SCHOOL_B, children: ['sB1'] } },
  /** Ο ιδιοκτήτης της πλατφόρμας: χωρίς schoolId. */
  superAdmin: { uid: 'super1', claims: { role: 'super_admin' } },
  /** Έγκυρος ρόλος αλλά χωρίς schoolId (π.χ. ημιτελής λογαριασμός). */
  noSchool: { uid: 'orphan1', claims: { role: 'admin' } },
} as const;

export type ActorName = keyof typeof actors;
export type ActorBName = keyof typeof actorsB;

export const classA = 'cA';
export const classB = 'cB';

export async function createEnv(): Promise<RulesTestEnvironment> {
  return initializeTestEnvironment({
    projectId: 'demo-frontistirio',
    firestore: { rules: readFileSync(join(root, 'firestore.rules'), 'utf8') },
    storage: { rules: readFileSync(join(root, 'storage.rules'), 'utf8') },
  });
}

export function as(env: RulesTestEnvironment, name: ActorName | ActorBName) {
  const { uid, claims } = name in actors ? actors[name as ActorName] : actorsB[name as ActorBName];
  return env.authenticatedContext(uid, claims);
}

/** Βασικά δεδομένα (γράφονται χωρίς rules): 2 τμήματα, χρήστες, ένα session, homework, assignment. */
export async function seedBaseline(env: RulesTestEnvironment): Promise<void> {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const now = Timestamp.now();
    const profile = (id: string, role: string, extra: Record<string, unknown> = {}) =>
      setDoc(doc(db, 'users', id), {
        role,
        fullName: `User ${id}`,
        email: `${id}@demo.test`,
        active: true,
        mustChangePassword: false,
        childIds: [],
        parentIds: [],
        ...extra,
      });

    await setDoc(fbDoc(db, 'schools', SCHOOL_A), {
      name: 'Σχολείο Α',
      slug: 'school-a',
      joinCode: 'AAAA-1111',
      logoUrl: null,
      accentColor: '#1D3E8A',
      plan: 'basic',
      status: 'active',
    });
    await setDoc(fbDoc(db, 'schools', SCHOOL_B), {
      name: 'Σχολείο Β',
      slug: 'school-b',
      joinCode: 'BBBB-2222',
      logoUrl: null,
      accentColor: '#8A1D3E',
      plan: 'basic',
      status: 'active',
    });

    await Promise.all([
      profile('admin1', 'admin'),
      profile('tA', 'teacher'),
      profile('tB', 'teacher'),
      profile('s1', 'student', { parentIds: ['p1'] }),
      profile('s2', 'student'),
      profile('s3', 'student', { parentIds: ['p2'] }),
      profile('p1', 'parent', { childIds: ['s1'] }),
      profile('p2', 'parent', { childIds: ['s3'] }),
      setDoc(doc(db, 'classes', classA), {
        name: 'Μαθηματικά Β΄ Λυκείου',
        subjectId: 'math',
        teacherIds: ['tA'],
        studentIds: ['s1', 's2'],
        schedule: [],
      }),
      setDoc(doc(db, 'classes', classB), {
        name: 'Φυσική Β΄ Λυκείου',
        subjectId: 'physics',
        teacherIds: ['tB'],
        studentIds: ['s3'],
        schedule: [],
      }),
      setDoc(doc(db, 'classes', classA, 'roster', 's1'), { fullName: 'User s1' }),
      setDoc(doc(db, 'sessions', 'cA_2026-10-02_1700'), {
        classId: classA,
        date: '2026-10-02',
        start: '17:00',
        end: '18:30',
      }),
      setDoc(doc(db, 'homework', 'hA'), {
        classId: classA,
        title: 'Ασκήσεις 1-10',
        dueAt: now,
        createdBy: 'tA',
        createdAt: now,
      }),
      setDoc(doc(db, 'assignments', 'aA'), {
        classId: classA,
        title: 'Εργασία κεφ. 2',
        dueAt: now,
        createdBy: 'tA',
        createdAt: now,
      }),
      setDoc(doc(db, 'grades', 't1_s1'), {
        testId: 't1',
        classId: classA,
        subjectId: 'math',
        studentId: 's1',
        title: 'Διαγώνισμα 1',
        score: 17.5,
        date: '2026-09-30',
        teacherId: 'tA',
        createdAt: now,
      }),
      setDoc(doc(db, 'grades', 't3_s3'), {
        testId: 't3',
        classId: classB,
        subjectId: 'physics',
        studentId: 's3',
        title: 'Τεστ',
        score: 12,
        date: '2026-09-30',
        teacherId: 'tB',
        createdAt: now,
      }),
      setDoc(doc(db, 'attendance', 'cA_2026-10-02_1700_s1'), {
        classId: classA,
        sessionId: 'cA_2026-10-02_1700',
        studentId: 's1',
        date: '2026-10-02',
        status: 'present',
        markedBy: 'tA',
        markedAt: now,
      }),
      setDoc(doc(db, 'conversations', 'conv1'), {
        type: 'direct',
        memberIds: ['tA', 's1'],
        lastReadAt: {},
        unread: { tA: 3, s1: 2 },
      }),
      setDoc(doc(db, 'conversations', 'convB'), {
        type: 'broadcast',
        memberIds: ['tA', 's1', 's2'],
        classId: classA,
        lastReadAt: {},
        unread: { s1: 1, s2: 1 },
      }),
    ]);
  });
}
