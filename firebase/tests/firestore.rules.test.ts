import assert from 'node:assert/strict';
import { after, afterEach, before, beforeEach, describe, it } from 'node:test';
import {
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  deleteDoc,
  FieldPath,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

import { collection, doc, SCHOOL_A } from './tenant';
import { as, classA, classB, createEnv, seedBaseline } from './helpers';

let env: RulesTestEnvironment;

before(async () => {
  env = await createEnv();
});
after(async () => {
  await env.cleanup();
});
beforeEach(async () => {
  await env.clearFirestore();
  await seedBaseline(env);
});
afterEach(() => undefined);

describe('users', () => {
  it('ο χρήστης διαβάζει το δικό του προφίλ', async () => {
    await assertSucceeds(getDoc(doc(as(env, 'student1').firestore(), 'users/s1')));
  });

  it('ο μαθητής ΔΕΝ διαβάζει προφίλ άλλου μαθητή', async () => {
    await assertFails(getDoc(doc(as(env, 'student1').firestore(), 'users/s2')));
  });

  it('όλοι διαβάζουν προφίλ καθηγητών (κατάλογος)', async () => {
    await assertSucceeds(getDoc(doc(as(env, 'student1').firestore(), 'users/tA')));
    await assertSucceeds(
      getDocs(
        query(collection(as(env, 'parent1').firestore(), 'users'), where('role', '==', 'teacher')),
      ),
    );
  });

  it('ο γονέας διαβάζει το παιδί του αλλά όχι ξένο παιδί', async () => {
    await assertSucceeds(getDoc(doc(as(env, 'parent1').firestore(), 'users/s1')));
    await assertFails(getDoc(doc(as(env, 'parent1').firestore(), 'users/s3')));
  });

  it('ο admin διαβάζει οποιονδήποτε', async () => {
    await assertSucceeds(getDoc(doc(as(env, 'admin').firestore(), 'users/p2')));
  });

  it('ο χρήστης δεν μπορεί να αλλάξει τον ρόλο του', async () => {
    await assertFails(
      updateDoc(doc(as(env, 'student1').firestore(), 'users/s1'), { role: 'admin' }),
    );
  });

  it('ο χρήστης αλλάζει μόνο phone και mustChangePassword → false', async () => {
    const db = as(env, 'student1').firestore();
    await assertSucceeds(updateDoc(doc(db, 'users/s1'), { phone: '6900000000' }));
    await assertSucceeds(updateDoc(doc(db, 'users/s1'), { mustChangePassword: false }));
    await assertFails(updateDoc(doc(db, 'users/s1'), { mustChangePassword: true }));
    await assertFails(updateDoc(doc(db, 'users/s1'), { fullName: 'Άλλο' }));
    await assertFails(updateDoc(doc(db, 'users/s1'), { active: false }));
  });

  it('ο admin δεν αλλάζει ρόλο/συνδέσεις από τον client (μόνο μέσω function)', async () => {
    const db = as(env, 'admin').firestore();
    await assertSucceeds(updateDoc(doc(db, 'users/s1'), { active: false }));
    await assertFails(updateDoc(doc(db, 'users/s1'), { role: 'teacher' }));
    await assertFails(updateDoc(doc(db, 'users/p1'), { childIds: ['s1', 's2'] }));
  });

  it('κανείς δεν δημιουργεί/διαγράφει προφίλ από τον client', async () => {
    await assertFails(setDoc(doc(as(env, 'admin').firestore(), 'users/new'), { role: 'student' }));
    await assertFails(deleteDoc(doc(as(env, 'admin').firestore(), 'users/s1')));
  });

  it('push tokens: μόνο ο ιδιοκτήτης', async () => {
    const data = { token: 'ExponentPushToken[abc]', platform: 'ios', updatedAt: serverTimestamp() };
    await assertSucceeds(
      setDoc(doc(as(env, 'student1').firestore(), 'users/s1/pushTokens/t1'), data),
    );
    await assertFails(setDoc(doc(as(env, 'student2').firestore(), 'users/s1/pushTokens/t2'), data));
    await assertFails(getDoc(doc(as(env, 'teacherA').firestore(), 'users/s1/pushTokens/t1')));
    await assertFails(
      setDoc(doc(as(env, 'student1').firestore(), 'users/s1/pushTokens/t3'), {
        ...data,
        platform: 'web',
      }),
    );
  });
});

describe('classes, roster, syllabus', () => {
  it('ο μαθητής διαβάζει μόνο τα δικά του τμήματα (query)', async () => {
    const db = as(env, 'student1').firestore();
    const snap = await assertSucceeds(
      getDocs(query(collection(db, 'classes'), where('studentIds', 'array-contains', 's1'))),
    );
    if (snap.size !== 1) throw new Error(`αναμενόταν 1 τμήμα, βρέθηκαν ${snap.size}`);
    await assertFails(getDoc(doc(db, 'classes', classB)));
  });

  it('ο καθηγητής βλέπει τα τμήματά του και όχι ξένα', async () => {
    const db = as(env, 'teacherA').firestore();
    await assertSucceeds(
      getDocs(query(collection(db, 'classes'), where('teacherIds', 'array-contains', 'tA'))),
    );
    await assertFails(getDoc(doc(db, 'classes', classB)));
  });

  it('ο γονέας βλέπει τμήματα των παιδιών του', async () => {
    const db = as(env, 'parent1').firestore();
    await assertSucceeds(getDoc(doc(db, 'classes', classA)));
    await assertFails(getDoc(doc(db, 'classes', classB)));
    await assertSucceeds(
      getDocs(query(collection(db, 'classes'), where('studentIds', 'array-contains-any', ['s1']))),
    );
  });

  it('μόνο ο admin γράφει τμήματα', async () => {
    await assertFails(
      updateDoc(doc(as(env, 'teacherA').firestore(), 'classes', classA), { room: 'X' }),
    );
    await assertFails(
      updateDoc(doc(as(env, 'teacherA').firestore(), 'classes', classA), {
        studentIds: ['s1', 's2', 's3'],
      }),
    );
    await assertSucceeds(
      updateDoc(doc(as(env, 'admin').firestore(), 'classes', classA), { room: 'X' }),
    );
  });

  it('roster: ορατό μόνο σε καθηγητή του τμήματος και admin', async () => {
    const path = `classes/${classA}/roster`;
    await assertSucceeds(getDocs(collection(as(env, 'teacherA').firestore(), path)));
    await assertSucceeds(getDocs(collection(as(env, 'admin').firestore(), path)));
    await assertFails(getDocs(collection(as(env, 'teacherB').firestore(), path)));
    await assertFails(getDocs(collection(as(env, 'student2').firestore(), path)));
  });

  it('ύλη: ο καθηγητής του τμήματος γράφει, ο μαθητής διαβάζει', async () => {
    const item = { title: 'Κεφάλαιο 1', position: 1, status: 'inProgress' };
    const path = `classes/${classA}/syllabusItems/i1`;
    await assertSucceeds(setDoc(doc(as(env, 'teacherA').firestore(), path), item));
    await assertSucceeds(getDoc(doc(as(env, 'student1').firestore(), path)));
    await assertSucceeds(getDoc(doc(as(env, 'parent1').firestore(), path)));
    await assertFails(setDoc(doc(as(env, 'student1').firestore(), path), item));
    await assertFails(setDoc(doc(as(env, 'teacherB').firestore(), path), item));
    await assertFails(getDoc(doc(as(env, 'student3').firestore(), path)));
    await assertFails(
      setDoc(doc(as(env, 'teacherA').firestore(), path), { ...item, status: 'bogus' }),
    );
  });
});

describe('κατάλογος μαθημάτων & κωδικός εγγραφής', () => {
  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'classes', 'openC'), {
        name: 'Ανοιχτό',
        subjectId: 'math',
        teacherIds: ['tB'],
        studentIds: [],
        schedule: [],
        enrollmentMode: 'open',
      });
      await setDoc(doc(db, 'classes', 'codeC'), {
        name: 'Με κωδικό',
        subjectId: 'math',
        teacherIds: ['tB'],
        studentIds: [],
        schedule: [],
        enrollmentMode: 'code',
      });
      await setDoc(doc(db, 'classSecrets', 'codeC'), { enrollmentCode: 'SECRET1' });
    });
  });

  it('ο μαθητής βλέπει τον κατάλογο (open/code) αλλά όχι τα κλειστά τμήματα που δεν ανήκει', async () => {
    const db = as(env, 'student3').firestore();
    const catalog = await assertSucceeds(
      getDocs(query(collection(db, 'classes'), where('enrollmentMode', 'in', ['open', 'code']))),
    );
    assert.deepEqual(catalog.docs.map((d) => d.id).sort(), ['codeC', 'openC']);
    await assertFails(getDoc(doc(db, 'classes', classA))); // closed (προεπιλογή) και δεν ανήκει
    await assertFails(getDocs(collection(db, 'classes'))); // query χωρίς φίλτρο καταλόγου
  });

  it('γονείς και καθηγητές ΔΕΝ βλέπουν τον κατάλογο άλλων τμημάτων', async () => {
    await assertFails(getDoc(doc(as(env, 'parent2').firestore(), 'classes', 'openC')));
    await assertFails(getDoc(doc(as(env, 'teacherA').firestore(), 'classes', 'openC')));
  });

  it('ο μαθητής δεν γράφει μόνος του εγγραφή (ούτε studentIds ούτε roster)', async () => {
    const db = as(env, 'student3').firestore();
    await assertFails(updateDoc(doc(db, 'classes', 'openC'), { studentIds: ['s3'] }));
    await assertFails(setDoc(doc(db, 'classes/openC/roster/s3'), { fullName: 'S3' }));
  });

  it('ο κωδικός εγγραφής δεν διαβάζεται από μαθητές/γονείς/καθηγητές — μόνο από admin', async () => {
    for (const who of ['student3', 'student1', 'parent1', 'teacherB'] as const) {
      await assertFails(getDoc(doc(as(env, who).firestore(), 'classSecrets', 'codeC')));
    }
    await assertSucceeds(getDoc(doc(as(env, 'admin').firestore(), 'classSecrets', 'codeC')));
    await assertSucceeds(
      setDoc(doc(as(env, 'admin').firestore(), 'classSecrets', 'codeC'), { enrollmentCode: 'NEW' }),
    );
  });
});

describe('admin: αποθήκευση τμήματος (batch όπως του saveClass)', () => {
  const classData = {
    name: 'Νέο τμήμα',
    subjectId: 'math',
    schoolYear: null,
    room: null,
    teacherIds: ['tA'],
    studentIds: ['s1', 's2'],
    schedule: [{ day: 1, start: '17:00', end: '18:30' }],
  };

  it('ο admin γράφει τμήμα + roster μαθητών και διαγράφει roster όσων αφαιρέθηκαν', async () => {
    const db = as(env, 'admin').firestore();
    const create = writeBatch(db);
    create.set(doc(db, 'classes', 'new1'), classData);
    create.set(doc(db, 'classes/new1/roster/s1'), { fullName: 'A', avatarUrl: null, parents: [] });
    create.set(doc(db, 'classes/new1/roster/s2'), { fullName: 'B', avatarUrl: null, parents: [] });
    await assertSucceeds(create.commit());

    const edit = writeBatch(db);
    edit.set(doc(db, 'classes', 'new1'), { ...classData, studentIds: ['s1'] });
    edit.delete(doc(db, 'classes/new1/roster/s2'));
    await assertSucceeds(edit.commit());
  });

  it('ο καθηγητής δεν μπορεί να αλλάξει εγγραφές/roster', async () => {
    const db = as(env, 'teacherA').firestore();
    const batch = writeBatch(db);
    batch.set(doc(db, 'classes', classA), { ...classData, studentIds: ['s1', 's2', 's3'] });
    batch.set(doc(db, `classes/${classA}/roster/s3`), { fullName: 'C' });
    await assertFails(batch.commit());
  });

  it('ο admin ελέγχει αν υπάρχουν δεδομένα πριν τη διαγραφή τμήματος (queries του deleteClass)', async () => {
    const db = as(env, 'admin').firestore();
    for (const name of ['sessions', 'grades', 'homework', 'assignments']) {
      await assertSucceeds(getDocs(query(collection(db, name), where('classId', '==', classA))));
    }
    await assertSucceeds(getDocs(collection(db, `classes/${classA}/syllabusItems`)));
  });
});

describe('attendance', () => {
  const sessionId = 'cA_2026-10-02_1700';
  const entry = (studentId: string, status: string, extra: Record<string, unknown> = {}) => ({
    classId: classA,
    sessionId,
    studentId,
    date: '2026-10-02',
    status,
    markedBy: 'tA',
    markedAt: serverTimestamp(),
    ...extra,
  });

  it('ο καθηγητής αποθηκεύει παρουσίες ολόκληρου του τμήματος με ένα batch', async () => {
    const db = as(env, 'teacherA').firestore();
    const batch = writeBatch(db);
    batch.set(doc(db, 'attendance', `${sessionId}_s1`), entry('s1', 'present'));
    batch.set(doc(db, 'attendance', `${sessionId}_s2`), entry('s2', 'absent'));
    await assertSucceeds(batch.commit());
  });

  it('batch με δημιουργία νέας συνεδρίας + παρουσίες στο ίδιο commit', async () => {
    const db = as(env, 'teacherA').firestore();
    const newSession = 'cA_2026-10-09_1700';
    const batch = writeBatch(db);
    batch.set(doc(db, 'sessions', newSession), {
      classId: classA,
      date: '2026-10-09',
      start: '17:00',
      end: '18:30',
    });
    batch.set(
      doc(db, 'attendance', `${newSession}_s1`),
      entry('s1', 'late', { sessionId: newSession, date: '2026-10-09' }),
    );
    await assertSucceeds(batch.commit());
  });

  it('batch 15 μαθητών δεν ξεπερνά τα όρια των rules (get/getAfter)', async () => {
    const ids = Array.from({ length: 15 }, (_, i) => `k${i}`);
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'classes', 'big'), {
        name: 'Μεγάλο τμήμα',
        subjectId: 'math',
        teacherIds: ['tA'],
        studentIds: ids,
        schedule: [],
      });
    });
    const db = as(env, 'teacherA').firestore();
    const batch = writeBatch(db);
    batch.set(doc(db, 'sessions', 'big_2026-10-02_1700'), {
      classId: 'big',
      date: '2026-10-02',
      start: '17:00',
      end: '18:00',
    });
    for (const id of ids) {
      batch.set(
        doc(db, 'attendance', `big_2026-10-02_1700_${id}`),
        entry(id, 'present', { classId: 'big', sessionId: 'big_2026-10-02_1700' }),
      );
    }
    await assertSucceeds(batch.commit());
  });

  it('αρνείται: ξένος καθηγητής, μαθητής, λάθος status, μαθητής εκτός τμήματος, λάθος id', async () => {
    await assertFails(
      setDoc(
        doc(as(env, 'teacherB').firestore(), 'attendance', `${sessionId}_s1`),
        entry('s1', 'present'),
      ),
    );
    await assertFails(
      setDoc(
        doc(as(env, 'student1').firestore(), 'attendance', `${sessionId}_s1`),
        entry('s1', 'present'),
      ),
    );
    const db = as(env, 'teacherA').firestore();
    await assertFails(setDoc(doc(db, 'attendance', `${sessionId}_s1`), entry('s1', 'sleeping')));
    await assertFails(setDoc(doc(db, 'attendance', `${sessionId}_s3`), entry('s3', 'present')));
    await assertFails(setDoc(doc(db, 'attendance', 'random-id'), entry('s1', 'present')));
    await assertFails(
      setDoc(
        doc(db, 'attendance', `${sessionId}_s1`),
        entry('s1', 'present', { markedBy: 'someoneElse' }),
      ),
    );
  });

  it('ο μαθητής βλέπει μόνο τις δικές του παρουσίες, ο γονέας των παιδιών του', async () => {
    const own = query(
      collection(as(env, 'student1').firestore(), 'attendance'),
      where('studentId', '==', 's1'),
    );
    await assertSucceeds(getDocs(own));
    const other = query(
      collection(as(env, 'student1').firestore(), 'attendance'),
      where('studentId', '==', 's2'),
    );
    await assertFails(getDocs(other));
    const all = collection(as(env, 'student1').firestore(), 'attendance');
    await assertFails(getDocs(all));

    const parentQ = query(
      collection(as(env, 'parent1').firestore(), 'attendance'),
      where('studentId', 'in', ['s1']),
    );
    await assertSucceeds(getDocs(parentQ));
    const wrongParent = query(
      collection(as(env, 'parent2').firestore(), 'attendance'),
      where('studentId', '==', 's1'),
    );
    await assertFails(getDocs(wrongParent));
  });

  it('ο καθηγητής βλέπει παρουσίες των τμημάτων του μόνο', async () => {
    const mine = query(
      collection(as(env, 'teacherA').firestore(), 'attendance'),
      where('classId', '==', classA),
    );
    await assertSucceeds(getDocs(mine));
    const foreign = query(
      collection(as(env, 'teacherB').firestore(), 'attendance'),
      where('classId', '==', classA),
    );
    await assertFails(getDocs(foreign));
  });

  it('μόνο ο admin διαγράφει παρουσίες', async () => {
    await assertFails(
      deleteDoc(doc(as(env, 'teacherA').firestore(), 'attendance', `${sessionId}_s1`)),
    );
    await assertSucceeds(
      deleteDoc(doc(as(env, 'admin').firestore(), 'attendance', `${sessionId}_s1`)),
    );
  });
});

describe('sessions', () => {
  const session = {
    classId: classA,
    date: '2026-10-05',
    start: '17:00',
    end: '18:30',
    topic: 'Όρια',
  };

  it('ο καθηγητής του τμήματος δημιουργεί συνεδρία, ο ξένος όχι', async () => {
    await assertSucceeds(
      setDoc(doc(as(env, 'teacherA').firestore(), 'sessions', 'cA_2026-10-05_1700'), session),
    );
    await assertFails(setDoc(doc(as(env, 'teacherB').firestore(), 'sessions', 'x'), session));
    await assertFails(setDoc(doc(as(env, 'student1').firestore(), 'sessions', 'y'), session));
  });

  it('απορρίπτει λάθος μορφή ημερομηνίας/ώρας', async () => {
    const db = as(env, 'teacherA').firestore();
    await assertFails(setDoc(doc(db, 'sessions', 'z1'), { ...session, date: '05/10/2026' }));
    await assertFails(setDoc(doc(db, 'sessions', 'z2'), { ...session, start: '25:00' }));
  });

  it('τα μέλη του τμήματος διαβάζουν, οι ξένοι όχι', async () => {
    const q = (who: 'student1' | 'parent1' | 'student3') =>
      getDocs(
        query(collection(as(env, who).firestore(), 'sessions'), where('classId', '==', classA)),
      );
    await assertSucceeds(q('student1'));
    await assertSucceeds(q('parent1'));
    await assertFails(q('student3'));
  });
});

describe('grades', () => {
  const grade = (extra: Record<string, unknown> = {}) => ({
    classId: classA,
    subjectId: 'math',
    studentId: 's2',
    testId: 'n1',
    title: 'Διαγώνισμα 2',
    score: 18,
    date: '2026-10-01',
    teacherId: 'tA',
    createdAt: serverTimestamp(),
    ...extra,
  });

  it('ο καθηγητής καταχωρεί βαθμό 0–20 σε μαθητή του τμήματος', async () => {
    const db = as(env, 'teacherA').firestore();
    await assertSucceeds(setDoc(doc(db, 'grades', 'n1_s2'), grade()));
    await assertSucceeds(setDoc(doc(db, 'grades', 'n2_s2'), grade({ testId: 'n2', score: 0 })));
    await assertSucceeds(setDoc(doc(db, 'grades', 'n3_s2'), grade({ testId: 'n3', score: 20 })));
    await assertSucceeds(setDoc(doc(db, 'grades', 'n4_s2'), grade({ testId: 'n4', score: 15.5 })));
  });

  it('απορρίπτει βαθμό εκτός 0–20, μαθητή εκτός τμήματος, ξένο teacherId', async () => {
    const db = as(env, 'teacherA').firestore();
    await assertFails(setDoc(doc(db, 'grades', 'n1_s2'), grade({ score: 21 })));
    await assertFails(setDoc(doc(db, 'grades', 'n1_s2'), grade({ score: -1 })));
    await assertFails(setDoc(doc(db, 'grades', 'n1_s2'), grade({ score: '18' })));
    await assertFails(setDoc(doc(db, 'grades', 'n1_s3'), grade({ studentId: 's3' })));
    await assertFails(setDoc(doc(db, 'grades', 'n1_s2'), grade({ teacherId: 'tB' })));
  });

  it('το id πρέπει να είναι {testId}_{studentId} και το testId υποχρεωτικό και αμετάβλητο', async () => {
    const db = as(env, 'teacherA').firestore();
    await assertFails(setDoc(doc(db, 'grades', 'random'), grade()));
    await assertFails(setDoc(doc(db, 'grades', 'n1_s1'), grade()));
    const { testId: _omit, ...withoutTest } = grade();
    await assertFails(setDoc(doc(db, 'grades', 'n1_s2'), withoutTest));
    await assertFails(updateDoc(doc(db, 'grades', 't1_s1'), { testId: 'other' }));
  });

  it('ο καθηγητής διορθώνει ολόκληρο τεστ με ένα batch (set + delete)', async () => {
    const db = as(env, 'teacherA').firestore();
    const batch = writeBatch(db);
    batch.set(doc(db, 'grades', 'n7_s1'), grade({ studentId: 's1', testId: 'n7', score: 14 }));
    batch.set(doc(db, 'grades', 'n7_s2'), grade({ testId: 'n7', score: 16.5, comment: 'Μπράβο' }));
    await assertSucceeds(batch.commit());
    const fix = writeBatch(db);
    fix.set(doc(db, 'grades', 'n7_s1'), grade({ studentId: 's1', testId: 'n7', score: 15 }));
    fix.delete(doc(db, 'grades', 'n7_s2'));
    await assertSucceeds(fix.commit());
  });

  it('ξένος καθηγητής και μαθητής δεν γράφουν βαθμούς', async () => {
    await assertFails(setDoc(doc(as(env, 'teacherB').firestore(), 'grades', 'n1_s2'), grade()));
    await assertFails(setDoc(doc(as(env, 'student2').firestore(), 'grades', 'n1_s2'), grade()));
    await assertFails(
      updateDoc(doc(as(env, 'student1').firestore(), 'grades', 't1_s1'), { score: 20 }),
    );
  });

  it('ο μαθητής διαβάζει μόνο τους δικούς του βαθμούς', async () => {
    const mine = query(
      collection(as(env, 'student1').firestore(), 'grades'),
      where('studentId', '==', 's1'),
    );
    await assertSucceeds(getDocs(mine));
    await assertFails(getDoc(doc(as(env, 'student1').firestore(), 'grades', 't3_s3')));
    await assertFails(getDocs(collection(as(env, 'student1').firestore(), 'grades')));
  });

  it('ο γονέας διαβάζει βαθμούς του παιδιού του, όχι ξένου', async () => {
    await assertSucceeds(getDoc(doc(as(env, 'parent1').firestore(), 'grades', 't1_s1')));
    await assertFails(getDoc(doc(as(env, 'parent1').firestore(), 'grades', 't3_s3')));
  });

  it('ο καθηγητής δεν αλλάζει classId/studentId υπάρχοντος βαθμού', async () => {
    const ref = doc(as(env, 'teacherA').firestore(), 'grades', 't1_s1');
    await assertSucceeds(updateDoc(ref, { score: 18 }));
    await assertFails(updateDoc(ref, { studentId: 's2' }));
  });
});

describe('homework & homeworkStatus', () => {
  const hw = (extra: Record<string, unknown> = {}) => ({
    classId: classA,
    title: 'Νέο homework',
    dueAt: Timestamp.fromDate(new Date('2026-10-20')),
    createdBy: 'tA',
    createdAt: serverTimestamp(),
    ...extra,
  });

  it('καθηγητής του τμήματος δημιουργεί· ξένος/μαθητής όχι', async () => {
    await assertSucceeds(setDoc(doc(as(env, 'teacherA').firestore(), 'homework', 'h2'), hw()));
    await assertFails(setDoc(doc(as(env, 'teacherB').firestore(), 'homework', 'h3'), hw()));
    await assertFails(setDoc(doc(as(env, 'student1').firestore(), 'homework', 'h4'), hw()));
    await assertFails(
      setDoc(
        doc(as(env, 'teacherA').firestore(), 'homework', 'h5'),
        hw({ attachments: [1, 2, 3, 4] }),
      ),
    );
  });

  it('μέλη διαβάζουν, ξένοι όχι', async () => {
    const q = (who: 'student1' | 'parent1' | 'student3' | 'teacherA') =>
      getDocs(
        query(collection(as(env, who).firestore(), 'homework'), where('classId', '==', classA)),
      );
    await assertSucceeds(q('student1'));
    await assertSucceeds(q('parent1'));
    await assertSucceeds(q('teacherA'));
    await assertFails(q('student3'));
  });

  const status = (extra: Record<string, unknown> = {}) => ({
    homeworkId: 'hA',
    classId: classA,
    studentId: 's1',
    done: true,
    doneAt: serverTimestamp(),
    ...extra,
  });

  it('ο μαθητής σημειώνει "έγινε" μόνο για τον εαυτό του', async () => {
    await assertSucceeds(
      setDoc(doc(as(env, 'student1').firestore(), 'homeworkStatus', 'hA_s1'), status()),
    );
    await assertFails(
      setDoc(doc(as(env, 'student2').firestore(), 'homeworkStatus', 'hA_s1'), status()),
    );
    await assertFails(
      setDoc(
        doc(as(env, 'student3').firestore(), 'homeworkStatus', 'hA_s3'),
        status({ studentId: 's3' }),
      ),
    );
    await assertFails(
      setDoc(doc(as(env, 'parent1').firestore(), 'homeworkStatus', 'hA_s1'), status()),
    );
    await assertFails(
      setDoc(doc(as(env, 'teacherA').firestore(), 'homeworkStatus', 'hA_s1'), status()),
    );
  });

  it('ο καθηγητής βλέπει τις καταστάσεις του τμήματος του', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'homeworkStatus', 'hA_s1'), {
        ...status(),
        doneAt: Timestamp.now(),
      });
    });
    const q = (who: 'teacherA' | 'teacherB') =>
      getDocs(
        query(
          collection(as(env, who).firestore(), 'homeworkStatus'),
          where('classId', '==', classA),
        ),
      );
    await assertSucceeds(q('teacherA'));
    await assertFails(q('teacherB'));
  });
});

describe('assignments & submissions', () => {
  const file = {
    path: 'submissions/cA/aA/s1/work.pdf',
    name: 'work.pdf',
    size: 1000,
    contentType: 'application/pdf',
  };
  const submission = (extra: Record<string, unknown> = {}) => ({
    assignmentId: 'aA',
    classId: classA,
    studentId: 's1',
    files: [file],
    submittedAt: serverTimestamp(),
    ...extra,
  });

  it('ο μαθητής παραδίδει και ξαναπαραδίδει μέχρι να βαθμολογηθεί', async () => {
    const ref = doc(as(env, 'student1').firestore(), 'submissions', 'aA_s1');
    await assertSucceeds(setDoc(ref, submission()));
    await assertSucceeds(updateDoc(ref, { files: [file, file], submittedAt: serverTimestamp() }));
  });

  it('απορρίπτει: ξένος μαθητής, παράδοση για άλλον, 0 ή 4 αρχεία, score από μαθητή', async () => {
    await assertFails(
      setDoc(
        doc(as(env, 'student3').firestore(), 'submissions', 'aA_s3'),
        submission({ studentId: 's3' }),
      ),
    );
    await assertFails(
      setDoc(doc(as(env, 'student2').firestore(), 'submissions', 'aA_s1'), submission()),
    );
    const ref = doc(as(env, 'student1').firestore(), 'submissions', 'aA_s1');
    await assertFails(setDoc(ref, submission({ files: [] })));
    await assertFails(setDoc(ref, submission({ files: [file, file, file, file] })));
    await assertFails(setDoc(ref, submission({ score: 20 })));
  });

  it('ο καθηγητής βαθμολογεί· ο μαθητής δεν αλλάζει βαθμό ούτε ξαναϋποβάλλει μετά', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'submissions', 'aA_s1'), {
        ...submission(),
        submittedAt: Timestamp.now(),
      });
    });
    const teacher = doc(as(env, 'teacherA').firestore(), 'submissions', 'aA_s1');
    await assertSucceeds(
      updateDoc(teacher, {
        score: 16,
        feedback: 'Καλή δουλειά',
        gradedAt: serverTimestamp(),
        gradedBy: 'tA',
      }),
    );
    const student = doc(as(env, 'student1').firestore(), 'submissions', 'aA_s1');
    await assertFails(updateDoc(student, { score: 20 }));
    await assertFails(updateDoc(student, { files: [file], submittedAt: serverTimestamp() }));
  });

  it('βαθμός παράδοσης εκτός 0–20 ή από ξένο καθηγητή απορρίπτεται', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'submissions', 'aA_s1'), {
        ...submission(),
        submittedAt: Timestamp.now(),
      });
    });
    const grading = { feedback: 'ok', gradedAt: serverTimestamp(), gradedBy: 'tA' };
    await assertFails(
      updateDoc(doc(as(env, 'teacherA').firestore(), 'submissions', 'aA_s1'), {
        ...grading,
        score: 25,
      }),
    );
    await assertFails(
      updateDoc(doc(as(env, 'teacherB').firestore(), 'submissions', 'aA_s1'), {
        ...grading,
        score: 10,
        gradedBy: 'tB',
      }),
    );
  });

  it('ορατότητα παραδόσεων: μαθητής/γονέας/καθηγητής ναι, συμμαθητής/ξένος όχι', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'submissions', 'aA_s1'), {
        ...submission(),
        submittedAt: Timestamp.now(),
      });
    });
    const ref = (who: 'student1' | 'parent1' | 'teacherA' | 'student2' | 'teacherB' | 'parent2') =>
      getDoc(doc(as(env, who).firestore(), 'submissions', 'aA_s1'));
    await assertSucceeds(ref('student1'));
    await assertSucceeds(ref('parent1'));
    await assertSucceeds(ref('teacherA'));
    await assertFails(ref('student2'));
    await assertFails(ref('teacherB'));
    await assertFails(ref('parent2'));
  });

  it('εργασίες: ο καθηγητής του τμήματος δημιουργεί, ο μαθητής διαβάζει', async () => {
    const task = {
      classId: classA,
      title: 'Εργασία 3',
      dueAt: Timestamp.fromDate(new Date('2026-11-01')),
      createdBy: 'tA',
      createdAt: serverTimestamp(),
    };
    await assertSucceeds(setDoc(doc(as(env, 'teacherA').firestore(), 'assignments', 'a2'), task));
    await assertFails(setDoc(doc(as(env, 'student1').firestore(), 'assignments', 'a3'), task));
    await assertSucceeds(getDoc(doc(as(env, 'student1').firestore(), 'assignments', 'aA')));
    await assertFails(getDoc(doc(as(env, 'student3').firestore(), 'assignments', 'aA')));
  });
});

describe('conversations & messages', () => {
  const msg = (extra: Record<string, unknown> = {}) => ({
    senderId: 's1',
    body: 'Καλησπέρα κύριε',
    createdAt: serverTimestamp(),
    ...extra,
  });

  it('μόνο τα μέλη διαβάζουν τη συνομιλία και τα μηνύματα', async () => {
    await assertSucceeds(getDoc(doc(as(env, 'student1').firestore(), 'conversations', 'conv1')));
    await assertFails(getDoc(doc(as(env, 'student2').firestore(), 'conversations', 'conv1')));
    await assertSucceeds(
      getDocs(
        query(
          collection(as(env, 'student1').firestore(), 'conversations'),
          where('memberIds', 'array-contains', 's1'),
        ),
      ),
    );
    await assertFails(
      getDocs(collection(as(env, 'student2').firestore(), 'conversations/conv1/messages')),
    );
  });

  it('κανείς δεν δημιουργεί συνομιλία από τον client (μόνο function)', async () => {
    await assertFails(
      setDoc(doc(as(env, 'student1').firestore(), 'conversations', 'new'), {
        type: 'direct',
        memberIds: ['s1', 'tB'],
        lastReadAt: {},
      }),
    );
  });

  it('μέλος στέλνει μήνυμα ως ο εαυτός του· όχι ως άλλος ή μη μέλος', async () => {
    const path = 'conversations/conv1/messages';
    await assertSucceeds(setDoc(doc(as(env, 'student1').firestore(), `${path}/m1`), msg()));
    await assertFails(
      setDoc(doc(as(env, 'student1').firestore(), `${path}/m2`), msg({ senderId: 'tA' })),
    );
    await assertFails(
      setDoc(doc(as(env, 'student2').firestore(), `${path}/m3`), msg({ senderId: 's2' })),
    );
    await assertFails(
      setDoc(doc(as(env, 'student1').firestore(), `${path}/m4`), msg({ body: '' })),
    );
    await assertFails(
      setDoc(
        doc(as(env, 'student1').firestore(), `${path}/m5`),
        msg({ createdAt: Timestamp.now() }),
      ),
    );
  });

  it('μηνύματα αμετάβλητα: ούτε επεξεργασία ούτε διαγραφή', async () => {
    const path = 'conversations/conv1/messages/m1';
    await assertSucceeds(setDoc(doc(as(env, 'student1').firestore(), path), msg()));
    await assertFails(updateDoc(doc(as(env, 'student1').firestore(), path), { body: 'αλλαγή' }));
    await assertFails(deleteDoc(doc(as(env, 'student1').firestore(), path)));
  });

  it('σε broadcast στέλνει μόνο ο καθηγητής, όχι οι μαθητές', async () => {
    const path = 'conversations/convB/messages';
    await assertSucceeds(
      setDoc(doc(as(env, 'teacherA').firestore(), `${path}/b1`), msg({ senderId: 'tA' })),
    );
    await assertFails(setDoc(doc(as(env, 'student1').firestore(), `${path}/b2`), msg()));
  });

  it('read receipts: το μέλος αλλάζει μόνο το δικό του lastReadAt και μηδενίζει μόνο τα δικά του αδιάβαστα', async () => {
    const ref = doc(as(env, 'student1').firestore(), 'conversations', 'conv1');
    await assertSucceeds(
      updateDoc(
        ref,
        new FieldPath('lastReadAt', 's1'),
        serverTimestamp(),
        new FieldPath('unread', 's1'),
        0,
      ),
    );
    await assertSucceeds(updateDoc(ref, new FieldPath('unread', 's1'), 0));
    await assertFails(updateDoc(ref, new FieldPath('lastReadAt', 'tA'), serverTimestamp()));
    await assertFails(updateDoc(ref, new FieldPath('unread', 'tA'), 0));
    await assertFails(updateDoc(ref, new FieldPath('unread', 's1'), 5)); // μόνο μηδενισμός
    await assertFails(updateDoc(ref, new FieldPath('lastReadAt', 's1'), Timestamp.now())); // όχι ψεύτικη ώρα
    await assertFails(updateDoc(ref, { memberIds: ['s1', 's2', 'tA'] }));
    await assertFails(
      updateDoc(ref, { lastMessage: { text: 'πλαστό', senderId: 'tA', at: serverTimestamp() } }),
    );
    await assertFails(
      updateDoc(
        doc(as(env, 'student2').firestore(), 'conversations', 'conv1'),
        new FieldPath('unread', 's2'),
        0,
      ),
    );
  });
});

describe('announcements', () => {
  const ann = (extra: Record<string, unknown> = {}) => ({
    authorId: 'admin1',
    authorName: 'Διαχειριστής',
    title: 'Ανακοίνωση',
    body: 'Κείμενο',
    audience: 'all',
    classId: null,
    role: null,
    pinned: false,
    createdAt: serverTimestamp(),
    ...extra,
  });

  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      const base = {
        authorId: 'admin1',
        authorName: 'Διαχειριστής',
        title: 't',
        body: 'b',
        pinned: false,
        createdAt: Timestamp.now(),
      };
      await setDoc(doc(db, 'announcements', 'all1'), {
        ...base,
        audience: 'all',
        classId: null,
        role: null,
      });
      await setDoc(doc(db, 'announcements', 'cls1'), {
        ...base,
        audience: 'class',
        classId: classA,
        role: null,
      });
      await setDoc(doc(db, 'announcements', 'role1'), {
        ...base,
        audience: 'role',
        classId: null,
        role: 'teacher',
      });
    });
  });

  it('ο admin δημιουργεί για όλους, τμήμα ή ρόλο', async () => {
    const db = as(env, 'admin').firestore();
    await assertSucceeds(setDoc(doc(db, 'announcements', 'n1'), ann()));
    await assertSucceeds(
      setDoc(doc(db, 'announcements', 'n2'), ann({ audience: 'class', classId: classB })),
    );
    await assertSucceeds(
      setDoc(
        doc(db, 'announcements', 'n3'),
        ann({ audience: 'role', role: 'parent', pinned: true }),
      ),
    );
  });

  it('ο καθηγητής δημιουργεί μόνο για δικό του τμήμα', async () => {
    const db = as(env, 'teacherA').firestore();
    const own = ann({ authorId: 'tA', audience: 'class', classId: classA });
    await assertSucceeds(setDoc(doc(db, 'announcements', 't1'), own));
    await assertFails(setDoc(doc(db, 'announcements', 't2'), ann({ ...own, classId: classB })));
    await assertFails(setDoc(doc(db, 'announcements', 't3'), ann({ authorId: 'tA' })));
    await assertFails(
      setDoc(
        doc(db, 'announcements', 't4'),
        ann({ authorId: 'tA', audience: 'role', role: 'student' }),
      ),
    );
  });

  it('μαθητής/γονέας δεν δημιουργούν ούτε πλαστογραφούν συγγραφέα', async () => {
    await assertFails(
      setDoc(doc(as(env, 'student1').firestore(), 'announcements', 'x'), ann({ authorId: 's1' })),
    );
    await assertFails(
      setDoc(
        doc(as(env, 'teacherA').firestore(), 'announcements', 'y'),
        ann({ audience: 'class', classId: classA }),
      ),
    );
  });

  it('ανάγνωση ανά κοινό (queries όπως της εφαρμογής)', async () => {
    const q = (who: 'student1' | 'student3' | 'teacherA', ...filters: ReturnType<typeof where>[]) =>
      getDocs(query(collection(as(env, who).firestore(), 'announcements'), ...filters));

    await assertSucceeds(q('student1', where('audience', '==', 'all')));
    await assertSucceeds(
      q('student1', where('audience', '==', 'class'), where('classId', '==', classA)),
    );
    await assertFails(
      q('student3', where('audience', '==', 'class'), where('classId', '==', classA)),
    );
    await assertSucceeds(
      q('teacherA', where('audience', '==', 'role'), where('role', '==', 'teacher')),
    );
    await assertFails(
      q('student1', where('audience', '==', 'role'), where('role', '==', 'teacher')),
    );
    await assertFails(q('student1'));
  });

  it('επεξεργασία/διαγραφή μόνο από τον συγγραφέα ή τον admin', async () => {
    await assertSucceeds(
      updateDoc(doc(as(env, 'admin').firestore(), 'announcements', 'all1'), { pinned: true }),
    );
    await assertFails(
      updateDoc(doc(as(env, 'teacherA').firestore(), 'announcements', 'all1'), { pinned: true }),
    );
    await assertFails(
      updateDoc(doc(as(env, 'admin').firestore(), 'announcements', 'all1'), { audience: 'role' }),
    );
    await assertFails(deleteDoc(doc(as(env, 'student1').firestore(), 'announcements', 'all1')));
    await assertSucceeds(deleteDoc(doc(as(env, 'admin').firestore(), 'announcements', 'all1')));
  });
});

describe('settings & subjects', () => {
  it('όλοι διαβάζουν, μόνο ο admin γράφει', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'settings', 'school'), { phone: '210' });
    });
    await assertSucceeds(getDoc(doc(as(env, 'parent1').firestore(), 'settings/school')));
    await assertFails(
      setDoc(doc(as(env, 'teacherA').firestore(), 'settings/school'), { phone: '1' }),
    );
    await assertSucceeds(
      setDoc(doc(as(env, 'admin').firestore(), 'subjects/math'), { name: 'Μαθηματικά' }),
    );
    await assertFails(setDoc(doc(as(env, 'teacherA').firestore(), 'subjects/x'), { name: 'X' }));
  });
});

describe('χωρίς σύνδεση / χωρίς ρόλο', () => {
  it('ο ανώνυμος δεν διαβάζει τίποτα', async () => {
    const db = env.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(db, 'users/tA')));
    await assertFails(getDoc(doc(db, 'settings/school')));
    await assertFails(getDoc(doc(db, 'classes', classA)));
  });

  it('συνδεδεμένος με schoolId αλλά χωρίς role claim δεν βλέπει δεδομένα τμημάτων', async () => {
    const db = env.authenticatedContext('s1', { schoolId: SCHOOL_A }).firestore();
    await assertFails(getDoc(doc(db, 'classes', classA)));
    await assertFails(getDoc(doc(db, 'grades', 't1_s1')));
    // αλλά διαβάζει το δικό του προφίλ (ώστε να λειτουργεί το login πριν συγχρονιστούν τα claims)
    await assertSucceeds(getDoc(doc(db, 'users/s1')));
  });

  it('συνδεδεμένος ΧΩΡΙΣ schoolId δεν διαβάζει τίποτα, ούτε το δικό του προφίλ', async () => {
    const noClaims = env.authenticatedContext('s1').firestore();
    await assertFails(getDoc(doc(noClaims, 'users/s1')));
    await assertFails(getDoc(doc(noClaims, 'classes', classA)));
    const roleOnly = env.authenticatedContext('s1', { role: 'student' }).firestore();
    await assertFails(getDoc(doc(roleOnly, 'users/s1')));
  });
});
