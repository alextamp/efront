import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions';
import {
  connectStorageEmulator,
  deleteObject,
  getBytes,
  getDownloadURL,
  getStorage,
  uploadBytes,
  type FirebaseStorage,
} from 'firebase/storage';
import {
  doc as fbDoc,
  addDoc,
  connectFirestoreEmulator,
  deleteDoc,
  FieldPath,
  getDoc,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import type { z } from 'zod';

import {
  announcementSchema,
  attendanceSchema,
  classSchema,
  conversationSchema,
  gradeSchema,
  submissionSchema,
  homeworkSchema,
  homeworkStatusSchema,
  messageSchema,
  rosterEntrySchema,
  schoolSchema,
  schoolSettingsSchema,
  sessionSchema,
  syllabusItemSchema,
  assignmentSchema,
  subjectSchema,
} from '../../src/types/firestore';
import { userProfileSchema } from '../../src/types/user';
import { inSchool } from './tenant';

// Τα δεδομένα του seed ζουν στο σχολείο «demo-school» (και «demo-school-b» για το δεύτερο σχολείο).
const SCHOOL = 'demo-school';
const SCHOOL_OTHER = 'demo-school-b';
const { doc, collection, ref } = inSchool(SCHOOL);
const other = inSchool(SCHOOL_OTHER);

// Τρέχει μετά το seed: npm run test:seed. Συνδέεται ως πραγματικοί demo χρήστες (όπως η εφαρμογή).
const PASSWORD = 'Demo#2026pass';

interface Session {
  db: Firestore;
  app: FirebaseApp;
  call: (name: string, data: unknown) => Promise<unknown>;
  storage: FirebaseStorage;
}

async function login(email: string): Promise<Session> {
  const app = initializeApp(
    {
      apiKey: 'fake',
      projectId: 'demo-frontistirio',
      storageBucket: 'demo-frontistirio.appspot.com',
    },
    email,
  );
  const auth = getAuth(app);
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  await signInWithEmailAndPassword(auth, email, PASSWORD);
  const db = getFirestore(app);
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  const functions = getFunctions(app, 'europe-west1');
  connectFunctionsEmulator(functions, '127.0.0.1', 5001);
  const call = async (name: string, data: unknown) =>
    (await httpsCallable(functions, name)(data)).data;
  const storage = getStorage(app);
  connectStorageEmulator(storage, '127.0.0.1', 9199);
  return { db, app, call, storage };
}

const sessions: Session[] = [];
async function as(email: string): Promise<Firestore> {
  return (await asSession(email)).db;
}
async function asSession(email: string): Promise<Session> {
  const s = await login(email);
  sessions.push(s);
  return s;
}
after(async () => {
  await Promise.all(sessions.map((s) => deleteApp(s.app)));
});

async function parseAll(db: Firestore, path: string, schema: z.ZodType): Promise<number> {
  const snap = await getDocs(collection(db, path));
  assert.ok(snap.size > 0, `κενό collection: ${path}`);
  for (const d of snap.docs) {
    const r = schema.safeParse(d.data());
    assert.ok(r.success, `${path}/${d.id}: ${r.success ? '' : r.error.message}`);
  }
  return snap.size;
}

describe('τα seeded δεδομένα ταιριάζουν με τα zod schemas της εφαρμογής (ανάγνωση ως admin)', () => {
  let admin: Firestore;
  before(async () => {
    admin = await as('admin@demo.test');
  });

  for (const [path, schema] of [
    ['users', userProfileSchema],
    ['subjects', subjectSchema],
    ['classes', classSchema],
    ['sessions', sessionSchema],
    ['attendance', attendanceSchema],
    ['grades', gradeSchema],
    ['homework', homeworkSchema],
    ['homeworkStatus', homeworkStatusSchema],
    ['assignments', assignmentSchema],
    ['submissions', submissionSchema],
    ['announcements', announcementSchema],
  ] as const) {
    it(path, async () => {
      await parseAll(admin, path, schema);
    });
  }

  it('settings/school', async () => {
    const school = await getDoc(doc(admin, 'settings/school'));
    assert.ok(schoolSettingsSchema.safeParse(school.data()).success);
  });
});

describe('queries της εφαρμογής ως μαθητής (student01: τμήματα c1, c2)', () => {
  let db: Firestore;
  const uid = 'demo-s01';
  before(async () => {
    db = await as('student01@demo.test');
  });

  it('βλέπει τα τμήματά του', async () => {
    const snap = await getDocs(
      query(collection(db, 'classes'), where('studentIds', 'array-contains', uid)),
    );
    assert.deepEqual(snap.docs.map((d) => d.id).sort(), ['demo-c1', 'demo-c2']);
  });

  it('ιστορικό παρουσιών, βαθμοί, παραδόσεις, κατάσταση homework', async () => {
    const att = await getDocs(
      query(collection(db, 'attendance'), where('studentId', '==', uid), orderBy('date', 'desc')),
    );
    assert.ok(att.size > 10);
    const grades = await getDocs(query(collection(db, 'grades'), where('studentId', '==', uid)));
    assert.equal(grades.size, 6); // 3 τεστ × 2 τμήματα
    const subs = await getDocs(query(collection(db, 'submissions'), where('studentId', '==', uid)));
    assert.ok(subs.size >= 1);
    const hw = await getDocs(
      query(collection(db, 'homeworkStatus'), where('studentId', '==', uid)),
    );
    assert.ok(hw.size >= 1);
  });

  it('homework, εργασίες, ύλη, sessions του τμήματος', async () => {
    const hw = await getDocs(query(collection(db, 'homework'), where('classId', '==', 'demo-c1')));
    assert.equal(hw.size, 2);
    const asg = await getDocs(
      query(collection(db, 'assignments'), where('classId', '==', 'demo-c1')),
    );
    assert.equal(asg.size, 2);
    const syl = await getDocs(collection(db, 'classes/demo-c1/syllabusItems'));
    assert.equal(syl.size, 8);
    const ses = await getDocs(query(collection(db, 'sessions'), where('classId', '==', 'demo-c1')));
    assert.ok(ses.size > 0);
  });

  it('ανακοινώσεις: all + τμήματος· ΟΧΙ ρόλου γονέα', async () => {
    const all = await getDocs(
      query(collection(db, 'announcements'), where('audience', '==', 'all')),
    );
    assert.equal(all.size, 1);
    const cls = await getDocs(
      query(
        collection(db, 'announcements'),
        where('audience', '==', 'class'),
        where('classId', '==', 'demo-c1'),
      ),
    );
    assert.equal(cls.size, 1);
    await assert.rejects(
      getDocs(
        query(
          collection(db, 'announcements'),
          where('audience', '==', 'role'),
          where('role', '==', 'parent'),
        ),
      ),
    );
  });

  it('συνομιλίες του: direct με τον καθηγητή + broadcast, όχι ξένες', async () => {
    const snap = await getDocs(
      query(collection(db, 'conversations'), where('memberIds', 'array-contains', uid)),
    );
    assert.equal(snap.size, 2);
    await assert.rejects(getDoc(doc(db, 'conversations/direct_demo-p1_demo-t1')));
  });

  it('ΔΕΝ βλέπει: συμμαθητές (roster), ξένα τμήματα, βαθμούς άλλων', async () => {
    await assert.rejects(getDocs(collection(db, 'classes/demo-c1/roster')));
    // Το demo-c3 είναι στον κατάλογο (με κωδικό)· ο κωδικός όμως δεν διαβάζεται ποτέ από μαθητή.
    await assert.rejects(getDoc(doc(db, 'classSecrets/demo-c3')));
    await assert.rejects(
      getDocs(query(collection(db, 'grades'), where('studentId', '==', 'demo-s02'))),
    );
  });

  it('κατάλογος καθηγητών', async () => {
    const snap = await getDocs(query(collection(db, 'users'), where('role', '==', 'teacher')));
    assert.equal(snap.size, 2);
  });
});

describe('queries ως γονέας (parent1: παιδιά s01, s02)', () => {
  let db: Firestore;
  before(async () => {
    db = await as('parent1@demo.test');
  });

  it('βλέπει τα παιδιά του και τα δεδομένα τους', async () => {
    const child = await getDoc(doc(db, 'users/demo-s01'));
    assert.equal(child.get('fullName'), 'Γιώργος Αντωνίου');
    await assert.rejects(getDoc(doc(db, 'users/demo-s03')));

    const att = await getDocs(
      query(collection(db, 'attendance'), where('studentId', 'in', ['demo-s01', 'demo-s02'])),
    );
    assert.ok(att.size > 20);
    const grades = await getDocs(
      query(collection(db, 'grades'), where('studentId', 'in', ['demo-s01', 'demo-s02'])),
    );
    assert.ok(grades.size > 0);
    await assert.rejects(
      getDocs(query(collection(db, 'grades'), where('studentId', '==', 'demo-s03'))),
    );
  });

  it('τμήματα των παιδιών (array-contains-any)', async () => {
    const snap = await getDocs(
      query(
        collection(db, 'classes'),
        where('studentIds', 'array-contains-any', ['demo-s01', 'demo-s02']),
      ),
    );
    assert.deepEqual(snap.docs.map((d) => d.id).sort(), ['demo-c1', 'demo-c2']);
  });

  it('ανακοινώσεις ρόλου γονέα, και συνομιλία με τον καθηγητή', async () => {
    const ann = await getDocs(
      query(
        collection(db, 'announcements'),
        where('audience', '==', 'role'),
        where('role', '==', 'parent'),
      ),
    );
    assert.equal(ann.size, 1);
    const conv = await getDocs(
      query(collection(db, 'conversations'), where('memberIds', 'array-contains', 'demo-p1')),
    );
    // direct με τον καθηγητή + μήνυμα τμήματος του demo-c1
    assert.equal(conv.size, 2);
  });
});

describe('queries ως καθηγητής (teacher1: c1 και c3)', () => {
  let db: Firestore;
  before(async () => {
    db = await as('teacher1@demo.test');
  });

  it('τμήματα + roster με 10 μαθητές και γονείς', async () => {
    const classes = await getDocs(
      query(collection(db, 'classes'), where('teacherIds', 'array-contains', 'demo-t1')),
    );
    assert.deepEqual(classes.docs.map((d) => d.id).sort(), ['demo-c1', 'demo-c3']);
    const roster = await getDocs(collection(db, 'classes/demo-c1/roster'));
    assert.equal(roster.size, 10);
    assert.equal(roster.docs.find((d) => d.id === 'demo-s01')?.get('parents').length, 1);
    await assert.rejects(getDocs(collection(db, 'classes/demo-c2/roster')));
  });

  it('roster, ύλη, συνομιλίες και μηνύματα ταιριάζουν με τα schemas', async () => {
    for (const [path, schema] of [
      ['classes/demo-c1/roster', rosterEntrySchema],
      ['classes/demo-c1/syllabusItems', syllabusItemSchema],
      ['conversations/direct_demo-s01_demo-t1/messages', messageSchema],
    ] as const) {
      await parseAll(db, path, schema);
    }
    const convs = await getDocs(
      query(collection(db, 'conversations'), where('memberIds', 'array-contains', 'demo-t1')),
    );
    assert.equal(convs.size, 3);
    for (const d of convs.docs) {
      const r = conversationSchema.safeParse(d.data());
      assert.ok(r.success, `conversations/${d.id}`);
    }
  });

  it('παρουσίες/βαθμοί/παραδόσεις των τμημάτων του, όχι ξένων', async () => {
    const att = await getDocs(
      query(collection(db, 'attendance'), where('classId', '==', 'demo-c1')),
    );
    assert.ok(att.size > 50);
    const grades = await getDocs(
      query(collection(db, 'grades'), where('classId', '==', 'demo-c1')),
    );
    assert.equal(grades.size, 30);
    const subs = await getDocs(
      query(collection(db, 'submissions'), where('classId', '==', 'demo-c1')),
    );
    assert.equal(subs.size, 4);
    await assert.rejects(
      getDocs(query(collection(db, 'grades'), where('classId', '==', 'demo-c2'))),
    );
  });
});

describe('εγγραφή σε μάθημα (eclass-style) με πραγματικό login', () => {
  it('ο μαθητής βλέπει τον κατάλογο και ΟΧΙ τον κωδικό εγγραφής', async () => {
    const db = await as('student07@demo.test');
    const catalog = await getDocs(
      query(collection(db, 'classes'), where('enrollmentMode', 'in', ['open', 'code'])),
    );
    assert.deepEqual(catalog.docs.map((d) => d.id).sort(), ['demo-c1', 'demo-c2', 'demo-c3']);
    await assert.rejects(getDoc(doc(db, 'classSecrets/demo-c3')));
  });

  it('student07 εγγράφεται στο ανοιχτό demo-c2 και εμφανίζεται στο roster του καθηγητή', async () => {
    const s = await asSession('student07@demo.test');
    await s.call('enrollInClass', { classId: 'demo-c2' });
    const mine = await getDocs(
      query(collection(s.db, 'classes'), where('studentIds', 'array-contains', 'demo-s07')),
    );
    assert.deepEqual(mine.docs.map((d) => d.id).sort(), ['demo-c1', 'demo-c2', 'demo-c3']);

    const teacher = await as('teacher2@demo.test');
    const roster = await getDocs(collection(teacher, 'classes/demo-c2/roster'));
    assert.equal(roster.size, 7);
    assert.equal(roster.docs.find((d) => d.id === 'demo-s07')?.get('parents').length, 1);
  });

  it('student01 στο demo-c3 (κωδικός XHM2026): λάθος κωδικός απορρίπτεται, σωστός περνά', async () => {
    const s = await asSession('student01@demo.test');
    await assert.rejects(s.call('enrollInClass', { classId: 'demo-c3', code: 'λάθος' }));
    await s.call('enrollInClass', { classId: 'demo-c3', code: 'xhm2026' });
    const c3 = await getDoc(doc(s.db, 'classes/demo-c3'));
    assert.ok((c3.get('studentIds') as string[]).includes('demo-s01'));
  });

  it('αποχώρηση από ανοιχτό μάθημα, όχι ο καθηγητής', async () => {
    const s = await asSession('student07@demo.test');
    await s.call('leaveClass', { classId: 'demo-c2' });
    const mine = await getDocs(
      query(collection(s.db, 'classes'), where('studentIds', 'array-contains', 'demo-s07')),
    );
    assert.deepEqual(mine.docs.map((d) => d.id).sort(), ['demo-c1', 'demo-c3']);
    const teacher = await asSession('teacher1@demo.test');
    await assert.rejects(teacher.call('leaveClass', { classId: 'demo-c1' }));
  });
});

describe('λήψη παρουσιών (ροή της εφαρμογής) → προβολή μαθητή/γονέα', () => {
  const classId = 'demo-c1';
  const date = '2099-01-05';
  const sessionId = `${classId}_${date}_1700`;
  const students = Array.from({ length: 10 }, (_, i) => `demo-s${String(i + 1).padStart(2, '0')}`);

  it('ο καθηγητής αποθηκεύει όλη την τάξη με ένα batch (όπως το saveAttendance)', async () => {
    const db = await as('teacher1@demo.test');
    const roster = await getDocs(collection(db, `classes/${classId}/roster`));
    assert.equal(roster.size, 10);

    const batch = writeBatch(db);
    batch.set(doc(db, 'sessions', sessionId), {
      classId,
      date,
      start: '17:00',
      end: '18:30',
      createdBy: 'demo-t1',
      createdAt: serverTimestamp(),
    });
    const status = (id: string) =>
      id === 'demo-s01'
        ? 'absent'
        : id === 'demo-s02'
          ? 'late'
          : id === 'demo-s03'
            ? 'excused'
            : 'present';
    for (const studentId of students) {
      batch.set(doc(db, 'attendance', `${sessionId}_${studentId}`), {
        classId,
        sessionId,
        studentId,
        date,
        status: status(studentId),
        markedBy: 'demo-t1',
        markedAt: serverTimestamp(),
      });
    }
    await batch.commit();

    const saved = await getDocs(
      query(
        collection(db, 'attendance'),
        where('classId', '==', classId),
        where('sessionId', '==', sessionId),
      ),
    );
    assert.equal(saved.size, 10);
  });

  it('ο μαθητής βλέπει την απουσία του στο μάθημα, ο γονέας των παιδιών του', async () => {
    const student = await as('student01@demo.test');
    const own = await getDocs(
      query(
        collection(student, 'attendance'),
        where('studentId', '==', 'demo-s01'),
        where('classId', '==', classId),
      ),
    );
    const latest = own.docs
      .map((d) => d.data())
      .sort((a, b) => b['date'].localeCompare(a['date']))[0];
    assert.equal(latest?.['date'], date);
    assert.equal(latest?.['status'], 'absent');

    const parent = await as('parent1@demo.test');
    const sibling = await getDocs(
      query(
        collection(parent, 'attendance'),
        where('studentId', '==', 'demo-s02'),
        where('classId', '==', classId),
      ),
    );
    assert.ok(sibling.docs.some((d) => d.get('status') === 'late' && d.get('date') === date));
    await assert.rejects(
      getDocs(
        query(
          collection(parent, 'attendance'),
          where('studentId', '==', 'demo-s03'),
          where('classId', '==', classId),
        ),
      ),
    );
  });

  it('η διόρθωση (re-save) αλλάζει την κατάσταση χωρίς διπλότυπα', async () => {
    const db = await as('teacher1@demo.test');
    await writeBatch(db)
      .set(doc(db, 'attendance', `${sessionId}_demo-s01`), {
        classId,
        sessionId,
        studentId: 'demo-s01',
        date,
        status: 'excused',
        markedBy: 'demo-t1',
        markedAt: serverTimestamp(),
      })
      .commit();
    const saved = await getDocs(
      query(
        collection(db, 'attendance'),
        where('classId', '==', classId),
        where('sessionId', '==', sessionId),
      ),
    );
    assert.equal(saved.size, 10);
    assert.equal(
      saved.docs.find((d) => d.get('studentId') === 'demo-s01')?.get('status'),
      'excused',
    );
  });
});

describe('βαθμολόγηση τεστ (ροή της εφαρμογής) → προβολή μαθητή/γονέα', () => {
  const classId = 'demo-c1';
  const testId = 'e2eTest1';
  const grade = (studentId: string, score: number, comment: string | null = null) => ({
    classId,
    subjectId: 'math',
    studentId,
    testId,
    title: 'Τεστ e2e',
    score,
    date: '2099-02-01',
    comment,
    teacherId: 'demo-t1',
    createdAt: serverTimestamp(),
  });

  it('ο καθηγητής καταχωρεί βαθμούς για όλη την τάξη με ένα batch', async () => {
    const db = await as('teacher1@demo.test');
    const batch = writeBatch(db);
    for (let i = 1; i <= 10; i++) {
      const id = `demo-s${String(i).padStart(2, '0')}`;
      batch.set(
        doc(db, 'grades', `${testId}_${id}`),
        grade(id, 10 + i, i === 1 ? 'Μπράβο!' : null),
      );
    }
    await batch.commit();
    const saved = await getDocs(
      query(
        collection(db, 'grades'),
        where('classId', '==', classId),
        where('testId', '==', testId),
      ),
    );
    assert.equal(saved.size, 10);
  });

  it('ο μαθητής βλέπει τον βαθμό του, ο γονέας των παιδιών του, και ισχύουν τα schemas', async () => {
    const student = await as('student01@demo.test');
    const own = await getDocs(
      query(collection(student, 'grades'), where('studentId', '==', 'demo-s01')),
    );
    const mine = own.docs.find((d) => d.id === `${testId}_demo-s01`);
    assert.equal(mine?.get('score'), 11);
    assert.ok(gradeSchema.safeParse(mine?.data()).success);

    const parent = await as('parent1@demo.test');
    const sibling = await getDocs(
      query(collection(parent, 'grades'), where('studentId', '==', 'demo-s02')),
    );
    assert.equal(sibling.docs.find((d) => d.id === `${testId}_demo-s02`)?.get('score'), 12);
    await assert.rejects(
      getDocs(query(collection(parent, 'grades'), where('studentId', '==', 'demo-s03'))),
    );
  });

  it('διόρθωση βαθμού, άδειασμα βαθμού (διαγραφή) και διαγραφή όλου του τεστ', async () => {
    const db = await as('teacher1@demo.test');
    const fix = writeBatch(db);
    fix.set(doc(db, 'grades', `${testId}_demo-s01`), grade('demo-s01', 19.5, 'Διόρθωση'));
    fix.delete(doc(db, 'grades', `${testId}_demo-s02`));
    await fix.commit();
    const after = await getDocs(
      query(
        collection(db, 'grades'),
        where('classId', '==', classId),
        where('testId', '==', testId),
      ),
    );
    assert.equal(after.size, 9);
    assert.equal(after.docs.find((d) => d.get('studentId') === 'demo-s01')?.get('score'), 19.5);

    const wipe = writeBatch(db);
    after.forEach((d) => wipe.delete(d.ref));
    await wipe.commit();
    const gone = await getDocs(
      query(
        collection(db, 'grades'),
        where('classId', '==', classId),
        where('testId', '==', testId),
      ),
    );
    assert.equal(gone.size, 0);
  });

  it('ο μαθητής δεν μπορεί να γράψει ή να αλλάξει βαθμό', async () => {
    const db = await as('student01@demo.test');
    await assert.rejects(
      writeBatch(db)
        .set(doc(db, 'grades', `hack_demo-s01`), { ...grade('demo-s01', 20), testId: 'hack' })
        .commit(),
    );
  });
});

describe('homework με συνημμένα (ροή της εφαρμογής)', () => {
  const classId = 'demo-c1';
  const path = `attachments/${classId}/e2e_ask.pdf`;
  const pdf = new Uint8Array([37, 80, 68, 70]);

  it('ο καθηγητής ανεβάζει αρχείο και δημιουργεί homework· οι μαθητές το διαβάζουν και το κατεβάζουν', async () => {
    const teacher = await asSession('teacher1@demo.test');
    await uploadBytes(ref(teacher.storage, path), pdf, { contentType: 'application/pdf' });
    await setDoc(doc(teacher.db, 'homework', 'e2eHw1'), {
      classId,
      title: 'Ασκήσεις e2e',
      description: null,
      dueAt: new Date('2099-03-01T18:00:00'),
      attachments: [{ path, name: 'ask.pdf', size: 4, contentType: 'application/pdf' }],
      createdBy: 'demo-t1',
      createdAt: serverTimestamp(),
    });

    const student = await asSession('student02@demo.test');
    const hw = await getDocs(
      query(collection(student.db, 'homework'), where('classId', '==', classId)),
    );
    const created = hw.docs.find((d) => d.id === 'e2eHw1');
    assert.ok(created);
    assert.equal((created.get('dueAt') as Timestamp).toDate().getFullYear(), 2099);
    assert.equal((await getBytes(ref(student.storage, path))).byteLength, 4);

    const parent = await asSession('parent1@demo.test');
    assert.equal((await getBytes(ref(parent.storage, path))).byteLength, 4);
  });

  it('μαθητής εκτός τμήματος δεν κατεβάζει το αρχείο· μαθητής δεν ανεβάζει συνημμένα', async () => {
    const outsider = await asSession('student08@demo.test'); // δεν είναι στο demo-c2
    await assert.rejects(getBytes(ref(outsider.storage, `attachments/demo-c2/x.pdf`)));
    const student = await asSession('student02@demo.test');
    await assert.rejects(
      uploadBytes(ref(student.storage, `attachments/${classId}/hack.pdf`), pdf, {
        contentType: 'application/pdf',
      }),
    );
    await assert.rejects(
      uploadBytes(ref(student.storage, `attachments/${classId}/big.exe`), pdf, {
        contentType: 'application/x-msdownload',
      }),
    );
  });

  it('ο μαθητής σημειώνει "έγινε" για τον εαυτό του· ο καθηγητής και ο γονέας το βλέπουν', async () => {
    const student = await as('student02@demo.test');
    await setDoc(doc(student, 'homeworkStatus', 'e2eHw1_demo-s02'), {
      homeworkId: 'e2eHw1',
      classId,
      studentId: 'demo-s02',
      done: true,
      doneAt: serverTimestamp(),
    });
    await assert.rejects(
      setDoc(doc(student, 'homeworkStatus', 'e2eHw1_demo-s03'), {
        homeworkId: 'e2eHw1',
        classId,
        studentId: 'demo-s03',
        done: true,
        doneAt: serverTimestamp(),
      }),
    );

    const teacher = await as('teacher1@demo.test');
    const statuses = await getDocs(
      query(collection(teacher, 'homeworkStatus'), where('classId', '==', classId)),
    );
    assert.ok(statuses.docs.some((d) => d.id === 'e2eHw1_demo-s02' && d.get('done') === true));

    const parent = await as('parent1@demo.test');
    const mine = await getDocs(
      query(
        collection(parent, 'homeworkStatus'),
        where('classId', '==', classId),
        where('studentId', '==', 'demo-s02'),
      ),
    );
    assert.equal(mine.docs.find((d) => d.id === 'e2eHw1_demo-s02')?.get('done'), true);

    await updateDoc(doc(student, 'homeworkStatus', 'e2eHw1_demo-s02'), {
      done: false,
      doneAt: null,
    });
  });

  it('ο καθηγητής διορθώνει και διαγράφει το homework και το αρχείο του', async () => {
    const teacher = await asSession('teacher1@demo.test');
    await updateDoc(doc(teacher.db, 'homework', 'e2eHw1'), {
      title: 'Ασκήσεις e2e (διορθωμένο)',
      dueAt: new Date('2099-03-02T18:00:00'),
      attachments: [],
    });
    await deleteObject(ref(teacher.storage, path));
    await deleteDoc(doc(teacher.db, 'homework', 'e2eHw1'));
    const left = await getDocs(
      query(collection(teacher.db, 'homework'), where('classId', '==', classId)),
    );
    assert.ok(!left.docs.some((d) => d.id === 'e2eHw1'));

    const student = await asSession('student02@demo.test');
    await assert.rejects(deleteDoc(doc(student.db, 'homework', 'e2eHw1')));
  });
});

describe('ύλη μαθήματος (ροή της εφαρμογής)', () => {
  const items = 'classes/demo-c1/syllabusItems';

  it('ο καθηγητής προσθέτει ενότητα, αλλάζει κατάσταση με ημερομηνίες και αναδιατάσσει', async () => {
    const teacher = await as('teacher1@demo.test');
    const before = await getDocs(collection(teacher, items));
    assert.equal(before.size, 8);

    await setDoc(doc(teacher, items, 'e2eItem'), {
      title: 'Νέα ενότητα',
      position: 99,
      status: 'notStarted',
      startedAt: null,
      completedAt: null,
    });
    await updateDoc(doc(teacher, items, 'e2eItem'), {
      status: 'completed',
      startedAt: new Date(),
      completedAt: new Date(),
    });
    const batch = writeBatch(teacher);
    batch.update(doc(teacher, items, 'e2eItem'), { position: 1 });
    batch.update(doc(teacher, items, 'item01'), { position: 99 });
    await batch.commit();
    await updateDoc(doc(teacher, items, 'e2eItem'), {
      status: 'notStarted',
      startedAt: null,
      completedAt: null,
    });
  });

  it('ο μαθητής και ο γονέας διαβάζουν την ύλη, αλλά δεν την αλλάζουν', async () => {
    for (const email of ['student02@demo.test', 'parent1@demo.test']) {
      const db = await as(email);
      const snap = await getDocs(collection(db, items));
      assert.equal(snap.size, 9, email);
      const parsed = snap.docs.map((d) => syllabusItemSchema.safeParse(d.data()));
      assert.ok(
        parsed.every((p) => p.success),
        email,
      );
      await assert.rejects(updateDoc(doc(db, items, 'e2eItem'), { status: 'completed' }), email);
    }
    const teacher = await as('teacher1@demo.test');
    await deleteDoc(doc(teacher, items, 'e2eItem'));
    const other = await as('teacher2@demo.test');
    await assert.rejects(updateDoc(doc(other, items, 'item02'), { status: 'completed' }));
  });
});

describe('εργασίες με παράδοση αρχείων (ροή της εφαρμογής)', () => {
  const classId = 'demo-c1';
  const assignmentId = 'e2eAs1';
  const subId = `${assignmentId}_demo-s03`;
  const folder = `submissions/${classId}/${assignmentId}/demo-s03`;
  const photo = new Uint8Array([255, 216, 255, 224]);
  const file = (name: string) => ({
    path: `${folder}/${name}`,
    name,
    size: 4,
    contentType: 'image/jpeg',
  });

  it('ο καθηγητής δημιουργεί την εργασία· οι μαθητές την βλέπουν', async () => {
    const teacher = await as('teacher1@demo.test');
    await setDoc(doc(teacher, 'assignments', assignmentId), {
      classId,
      title: 'Εργασία e2e',
      description: null,
      dueAt: new Date('2099-04-01T23:59:00'),
      attachments: [],
      createdBy: 'demo-t1',
      createdAt: serverTimestamp(),
    });
    const student = await as('student03@demo.test');
    const list = await getDocs(
      query(collection(student, 'assignments'), where('classId', '==', classId)),
    );
    assert.ok(list.docs.some((d) => d.id === assignmentId));
  });

  it('ο μαθητής ανεβάζει φωτογραφία και παραδίδει· δεν ανεβάζει στον φάκελο άλλου', async () => {
    const s = await asSession('student03@demo.test');
    await uploadBytes(ref(s.storage, `${folder}/foto.jpg`), photo, { contentType: 'image/jpeg' });
    await setDoc(doc(s.db, 'submissions', subId), {
      assignmentId,
      classId,
      studentId: 'demo-s03',
      files: [file('foto.jpg')],
      submittedAt: serverTimestamp(),
    });

    const other = await asSession('student04@demo.test');
    await assert.rejects(
      uploadBytes(ref(other.storage, `${folder}/hack.jpg`), photo, { contentType: 'image/jpeg' }),
    );
    await assert.rejects(getBytes(ref(other.storage, `${folder}/foto.jpg`)));
    await assert.rejects(getDoc(doc(other.db, 'submissions', subId)));
  });

  it('ο καθηγητής και ο γονέας του μαθητή βλέπουν την παράδοση και το αρχείο', async () => {
    const teacher = await asSession('teacher1@demo.test');
    const list = await getDocs(
      query(
        collection(teacher.db, 'submissions'),
        where('classId', '==', classId),
        where('assignmentId', '==', assignmentId),
      ),
    );
    assert.equal(list.size, 1);
    assert.equal((await getBytes(ref(teacher.storage, `${folder}/foto.jpg`))).byteLength, 4);

    const parent = await asSession('parent2@demo.test'); // γονέας του demo-s03
    const own = await getDocs(
      query(
        collection(parent.db, 'submissions'),
        where('classId', '==', classId),
        where('studentId', '==', 'demo-s03'),
      ),
    );
    assert.ok(own.docs.some((d) => d.id === subId));
    assert.equal((await getBytes(ref(parent.storage, `${folder}/foto.jpg`))).byteLength, 4);
  });

  it('ο μαθητής ενημερώνει την παράδοση μέχρι να βαθμολογηθεί', async () => {
    const s = await asSession('student03@demo.test');
    await uploadBytes(ref(s.storage, `${folder}/foto2.jpg`), photo, { contentType: 'image/jpeg' });
    await updateDoc(doc(s.db, 'submissions', subId), {
      files: [file('foto.jpg'), file('foto2.jpg')],
      submittedAt: serverTimestamp(),
    });
    const after = await getDoc(doc(s.db, 'submissions', subId));
    assert.equal((after.get('files') as unknown[]).length, 2);
  });

  it('ο καθηγητής βαθμολογεί· ο μαθητής βλέπει βαθμό/σχόλιο και δεν αλλάζει πια την παράδοση', async () => {
    const teacher = await as('teacher1@demo.test');
    await updateDoc(doc(teacher, 'submissions', subId), {
      score: 17.5,
      feedback: 'Πολύ καλή δουλειά',
      gradedAt: serverTimestamp(),
      gradedBy: 'demo-t1',
    });
    await assert.rejects(
      updateDoc(doc(teacher, 'submissions', subId), {
        score: 25,
        feedback: null,
        gradedAt: serverTimestamp(),
        gradedBy: 'demo-t1',
      }),
    );

    const s = await asSession('student03@demo.test');
    const graded = await getDoc(doc(s.db, 'submissions', subId));
    assert.equal(graded.get('score'), 17.5);
    assert.ok(submissionSchema.safeParse(graded.data()).success);
    await assert.rejects(
      updateDoc(doc(s.db, 'submissions', subId), {
        files: [file('foto.jpg')],
        submittedAt: serverTimestamp(),
      }),
    );
    await assert.rejects(updateDoc(doc(s.db, 'submissions', subId), { score: 20 }));
  });

  it('τα demo αρχεία του seed ανοίγουν για τον μαθητή και τον καθηγητή', async () => {
    const path = 'submissions/demo-c1/demo-c1_as1/demo-s01/ergasia.pdf';
    const student = await asSession('student01@demo.test');
    const bytes = await getBytes(ref(student.storage, path));
    assert.ok(bytes.byteLength > 100);
    const teacher = await asSession('teacher1@demo.test');
    assert.ok((await getBytes(ref(teacher.storage, path))).byteLength > 100);
  });
});

describe('μηνύματα σε πραγματικό χρόνο (ροή της εφαρμογής)', () => {
  const direct = 'direct_demo-s01_demo-t1';
  const waitFor = async <T>(
    read: () => Promise<T | null | undefined | false>,
    ms = 8000,
  ): Promise<T> => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      const value = await read();
      if (value) return value;
      await new Promise((r) => setTimeout(r, 150));
    }
    throw new Error('timeout');
  };
  const messagesOf = (db: Firestore, id: string) =>
    getDocs(
      query(
        collection(db, 'conversations', id, 'messages'),
        orderBy('createdAt', 'desc'),
        limit(30),
      ),
    );

  it('ο μαθητής βλέπει τις συνομιλίες του με ονόματα και αδιάβαστα (schemas OK)', async () => {
    const db = await as('student01@demo.test');
    const snap = await getDocs(
      query(collection(db, 'conversations'), where('memberIds', 'array-contains', 'demo-s01')),
    );
    assert.equal(snap.size, 2);
    for (const d of snap.docs) assert.ok(conversationSchema.safeParse(d.data()).success, d.id);
    const conv = snap.docs.find((d) => d.id === direct);
    assert.equal(conv?.get('participants')['demo-t1'].name, 'Ιωάννα Παπαγεωργίου');
    assert.equal(conv?.get('unread')['demo-s01'], 1);
    assert.equal(snap.docs.find((d) => d.id === 'broadcast_demo-c1')?.get('unread')['demo-s01'], 1);
  });

  it('ανοίγοντας το νήμα: διαβάζει μηνύματα (ταξινομημένα) και μηδενίζει τα αδιάβαστά του', async () => {
    const db = await as('student01@demo.test');
    const msgs = await messagesOf(db, direct);
    assert.equal(msgs.size, 4);
    assert.equal(msgs.docs[0]?.get('senderId'), 'demo-t1'); // νεότερο πρώτα
    for (const d of msgs.docs) assert.ok(messageSchema.safeParse(d.data()).success);

    await updateDoc(
      doc(db, 'conversations', direct),
      new FieldPath('lastReadAt', 'demo-s01'),
      serverTimestamp(),
      new FieldPath('unread', 'demo-s01'),
      0,
    );
    const after = await getDoc(doc(db, 'conversations', direct));
    assert.equal(after.get('unread')['demo-s01'], 0);
    assert.ok(after.get('lastReadAt')['demo-s01']);
  });

  it('ο μαθητής στέλνει μήνυμα· το trigger ενημερώνει lastMessage και τα αδιάβαστα του καθηγητή', async () => {
    const student = await as('student01@demo.test');
    await addDoc(collection(student, 'conversations', direct, 'messages'), {
      senderId: 'demo-s01',
      body: 'Ευχαριστώ, θα το φέρω!',
      createdAt: serverTimestamp(),
    });
    const teacher = await as('teacher1@demo.test');
    const conv = await waitFor(async () => {
      const snap = await getDoc(doc(teacher, 'conversations', direct));
      return snap.get('lastMessage')?.text === 'Ευχαριστώ, θα το φέρω!' ? snap : null;
    });
    assert.equal(conv.get('unread')['demo-t1'], 1);
    assert.equal(conv.get('unread')['demo-s01'], 0);
    assert.equal(conv.get('lastMessage').senderId, 'demo-s01');
  });

  it('απόδειξη ανάγνωσης: όταν διαβάσει ο καθηγητής, ο μαθητής βλέπει lastReadAt ≥ ώρα μηνύματος', async () => {
    const teacher = await as('teacher1@demo.test');
    await updateDoc(
      doc(teacher, 'conversations', direct),
      new FieldPath('lastReadAt', 'demo-t1'),
      serverTimestamp(),
      new FieldPath('unread', 'demo-t1'),
      0,
    );
    const student = await as('student01@demo.test');
    const conv = await getDoc(doc(student, 'conversations', direct));
    const newest = (await messagesOf(student, direct)).docs[0];
    const readAt = (conv.get('lastReadAt')['demo-t1'] as Timestamp).toMillis();
    assert.ok(readAt >= (newest?.get('createdAt') as Timestamp).toMillis());
  });

  it('μήνυμα τμήματος: μόνο ο καθηγητής γράφει· τα μέλη βλέπουν και μετρούν αδιάβαστα', async () => {
    const teacher = await asSession('teacher1@demo.test');
    const sent = (await teacher.call('sendClassBroadcast', {
      classId: 'demo-c1',
      body: 'Αύριο φέρτε τα τετράδια.',
    })) as {
      conversationId: string;
      recipients: number;
    };
    assert.equal(sent.conversationId, 'broadcast_demo-c1');
    assert.equal(sent.recipients, 10 + 5); // 10 μαθητές + 5 γονείς των παιδιών του τμήματος

    const student = await as('student02@demo.test');
    const conv = await waitFor(async () => {
      const snap = await getDoc(doc(student, 'conversations', 'broadcast_demo-c1'));
      return snap.get('lastMessage')?.text === 'Αύριο φέρτε τα τετράδια.' ? snap : null;
    });
    assert.equal(conv.get('unread')['demo-s02'], 2); // 1 από το seed + 1 νέο
    await assert.rejects(
      addDoc(collection(student, 'conversations', 'broadcast_demo-c1', 'messages'), {
        senderId: 'demo-s02',
        body: 'απάντηση',
        createdAt: serverTimestamp(),
      }),
    );

    const parent = await as('parent1@demo.test');
    assert.ok((await getDoc(doc(parent, 'conversations', 'broadcast_demo-c1'))).exists());
    const outsider = await as('student08@demo.test'); // δεν είναι στο demo-c2, αλλά είναι στο c1 → μέλος
    assert.ok((await getDoc(doc(outsider, 'conversations', 'broadcast_demo-c1'))).exists());
    const other = await as('teacher2@demo.test'); // δεν διδάσκει στο demo-c1
    await assert.rejects(getDoc(doc(other, 'conversations', 'broadcast_demo-c1')));
  });

  it('startConversation: μαθητής → καθηγητής του τμήματός του, και ο ίδιος δρόμος για τους δύο', async () => {
    const student = await asSession('student07@demo.test');
    const a = (await student.call('startConversation', { otherUserId: 'demo-t2' })) as {
      conversationId: string;
    };
    const teacher = await asSession('teacher2@demo.test');
    const b = (await teacher.call('startConversation', { otherUserId: 'demo-s07' })) as {
      conversationId: string;
    };
    assert.equal(a.conversationId, b.conversationId);
    await assert.rejects(student.call('startConversation', { otherUserId: 'demo-s08' })); // μαθητής → μαθητής
    const msg = await getDocs(
      query(
        collection(student.db, 'conversations'),
        where('memberIds', 'array-contains', 'demo-s07'),
      ),
    );
    assert.ok(msg.docs.some((d) => d.id === a.conversationId));
  });
});

describe('ανακοινώσεις (queries της εφαρμογής ανά ρόλο)', () => {
  const ann = collection;
  /** Τα ίδια queries με το fetchAnnouncements της εφαρμογής. */
  async function visible(db: Firestore, role: string, classIds: string[], authorId?: string) {
    const col = (d: Firestore) => ann(d, 'announcements');
    const queries = [
      query(col(db), where('audience', '==', 'all')),
      query(col(db), where('audience', '==', 'role'), where('role', '==', role)),
      query(col(db), where('audience', '==', 'class'), where('classId', 'in', classIds)),
      ...(authorId ? [query(col(db), where('authorId', '==', authorId))] : []),
    ];
    const results = await Promise.all(queries.map((q) => getDocs(q)));
    return new Set(results.flatMap((r) => r.docs.map((d) => d.id)));
  }

  it('μαθητής: ανακοίνωση προς όλους + του τμήματός του, όχι των γονέων', async () => {
    const db = await as('student01@demo.test');
    const ids = await visible(db, 'student', ['demo-c1', 'demo-c2']);
    assert.deepEqual([...ids].sort(), ['demo-ann1', 'demo-ann2']);
  });

  it('γονέας: προς όλους + ρόλου γονέα + τμήματος των παιδιών του', async () => {
    const db = await as('parent1@demo.test');
    const ids = await visible(db, 'parent', ['demo-c1', 'demo-c2']);
    assert.deepEqual([...ids].sort(), ['demo-ann1', 'demo-ann2', 'demo-ann3']);
    const snap = await getDocs(
      query(collection(db, 'announcements'), where('audience', '==', 'all')),
    );
    for (const d of snap.docs) assert.ok(announcementSchema.safeParse(d.data()).success, d.id);
    assert.equal(snap.docs[0]?.get('authorName'), 'Αλέξανδρος Διευθυντής');
  });

  it('καθηγητής: δικά του τμήματα και δικές του δημοσιεύσεις· όχι ξένου τμήματος', async () => {
    const db = await as('teacher1@demo.test');
    assert.deepEqual(
      [...(await visible(db, 'teacher', ['demo-c1', 'demo-c3'], 'demo-t1'))].sort(),
      ['demo-ann1', 'demo-ann2'],
    );
    const other = await as('teacher2@demo.test');
    await assert.rejects(
      getDocs(
        query(
          collection(other, 'announcements'),
          where('audience', '==', 'class'),
          where('classId', 'in', ['demo-c1']),
        ),
      ),
    );
  });

  it('admin: βλέπει όλες τις ανακοινώσεις με ένα query', async () => {
    const db = await as('admin@demo.test');
    assert.equal((await getDocs(collection(db, 'announcements'))).size, 3);
  });

  it('δημοσίευση: καθηγητής σε δικό του τμήμα· όχι σε όλους· όχι μαθητής· επεξεργασία/διαγραφή από τον συγγραφέα', async () => {
    const teacher = await as('teacher1@demo.test');
    const data = (extra: Record<string, unknown> = {}) => ({
      authorId: 'demo-t1',
      authorName: 'Ιωάννα Παπαγεωργίου',
      title: 'Τεστ e2e',
      body: 'Κεφάλαιο 4',
      audience: 'class',
      classId: 'demo-c1',
      role: null,
      pinned: false,
      createdAt: serverTimestamp(),
      ...extra,
    });
    const created = await addDoc(collection(teacher, 'announcements'), data());
    await assert.rejects(
      addDoc(collection(teacher, 'announcements'), data({ audience: 'all', classId: null })),
    );
    await assert.rejects(
      addDoc(collection(teacher, 'announcements'), data({ classId: 'demo-c2' })),
    );

    const student = await as('student01@demo.test');
    await assert.rejects(
      addDoc(collection(student, 'announcements'), data({ authorId: 'demo-s01' })),
    );

    await updateDoc(doc(teacher, 'announcements', created.id), {
      title: 'Τεστ e2e (διορθωμένο)',
      body: 'Κεφάλαιο 5',
      pinned: true,
    });
    const other = await as('teacher2@demo.test');
    await assert.rejects(deleteDoc(doc(other, 'announcements', created.id)));
    await deleteDoc(doc(teacher, 'announcements', created.id));
  });

  it('push token: ο χρήστης το καταχωρεί και το διαγράφει, κανείς άλλος δεν το διαβάζει', async () => {
    const student = await as('student03@demo.test');
    const path = doc(student, 'users/demo-s03/pushTokens/ExponentPushToken[e2e-token]');
    await setDoc(path, {
      token: 'ExponentPushToken[e2e-token]',
      platform: 'ios',
      updatedAt: serverTimestamp(),
    });
    const teacher = await as('teacher1@demo.test');
    await assert.rejects(
      getDoc(doc(teacher, 'users/demo-s03/pushTokens/ExponentPushToken[e2e-token]')),
    );
    await assert.rejects(
      setDoc(doc(teacher, 'users/demo-s03/pushTokens/ExponentPushToken[hack]'), {
        token: 'ExponentPushToken[hack]',
        platform: 'ios',
        updatedAt: serverTimestamp(),
      }),
    );
    await deleteDoc(path);
    assert.equal((await getDoc(path)).exists(), false);
  });
});

describe('πολλαπλά σχολεία (seed με πραγματικούς χρήστες)', () => {
  it('ο admin του Β βλέπει μόνο τα δικά του δεδομένα, όχι του Α', async () => {
    const db = await as('adminb@demo.test');
    const mine = await getDocs(other.collection(db, 'classes'));
    assert.deepEqual(
      mine.docs.map((d) => d.id),
      ['b-c1'],
    );
    const users = await getDocs(other.collection(db, 'users'));
    assert.equal(users.size, 5);
    await assert.rejects(getDocs(collection(db, 'classes')));
    await assert.rejects(getDoc(doc(db, 'users/demo-admin')));
    await assert.rejects(getDoc(doc(db, 'settings/school')));
    await assert.rejects(getDocs(collection(db, 'announcements')));
  });

  it('ο admin του Α δεν βλέπει το Β και κάθε σχολείο έχει τις δικές του ανακοινώσεις', async () => {
    const a = await as('admin@demo.test');
    await assert.rejects(getDocs(other.collection(a, 'classes')));
    await assert.rejects(getDoc(other.doc(a, 'announcements/b-ann1')));
    assert.equal((await getDocs(collection(a, 'announcements'))).size, 3);
    const b = await as('adminb@demo.test');
    assert.deepEqual(
      (await getDocs(other.collection(b, 'announcements'))).docs.map((d) => d.id),
      ['b-ann1'],
    );
  });

  it('μαθητές και γονείς του Β: μόνο τα δικά τους δεδομένα· τίποτα από το Α', async () => {
    const student = await as('studentb1@demo.test');
    assert.ok((await getDoc(other.doc(student, 'classes/b-c1'))).exists());
    await assert.rejects(getDoc(doc(student, 'classes/demo-c1')));
    await assert.rejects(getDocs(collection(student, 'grades')));
    const parent = await as('parentb1@demo.test');
    assert.ok((await getDoc(other.doc(parent, 'users/demoB-s1'))).exists());
    await assert.rejects(getDoc(doc(parent, 'users/demo-s01')));
  });

  it('το έγγραφο του σχολείου διαβάζεται μόνο από τα μέλη του· οι κωδικοί/slugs μόνο από functions', async () => {
    const student = await as('student01@demo.test');
    const school = await getDoc(fbDoc(student, 'schools', SCHOOL));
    assert.equal(school.get('slug'), 'dokimi');
    await assert.rejects(getDoc(fbDoc(student, 'schools', SCHOOL_OTHER)));
    await assert.rejects(getDoc(fbDoc(student, 'schoolCodes', 'DEMO-2026')));
    await assert.rejects(getDoc(fbDoc(student, 'slugs', 'dokimi')));
    await assert.rejects(getDoc(fbDoc(student, 'platform', 'stats')));
  });

  it('ο super_admin βλέπει τα σχολεία και το platform, αλλά κανένα δεδομένο μαθητών/γονέων', async () => {
    const sa = await as('superadmin@demo.test');
    assert.ok((await getDoc(fbDoc(sa, 'schools', SCHOOL))).exists());
    assert.ok((await getDoc(fbDoc(sa, 'schools', SCHOOL_OTHER))).exists());
    assert.equal((await getDoc(fbDoc(sa, 'platform', 'stats'))).get('schools'), 2);
    await assert.rejects(getDocs(collection(sa, 'users')));
    await assert.rejects(getDocs(other.collection(sa, 'users')));
    await assert.rejects(getDoc(doc(sa, 'grades/demo-c1_test1_demo-s01')));
  });
});

describe('branding σχολείου (χρώμα και λογότυπο)', () => {
  const schoolRef = (db: Firestore) => fbDoc(db, 'schools', SCHOOL);

  it('ο admin αλλάζει το χρώμα και το λογότυπο· μαθητές, γονείς και καθηγητές το βλέπουν', async () => {
    const admin = await asSession('admin@demo.test');
    const logoRef = ref(admin.storage, 'branding/logo_e2e.png');
    await uploadBytes(logoRef, new Uint8Array([137, 80, 78, 71]), { contentType: 'image/png' });
    const logoUrl = await getDownloadURL(logoRef);
    await updateDoc(schoolRef(admin.db), { accentColor: '#8A1D3E', logoUrl });

    for (const email of ['student01@demo.test', 'parent1@demo.test', 'teacher1@demo.test']) {
      const s = await asSession(email);
      const school = await getDoc(schoolRef(s.db));
      assert.ok(schoolSchema.safeParse(school.data()).success, email);
      assert.equal(school.get('accentColor'), '#8A1D3E', email);
      assert.equal(school.get('logoUrl'), logoUrl, email);
      assert.equal((await getBytes(ref(s.storage, 'branding/logo_e2e.png'))).byteLength, 4, email);
    }
  });

  it('απορρίπτονται: άκυρο χρώμα, αλλαγή plan/status/joinCode, αλλαγή από μη admin, λογότυπο από μαθητή', async () => {
    const admin = await asSession('admin@demo.test');
    await assert.rejects(updateDoc(schoolRef(admin.db), { accentColor: 'red' }));
    await assert.rejects(updateDoc(schoolRef(admin.db), { accentColor: '#12345' }));
    await assert.rejects(updateDoc(schoolRef(admin.db), { plan: 'free' }));
    await assert.rejects(updateDoc(schoolRef(admin.db), { status: 'suspended' }));
    await assert.rejects(updateDoc(schoolRef(admin.db), { joinCode: 'HACK-0000' }));

    const teacher = await asSession('teacher1@demo.test');
    await assert.rejects(updateDoc(schoolRef(teacher.db), { accentColor: '#000000' }));
    const student = await asSession('student01@demo.test');
    await assert.rejects(
      uploadBytes(ref(student.storage, 'branding/logo_hack.png'), new Uint8Array([1]), {
        contentType: 'image/png',
      }),
    );
    // το λογότυπο δεν μπορεί να είναι μεγαλύτερο από 1 MB ούτε μη εικόνα
    await assert.rejects(
      uploadBytes(ref(admin.storage, 'branding/big.png'), new Uint8Array(1024 * 1024 + 1), {
        contentType: 'image/png',
      }),
    );
    await assert.rejects(
      uploadBytes(ref(admin.storage, 'branding/doc.pdf'), new Uint8Array([1]), {
        contentType: 'application/pdf',
      }),
    );
  });

  it('το branding του ενός σχολείου δεν αγγίζει το άλλο', async () => {
    const adminB = await asSession('adminb@demo.test');
    const other = await getDoc(fbDoc(adminB.db, 'schools', SCHOOL_OTHER));
    assert.equal(other.get('accentColor'), '#8A3E1D');
    assert.equal(other.get('logoUrl'), null);
    await assert.rejects(updateDoc(schoolRef(adminB.db), { accentColor: '#000000' }));
    // επαναφορά του demo ώστε το seed να μένει αμετάβλητο για τα επόμενα tests
    const admin = await asSession('admin@demo.test');
    await updateDoc(schoolRef(admin.db), { accentColor: '#1D3E8A', logoUrl: null });
  });
});
