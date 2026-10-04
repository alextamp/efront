import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, beforeEach, describe, it } from 'node:test';
import {
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  deleteDoc,
  getDoc,
  getDocs,
  setDoc,
  Timestamp,
  updateDoc,
  doc as fbDoc,
} from 'firebase/firestore';
import { getBytes, uploadBytes, deleteObject } from 'firebase/storage';

import { as, createEnv, type ActorBName, type ActorName } from './helpers';
import {
  inSchool,
  SCHOOL_A,
  SCHOOL_B,
  SERVER_ONLY_COLLECTIONS,
  TENANT_COLLECTIONS,
  TENANT_STORAGE_ROOTS,
} from './tenant';

/**
 * ΑΠΟΜΟΝΩΣΗ ΣΧΟΛΕΙΩΝ. Για ΚΑΘΕ collection (και υπο-collection) ενός σχολείου αποδεικνύουμε ότι
 * χρήστης του άλλου σχολείου — με οποιονδήποτε ρόλο, ακόμη και admin — δεν μπορεί να διαβάσει,
 * να λιστάρει, να δημιουργήσει, να αλλάξει ή να διαγράψει. Ο πίνακας των paths ελέγχεται ότι
 * καλύπτει όλα τα collections του σχήματος και όλα όσα ορίζουν τα ίδια τα Rules.
 */

/** Ένα έγγραφο ανά collection/υπο-collection, με ρεαλιστικό περιεχόμενο. */
const FIXTURES: Record<string, Record<string, unknown>> = {
  'users/u1': {
    role: 'student',
    fullName: 'Μαθητής',
    email: 'u1@t.test',
    active: true,
    childIds: [],
    parentIds: [],
  },
  'users/u1/pushTokens/t1': { token: 'ExponentPushToken[x]', platform: 'ios' },
  'settings/school': { name: 'Σχολείο', phone: '210' },
  'subjects/math': { name: 'Μαθηματικά' },
  'classes/c1': {
    name: 'Τμήμα',
    subjectId: 'math',
    teacherIds: ['tA'],
    studentIds: ['u1'],
    schedule: [],
    enrollmentMode: 'open',
  },
  'classes/c1/roster/u1': { fullName: 'Μαθητής', parents: [] },
  'classes/c1/syllabusItems/i1': { title: 'Κεφάλαιο', position: 1, status: 'notStarted' },
  'classSecrets/c1': { enrollmentCode: 'SECRET' },
  'enrollmentAttempts/e1': { failures: 1 },
  'sessions/ss1': { classId: 'c1', date: '2026-10-02', start: '17:00', end: '18:00' },
  'attendance/a1': {
    classId: 'c1',
    sessionId: 'ss1',
    studentId: 'u1',
    date: '2026-10-02',
    status: 'present',
  },
  'grades/g1': {
    classId: 'c1',
    studentId: 'u1',
    testId: 't',
    title: 'Τεστ',
    score: 15,
    date: '2026-10-02',
  },
  'homework/h1': { classId: 'c1', title: 'HW', dueAt: Timestamp.now() },
  'homeworkStatus/hs1': { homeworkId: 'h1', classId: 'c1', studentId: 'u1', done: true },
  'assignments/as1': { classId: 'c1', title: 'Εργασία', dueAt: Timestamp.now() },
  'submissions/sub1': { assignmentId: 'as1', classId: 'c1', studentId: 'u1', files: [] },
  'conversations/cv1': { type: 'direct', memberIds: ['u1', 'tA'], lastReadAt: {}, unread: {} },
  'conversations/cv1/messages/m1': { senderId: 'u1', body: 'γεια', createdAt: Timestamp.now() },
  'announcements/an1': {
    authorId: 'adminA',
    authorName: 'Α',
    title: 'Τ',
    body: 'Κ',
    audience: 'all',
    classId: null,
    role: null,
    pinned: false,
  },
};

const DOC_PATHS = Object.keys(FIXTURES);
const parentOf = (path: string) => path.split('/').slice(0, -1).join('/');
const COLLECTION_PATHS = [...new Set(DOC_PATHS.map(parentOf))];

/** Οι χρήστες του σχολείου Β (και ειδικές περιπτώσεις) που επιτίθενται στο Α. */
const INTRUDERS: (ActorBName | ActorName)[] = [
  'adminB',
  'teacherB1',
  'studentB1',
  'parentB1',
  'noSchool',
];

let env: RulesTestEnvironment;

before(async () => {
  env = await createEnv();
});
after(async () => {
  await env.cleanup();
});
beforeEach(async () => {
  await env.clearFirestore();
  await env.clearStorage();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    for (const school of [SCHOOL_A, SCHOOL_B]) {
      await setDoc(fbDoc(db, 'schools', school), {
        name: school,
        status: 'active',
        plan: 'basic',
        accentColor: '#1D3E8A',
        logoUrl: null,
      });
      const { doc } = inSchool(school);
      for (const [path, data] of Object.entries(FIXTURES)) await setDoc(doc(db, path), data);
    }
    await setDoc(fbDoc(db, 'platform', 'stats'), { schools: 2 });
  });
});

describe('κάλυψη: ο πίνακας δοκιμών περιλαμβάνει ΟΛΑ τα collections', () => {
  it('κάθε collection του σχήματος έχει έγγραφο στον πίνακα δοκιμών', () => {
    const covered = new Set(DOC_PATHS.map((p) => p.split('/')[0]));
    assert.deepEqual([...covered].sort(), [...TENANT_COLLECTIONS].sort());
  });

  it('τα Rules ορίζουν ακριβώς τα collections του σχήματος, εκτός από όσα είναι μόνο για τον server', () => {
    const rules = readFileSync(join(__dirname, '..', 'firestore.rules'), 'utf8');
    // collections μέσα στο match /schools/{schoolId}: ένθεση 3 επιπέδων (6 κενά)
    const declared = [
      ...new Set([...rules.matchAll(/^ {6}match \/(\w+)\/\{/gm)].map((m) => m[1])),
    ].sort();
    const expected = TENANT_COLLECTIONS.filter(
      (c) => !(SERVER_ONLY_COLLECTIONS as readonly string[]).includes(c),
    ).sort();
    assert.deepEqual(declared, expected);
  });

  it('τα collections μόνο-για-server δεν είναι προσβάσιμα σε κανέναν client, ούτε στον admin του ίδιου σχολείου', async () => {
    const { doc, collection } = inSchool(SCHOOL_A);
    for (const actor of ['admin', 'teacherA', 'student1', 'parent1'] as const) {
      const db = as(env, actor).firestore();
      await assertFails(getDoc(doc(db, 'enrollmentAttempts/e1')));
      await assertFails(getDocs(collection(db, 'enrollmentAttempts')));
      await assertFails(setDoc(doc(db, 'enrollmentAttempts/x'), { failures: 0 }));
    }
  });

  it('τα Rules έχουν στην κορυφή ΜΟΝΟ τα platform και schools — χωρίς wildcard πρόσβασης', () => {
    const rules = readFileSync(join(__dirname, '..', 'firestore.rules'), 'utf8');
    const topLevel = [...rules.matchAll(/^ {4}match \/(\w+)\//gm)].map((m) => m[1]);
    assert.deepEqual(topLevel.sort(), ['platform', 'schools']);
    assert.ok(!/\{document=\*\*\}/.test(rules), 'απαγορεύεται wildcard {document=**}');
  });

  it('τα Storage Rules έχουν μόνο τη ρίζα schools/{schoolId}', () => {
    const rules = readFileSync(join(__dirname, '..', 'storage.rules'), 'utf8');
    const roots = [...rules.matchAll(/^ {4}match \/(\w+)\//gm)].map((m) => m[1]);
    assert.deepEqual(roots, ['schools']);
    const declared = [...rules.matchAll(/^ {6}match \/(\w+)\//gm)].map((m) => m[1]);
    assert.deepEqual([...declared].sort(), [...TENANT_STORAGE_ROOTS].sort());
  });
});

describe('σχολείο Β → δεδομένα σχολείου Α: ΚΑΜΙΑ πρόσβαση, σε κανένα collection', () => {
  for (const intruder of INTRUDERS) {
    describe(`ως ${intruder}`, () => {
      for (const path of DOC_PATHS) {
        it(`${path}: όχι ανάγνωση/αλλαγή/διαγραφή`, async () => {
          const db = as(env, intruder).firestore();
          const { doc } = inSchool(SCHOOL_A);
          await assertFails(getDoc(doc(db, path)));
          await assertFails(setDoc(doc(db, path), FIXTURES[path] ?? {}));
          await assertFails(updateDoc(doc(db, path), { hacked: true }));
          await assertFails(deleteDoc(doc(db, path)));
          // δημιουργία νέου εγγράφου στο ίδιο collection
          await assertFails(setDoc(doc(db, `${parentOf(path)}/new-doc`), FIXTURES[path] ?? {}));
        });
      }
      for (const collectionPath of COLLECTION_PATHS) {
        it(`λίστα ${collectionPath}: όχι`, async () => {
          const db = as(env, intruder).firestore();
          const { collection } = inSchool(SCHOOL_A);
          await assertFails(getDocs(collection(db, collectionPath)));
        });
      }
    });
  }

  it('το αντίστροφο: χρήστες του Α δεν αγγίζουν τα δεδομένα του Β', async () => {
    const { doc } = inSchool(SCHOOL_B);
    for (const actor of ['admin', 'teacherA', 'student1', 'parent1'] as const) {
      const db = as(env, actor).firestore();
      for (const path of DOC_PATHS) {
        await assertFails(getDoc(doc(db, path)));
        await assertFails(setDoc(doc(db, path), FIXTURES[path] ?? {}));
        await assertFails(deleteDoc(doc(db, path)));
      }
    }
  });

  it('έλεγχος ότι το τεστ δεν είναι κενό: ο admin του Α διαβάζει και γράφει στο ΔΙΚΟ του σχολείο', async () => {
    const db = as(env, 'admin').firestore();
    const { doc, collection } = inSchool(SCHOOL_A);
    for (const path of ['classes/c1', 'users/u1', 'announcements/an1', 'settings/school']) {
      await assertSucceeds(getDoc(doc(db, path)));
    }
    await assertSucceeds(getDocs(collection(db, 'classes')));
    await assertSucceeds(setDoc(doc(db, 'subjects/physics'), { name: 'Φυσική' }));
  });
});

describe('επίθεση με αναφορές σε άλλο σχολείο', () => {
  it('καθηγητής του Β δεν γράφει παρουσίες/βαθμούς/ανακοινώσεις σε τμήμα του Α', async () => {
    const db = as(env, 'teacherB1').firestore();
    const { doc } = inSchool(SCHOOL_A);
    await assertFails(setDoc(doc(db, 'attendance/ss1_u1'), { ...FIXTURES['attendance/a1'] }));
    await assertFails(
      setDoc(doc(db, 'grades/t_u1'), { ...FIXTURES['grades/g1'], teacherId: 'tB1' }),
    );
    await assertFails(
      setDoc(doc(db, 'announcements/x'), {
        ...FIXTURES['announcements/an1'],
        authorId: 'tB1',
        audience: 'class',
        classId: 'c1',
      }),
    );
  });

  it('στο δικό του σχολείο (Β) τίποτα δεν παραπέμπει στο τμήμα c1 του Α: τα get() των Rules μένουν μέσα στο Β', async () => {
    // Το σχολείο Β έχει τμήμα c1 με ΑΛΛΑ μέλη· ο καθηγητής tA του Α δεν διδάσκει εκεί.
    await env.withSecurityRulesDisabled(async (ctx) => {
      const { doc } = inSchool(SCHOOL_B);
      await setDoc(doc(ctx.firestore(), 'classes/c1'), {
        name: 'Β τμήμα',
        teacherIds: ['tB1'],
        studentIds: ['sB1'],
        schedule: [],
      });
    });
    const teacherA = env
      .authenticatedContext('tA', { role: 'teacher', schoolId: SCHOOL_A })
      .firestore();
    const { doc } = inSchool(SCHOOL_B);
    await assertFails(getDoc(doc(teacherA, 'classes/c1')));
    const teacherB = as(env, 'teacherB1').firestore();
    const { doc: docB } = inSchool(SCHOOL_B);
    await assertSucceeds(getDoc(docB(teacherB, 'classes/c1')));
  });
});

describe('έγγραφο του σχολείου (schools/{id}) και πλατφόρμα', () => {
  it('μέλη διαβάζουν μόνο το δικό τους σχολείο', async () => {
    await assertSucceeds(getDoc(fbDoc(as(env, 'student1').firestore(), 'schools', SCHOOL_A)));
    await assertFails(getDoc(fbDoc(as(env, 'student1').firestore(), 'schools', SCHOOL_B)));
    await assertFails(getDoc(fbDoc(as(env, 'adminB').firestore(), 'schools', SCHOOL_A)));
  });

  it('ο admin αλλάζει μόνο branding του δικού του σχολείου — όχι plan, status, join code ή άλλο σχολείο', async () => {
    const admin = as(env, 'admin').firestore();
    const own = fbDoc(admin, 'schools', SCHOOL_A);
    await assertSucceeds(updateDoc(own, { accentColor: '#228833' }));
    await assertSucceeds(updateDoc(own, { logoUrl: 'https://example.com/logo.png' }));
    await assertFails(updateDoc(own, { accentColor: 'red' }));
    await assertFails(updateDoc(own, { plan: 'enterprise' }));
    await assertFails(updateDoc(own, { status: 'suspended' }));
    await assertFails(updateDoc(own, { joinCode: 'HACK' }));
    await assertFails(updateDoc(fbDoc(admin, 'schools', SCHOOL_B), { accentColor: '#000000' }));
    await assertFails(deleteDoc(own));
    await assertFails(setDoc(fbDoc(admin, 'schools', 'newSchool'), { name: 'Νέο' }));
    for (const actor of ['teacherA', 'student1', 'parent1'] as const) {
      await assertFails(
        updateDoc(fbDoc(as(env, actor).firestore(), 'schools', SCHOOL_A), {
          accentColor: '#228833',
        }),
      );
    }
  });

  it('ο super_admin διαχειρίζεται τα σχολεία και το platform, αλλά ΔΕΝ διαβάζει δεδομένα σχολείων', async () => {
    const sa = as(env, 'superAdmin').firestore();
    await assertSucceeds(getDoc(fbDoc(sa, 'schools', SCHOOL_A)));
    await assertSucceeds(getDoc(fbDoc(sa, 'schools', SCHOOL_B)));
    await assertSucceeds(
      updateDoc(fbDoc(sa, 'schools', SCHOOL_A), { plan: 'pro', status: 'suspended' }),
    );
    await assertSucceeds(getDoc(fbDoc(sa, 'platform', 'stats')));
    await assertSucceeds(setDoc(fbDoc(sa, 'platform', 'billing'), { note: 'ok' }));

    const { doc, collection } = inSchool(SCHOOL_A);
    for (const path of DOC_PATHS) {
      await assertFails(getDoc(doc(sa, path)));
      await assertFails(setDoc(doc(sa, path), FIXTURES[path] ?? {}));
    }
    for (const c of COLLECTION_PATHS) await assertFails(getDocs(collection(sa, c)));
  });

  it('το platform είναι κλειστό για όλους τους άλλους', async () => {
    for (const actor of [
      'admin',
      'teacherA',
      'student1',
      'parent1',
      'adminB',
      'noSchool',
    ] as const) {
      const db = as(env, actor).firestore();
      await assertFails(getDoc(fbDoc(db, 'platform', 'stats')));
      await assertFails(setDoc(fbDoc(db, 'platform', 'stats'), { schools: 999 }));
    }
  });

  it('παλιά top-level paths (π.χ. /users, /classes) είναι κλειστά για όλους', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(fbDoc(ctx.firestore(), 'users', 'legacy'), { role: 'admin' });
    });
    for (const actor of ['admin', 'adminB', 'superAdmin'] as const) {
      const db = as(env, actor).firestore();
      await assertFails(getDoc(fbDoc(db, 'users', 'legacy')));
      await assertFails(setDoc(fbDoc(db, 'users', 'legacy2'), { role: 'admin' }));
    }
  });
});

describe('Storage: αρχεία ενός σχολείου δεν είναι προσβάσιμα από άλλο', () => {
  const files = [
    'attachments/c1/sheet.pdf',
    'submissions/c1/as1/u1/work.pdf',
    'avatars/u1/me.jpg',
    'branding/logo.png',
  ];
  const type = (path: string) =>
    path.endsWith('.pdf') ? 'application/pdf' : path.endsWith('.png') ? 'image/png' : 'image/jpeg';

  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const { ref } = inSchool(SCHOOL_A);
      for (const f of files) {
        await uploadBytes(ref(ctx.storage(), f), new Uint8Array([1, 2, 3]), {
          contentType: type(f),
        });
      }
    });
  });

  for (const intruder of ['adminB', 'teacherB1', 'studentB1', 'parentB1', 'superAdmin'] as const) {
    it(`ως ${intruder}: καμία ανάγνωση/εγγραφή/διαγραφή σε αρχεία του Α`, async () => {
      const storage = as(env, intruder).storage();
      const { ref } = inSchool(SCHOOL_A);
      // Ο super_admin διαχειρίζεται μόνο το λογότυπο (branding)· τα αρχεία μαθητών τα αγγίζει κανείς άλλος.
      const subject =
        intruder === 'superAdmin' ? files.filter((f) => !f.startsWith('branding/')) : files;
      for (const f of subject) {
        await assertFails(getBytes(ref(storage, f)));
        await assertFails(
          uploadBytes(ref(storage, f), new Uint8Array([9]), { contentType: type(f) }),
        );
        await assertFails(deleteObject(ref(storage, f)));
      }
    });
  }

  it('ο super_admin ανεβάζει λογότυπο σε οποιοδήποτε σχολείο αλλά δεν το διαβάζει ως μέλος', async () => {
    const storage = as(env, 'superAdmin').storage();
    const { ref } = inSchool(SCHOOL_A);
    await assertSucceeds(
      uploadBytes(ref(storage, 'branding/logo.png'), new Uint8Array([1]), {
        contentType: 'image/png',
      }),
    );
    await assertFails(getBytes(ref(storage, 'branding/logo.png')));
  });

  it('έλεγχος ότι δεν είναι κενό: ο admin του Α διαβάζει το λογότυπο και ανεβάζει νέο', async () => {
    const storage = as(env, 'admin').storage();
    const { ref } = inSchool(SCHOOL_A);
    await assertSucceeds(getBytes(ref(storage, 'branding/logo.png')));
    await assertSucceeds(
      uploadBytes(ref(storage, 'branding/logo.png'), new Uint8Array([7]), {
        contentType: 'image/png',
      }),
    );
    // ο μαθητής δεν αλλάζει το λογότυπο
    await assertFails(
      uploadBytes(ref(as(env, 'student1').storage(), 'branding/logo.png'), new Uint8Array([7]), {
        contentType: 'image/png',
      }),
    );
  });
});
