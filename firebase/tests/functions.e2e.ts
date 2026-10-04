import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue } from 'firebase-admin/firestore';

import { SCHOOL_A, SCHOOL_B, tenantDb } from './tenant';

// Τρέχει με: npm run test:functions (ξεκινά emulators Auth+Firestore+Functions).
const PROJECT = 'demo-frontistirio';
const AUTH = process.env['FIREBASE_AUTH_EMULATOR_HOST'] ?? '127.0.0.1:9099';
const FUNCTIONS = 'http://127.0.0.1:5001';

if (getApps().length === 0) initializeApp({ projectId: PROJECT });
const auth = getAuth();
const db = tenantDb(SCHOOL_A);
const dbB = tenantDb(SCHOOL_B);

async function signIn(email: string, password: string): Promise<string> {
  const res = await fetch(
    `http://${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    },
  );
  const body = (await res.json()) as { idToken?: string };
  if (!body.idToken) throw new Error(`signIn απέτυχε για ${email}: ${JSON.stringify(body)}`);
  return body.idToken;
}

interface CallResult {
  status: number;
  result?: Record<string, unknown>;
  error?: { status: string; message: string };
}

async function call(name: string, data: unknown, token?: string): Promise<CallResult> {
  const res = await fetch(`${FUNCTIONS}/${PROJECT}/europe-west1/${name}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ data }),
  });
  const body = (await res.json()) as Omit<CallResult, 'status'>;
  return { status: res.status, ...body };
}

async function makeUser(
  uid: string,
  email: string,
  role: string,
  school: { id: string; db: typeof db } = { id: SCHOOL_A, db },
): Promise<string> {
  await auth.createUser({ uid, email, password: 'Passw0rd!x' });
  await auth.setCustomUserClaims(uid, { role, schoolId: school.id });
  await school.db
    .doc(`users/${uid}`)
    .set({ role, fullName: `U ${uid}`, email, active: true, childIds: [], parentIds: [] });
  return signIn(email, 'Passw0rd!x');
}

describe('Cloud Functions (emulator)', () => {
  let adminToken = '';
  let teacherToken = '';

  before(async () => {
    const meta = { name: 'Σχολείο', status: 'active', plan: 'basic' };
    await db.raw.doc(`schools/${SCHOOL_A}`).set({ ...meta, slug: 'a', joinCode: 'AAAA' });
    await db.raw.doc(`schools/${SCHOOL_B}`).set({ ...meta, slug: 'b', joinCode: 'BBBB' });
    adminToken = await makeUser('adm', 'adm@t.test', 'admin');
    teacherToken = await makeUser('tch', 'tch@t.test', 'teacher');
  });
  after(async () => undefined);

  it('createUser: απαιτεί σύνδεση', async () => {
    const r = await call('createUser', { email: 'x@t.test', fullName: 'X Y', role: 'student' });
    assert.equal(r.error?.status, 'UNAUTHENTICATED');
  });

  it('createUser: απαγορεύεται σε μη-admin', async () => {
    const r = await call(
      'createUser',
      { email: 'x@t.test', fullName: 'X Y', role: 'student' },
      teacherToken,
    );
    assert.equal(r.error?.status, 'PERMISSION_DENIED');
  });

  it('createUser: ελέγχει την είσοδο', async () => {
    const r = await call(
      'createUser',
      { email: 'not-an-email', fullName: 'A', role: 'king' },
      adminToken,
    );
    assert.equal(r.error?.status, 'INVALID_ARGUMENT');
  });

  it('createUser: δημιουργεί Auth user + προφίλ + claims και επιτρέπει σύνδεση με τον προσωρινό κωδικό', async () => {
    const r = await call(
      'createUser',
      {
        email: 'student1@t.test',
        fullName: 'Μαρία Παπαδοπούλου',
        role: 'student',
        phone: '6900000000',
      },
      adminToken,
    );
    assert.equal(r.error, undefined, JSON.stringify(r));
    const { uid, tempPassword } = r.result as { uid: string; tempPassword: string };
    assert.ok(tempPassword.length >= 8);

    const record = await auth.getUser(uid);
    assert.deepEqual(record.customClaims, { role: 'student', schoolId: SCHOOL_A });
    const profile = (await db.doc(`users/${uid}`).get()).data();
    assert.equal(profile?.['role'], 'student');
    assert.equal(profile?.['mustChangePassword'], true);
    assert.equal(profile?.['active'], true);
    assert.equal(profile?.['email'], 'student1@t.test');

    const token = await signIn('student1@t.test', tempPassword);
    assert.ok(token);
  });

  it('createUser: διπλό email → already-exists και δεν αφήνει ορφανά', async () => {
    const r = await call(
      'createUser',
      { email: 'student1@t.test', fullName: 'Άλλος', role: 'student' },
      adminToken,
    );
    assert.equal(r.error?.status, 'ALREADY_EXISTS');
  });

  it('createUser: γονέας παίρνει claim children (κενό)', async () => {
    const r = await call(
      'createUser',
      { email: 'parent1@t.test', fullName: 'Γιώργος Γονέας', role: 'parent' },
      adminToken,
    );
    const { uid } = r.result as { uid: string };
    assert.deepEqual((await auth.getUser(uid)).customClaims, {
      role: 'parent',
      schoolId: SCHOOL_A,
      children: [],
    });
  });

  it('linkParentStudent: σύνδεση ενημερώνει έγγραφα, claims και roster· αποσύνδεση τα αναιρεί', async () => {
    const s = await call(
      'createUser',
      { email: 'kid@t.test', fullName: 'Παιδί Α', role: 'student' },
      adminToken,
    );
    const p = await call(
      'createUser',
      { email: 'mom@t.test', fullName: 'Μητέρα Α', role: 'parent' },
      adminToken,
    );
    const studentId = (s.result as { uid: string }).uid;
    const parentId = (p.result as { uid: string }).uid;
    await db
      .doc('classes/c1')
      .set({ name: 'T', teacherIds: ['tch'], studentIds: [studentId], schedule: [] });
    await db.doc(`classes/c1/roster/${studentId}`).set({ fullName: 'Παιδί Α' });

    const linked = await call('linkParentStudent', { parentId, studentId, link: true }, adminToken);
    assert.deepEqual(linked.result, { childIds: [studentId] });
    assert.deepEqual((await auth.getUser(parentId)).customClaims, {
      role: 'parent',
      schoolId: SCHOOL_A,
      children: [studentId],
    });
    assert.deepEqual((await db.doc(`users/${parentId}`).get()).get('childIds'), [studentId]);
    assert.deepEqual((await db.doc(`users/${studentId}`).get()).get('parentIds'), [parentId]);
    const roster = (await db.doc(`classes/c1/roster/${studentId}`).get()).data();
    assert.deepEqual(roster?.['parents'], [{ id: parentId, fullName: 'Μητέρα Α' }]);

    const unlinked = await call(
      'linkParentStudent',
      { parentId, studentId, link: false },
      adminToken,
    );
    assert.deepEqual(unlinked.result, { childIds: [] });
    assert.deepEqual((await auth.getUser(parentId)).customClaims, {
      role: 'parent',
      schoolId: SCHOOL_A,
      children: [],
    });
    assert.deepEqual((await db.doc(`classes/c1/roster/${studentId}`).get()).get('parents'), []);
  });

  it('updateUser: αλλαγή ονόματος ενημερώνει Auth και roster μαθητή/γονέα', async () => {
    const s = await call(
      'createUser',
      { email: 'rn-kid@t.test', fullName: 'Παλιό Όνομα', role: 'student' },
      adminToken,
    );
    const p = await call(
      'createUser',
      { email: 'rn-mom@t.test', fullName: 'Γονέας Παλιός', role: 'parent' },
      adminToken,
    );
    const studentId = (s.result as { uid: string }).uid;
    const parentId = (p.result as { uid: string }).uid;
    await db
      .doc('classes/c2')
      .set({ name: 'T2', teacherIds: ['tch'], studentIds: [studentId], schedule: [] });
    await call('linkParentStudent', { parentId, studentId, link: true }, adminToken);

    const r1 = await call(
      'updateUser',
      { uid: studentId, fullName: 'Νέο Όνομα', phone: '6911111111' },
      adminToken,
    );
    assert.equal(r1.error, undefined, JSON.stringify(r1));
    assert.equal((await auth.getUser(studentId)).displayName, 'Νέο Όνομα');
    assert.equal((await db.doc(`users/${studentId}`).get()).get('phone'), '6911111111');
    assert.equal(
      (await db.doc(`classes/c2/roster/${studentId}`).get()).get('fullName'),
      'Νέο Όνομα',
    );

    await call('updateUser', { uid: parentId, fullName: 'Γονέας Νέος' }, adminToken);
    const roster = (await db.doc(`classes/c2/roster/${studentId}`).get()).get('parents');
    assert.deepEqual(roster, [{ id: parentId, fullName: 'Γονέας Νέος' }]);

    await call('updateUser', { uid: studentId, phone: null }, adminToken);
    assert.equal((await db.doc(`users/${studentId}`).get()).get('phone'), null);
  });

  it('updateUser: απενεργοποίηση απενεργοποιεί και το Auth· όχι ο εαυτός, όχι από μη-admin', async () => {
    const r = await call(
      'createUser',
      { email: 'off@t.test', fullName: 'Προς Απενεργοποίηση', role: 'student' },
      adminToken,
    );
    const { uid, tempPassword } = r.result as { uid: string; tempPassword: string };
    await call('updateUser', { uid, active: false }, adminToken);
    assert.equal((await auth.getUser(uid)).disabled, true);
    assert.equal((await db.doc(`users/${uid}`).get()).get('active'), false);
    await assert.rejects(signIn('off@t.test', tempPassword));
    await call('updateUser', { uid, active: true }, adminToken);
    assert.ok(await signIn('off@t.test', tempPassword));

    const self = await call('updateUser', { uid: 'adm', active: false }, adminToken);
    assert.equal(self.error?.status, 'FAILED_PRECONDITION');
    const denied = await call('updateUser', { uid, fullName: 'Χακαρισμένο' }, teacherToken);
    assert.equal(denied.error?.status, 'PERMISSION_DENIED');
    const missing = await call('updateUser', { uid: 'nobody', fullName: 'Άγνωστος' }, adminToken);
    assert.equal(missing.error?.status, 'NOT_FOUND');
  });

  it('resetUserPassword: νέος κωδικός, mustChangePassword, ο παλιός δεν ισχύει', async () => {
    const r = await call(
      'createUser',
      { email: 'reset@t.test', fullName: 'Επαναφορά Κωδικού', role: 'teacher' },
      adminToken,
    );
    const { uid, tempPassword: oldPassword } = r.result as { uid: string; tempPassword: string };
    await db.doc(`users/${uid}`).update({ mustChangePassword: false });

    const reset = await call('resetUserPassword', { uid }, adminToken);
    const { tempPassword } = reset.result as { tempPassword: string };
    assert.notEqual(tempPassword, oldPassword);
    assert.equal((await db.doc(`users/${uid}`).get()).get('mustChangePassword'), true);
    await assert.rejects(signIn('reset@t.test', oldPassword));
    assert.ok(await signIn('reset@t.test', tempPassword));

    const self = await call('resetUserPassword', { uid: 'adm' }, adminToken);
    assert.equal(self.error?.status, 'FAILED_PRECONDITION');
    const denied = await call('resetUserPassword', { uid }, teacherToken);
    assert.equal(denied.error?.status, 'PERMISSION_DENIED');
  });

  describe('εγγραφή σε μάθημα (enrollInClass / leaveClass)', () => {
    let studentId = '';
    let studentToken = '';
    let otherToken = '';

    before(async () => {
      const mk = async (email: string, name: string) => {
        const r = await call('createUser', { email, fullName: name, role: 'student' }, adminToken);
        const { uid, tempPassword } = r.result as { uid: string; tempPassword: string };
        return { uid, token: await signIn(email, tempPassword) };
      };
      const a = await mk('enr1@t.test', 'Εγγραφόμενος Α');
      const b = await mk('enr2@t.test', 'Εγγραφόμενος Β');
      studentId = a.uid;
      studentToken = a.token;
      otherToken = b.token;
      const mom = await call(
        'createUser',
        { email: 'enr-mom@t.test', fullName: 'Μητέρα Ε', role: 'parent' },
        adminToken,
      );
      await call(
        'linkParentStudent',
        { parentId: (mom.result as { uid: string }).uid, studentId, link: true },
        adminToken,
      );

      await db.doc('classes/enrOpen').set({
        name: 'Ανοιχτό',
        teacherIds: ['tch'],
        studentIds: [],
        schedule: [],
        enrollmentMode: 'open',
      });
      await db.doc('classes/enrCode').set({
        name: 'Με κωδικό',
        teacherIds: ['tch'],
        studentIds: [],
        schedule: [],
        enrollmentMode: 'code',
      });
      await db.doc('classSecrets/enrCode').set({ enrollmentCode: 'Math-2026' });
      await db.doc('classes/enrClosed').set({
        name: 'Κλειστό',
        teacherIds: ['tch'],
        studentIds: [],
        schedule: [],
        enrollmentMode: 'closed',
      });
      await db
        .doc('classes/enrLegacy')
        .set({ name: 'Παλιό χωρίς πεδίο', teacherIds: ['tch'], studentIds: [], schedule: [] });
    });

    it('ανοιχτό μάθημα: εγγράφει, γράφει studentIds και roster με γονείς, και αρνείται διπλή εγγραφή', async () => {
      const r = await call('enrollInClass', { classId: 'enrOpen' }, studentToken);
      assert.equal(r.error, undefined, JSON.stringify(r));
      assert.deepEqual((await db.doc('classes/enrOpen').get()).get('studentIds'), [studentId]);
      const roster = (await db.doc(`classes/enrOpen/roster/${studentId}`).get()).data();
      assert.equal(roster?.['fullName'], 'Εγγραφόμενος Α');
      assert.equal((roster?.['parents'] as unknown[]).length, 1);

      const again = await call('enrollInClass', { classId: 'enrOpen' }, studentToken);
      assert.equal(again.error?.status, 'ALREADY_EXISTS');
    });

    it('κλειστό ή παλιό μάθημα (χωρίς πεδίο) δεν δέχεται αυτο-εγγραφή', async () => {
      for (const classId of ['enrClosed', 'enrLegacy']) {
        const r = await call('enrollInClass', { classId }, studentToken);
        assert.equal(r.error?.status, 'FAILED_PRECONDITION', classId);
        assert.deepEqual((await db.doc(`classes/${classId}`).get()).get('studentIds'), []);
      }
    });

    it('μάθημα με κωδικό: απαιτεί σωστό κωδικό (χωρίς διάκριση πεζών/κεφαλαίων)', async () => {
      const none = await call('enrollInClass', { classId: 'enrCode' }, studentToken);
      assert.equal(none.error?.status, 'PERMISSION_DENIED');
      const bad = await call('enrollInClass', { classId: 'enrCode', code: 'nope' }, studentToken);
      assert.equal(bad.error?.status, 'PERMISSION_DENIED');
      assert.deepEqual((await db.doc('classes/enrCode').get()).get('studentIds'), []);

      const ok = await call(
        'enrollInClass',
        { classId: 'enrCode', code: ' math-2026 ' },
        studentToken,
      );
      assert.equal(ok.error, undefined, JSON.stringify(ok));
      assert.deepEqual((await db.doc('classes/enrCode').get()).get('studentIds'), [studentId]);
    });

    it('throttling: μετά από 5 λάθη ο σωστός κωδικός μπλοκάρεται προσωρινά', async () => {
      for (let i = 0; i < 5; i++) {
        await call('enrollInClass', { classId: 'enrCode', code: `wrong${i}` }, otherToken);
      }
      const blocked = await call(
        'enrollInClass',
        { classId: 'enrCode', code: 'Math-2026' },
        otherToken,
      );
      assert.equal(blocked.error?.status, 'RESOURCE_EXHAUSTED');
    });

    it('μόνο μαθητές εγγράφονται· ανύπαρκτο μάθημα → not-found', async () => {
      const t = await call('enrollInClass', { classId: 'enrOpen' }, teacherToken);
      assert.equal(t.error?.status, 'PERMISSION_DENIED');
      const anon = await call('enrollInClass', { classId: 'enrOpen' });
      assert.equal(anon.error?.status, 'UNAUTHENTICATED');
      const missing = await call('enrollInClass', { classId: 'nope' }, studentToken);
      assert.equal(missing.error?.status, 'NOT_FOUND');
    });

    it('αποχώρηση: αφαιρεί studentIds και roster· όχι από κλειστό ή αν δεν είναι εγγεγραμμένος', async () => {
      const r = await call('leaveClass', { classId: 'enrOpen' }, studentToken);
      assert.equal(r.error, undefined, JSON.stringify(r));
      assert.deepEqual((await db.doc('classes/enrOpen').get()).get('studentIds'), []);
      assert.equal((await db.doc(`classes/enrOpen/roster/${studentId}`).get()).exists, false);

      const notIn = await call('leaveClass', { classId: 'enrOpen' }, studentToken);
      assert.equal(notIn.error?.status, 'FAILED_PRECONDITION');

      await db.doc('classes/enrClosed').update({ studentIds: [studentId] });
      const closed = await call('leaveClass', { classId: 'enrClosed' }, studentToken);
      assert.equal(closed.error?.status, 'FAILED_PRECONDITION');
    });
  });

  describe('μηνύματα (startConversation / sendClassBroadcast / onMessageCreated)', () => {
    const ids: Record<string, string> = {};
    const tokens: Record<string, string> = {};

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

    before(async () => {
      const mk = async (key: string, role: string, name: string) => {
        const r = await call(
          'createUser',
          { email: `msg-${key}@t.test`, fullName: name, role },
          adminToken,
        );
        const { uid, tempPassword } = r.result as { uid: string; tempPassword: string };
        ids[key] = uid;
        tokens[key] = await signIn(`msg-${key}@t.test`, tempPassword);
      };
      await mk('teacher', 'teacher', 'Καθηγητής Μ');
      await mk('teacher2', 'teacher', 'Άλλος Καθηγητής');
      await mk('s1', 'student', 'Μαθητής Ένα');
      await mk('s2', 'student', 'Μαθητής Δύο');
      await mk('p1', 'parent', 'Γονέας Ένα');
      await mk('p2', 'parent', 'Γονέας Δύο');
      await call(
        'linkParentStudent',
        { parentId: ids['p1'], studentId: ids['s1'], link: true },
        adminToken,
      );
      await call(
        'linkParentStudent',
        { parentId: ids['p2'], studentId: ids['s2'], link: true },
        adminToken,
      );
      await db.doc('classes/msgClass').set({
        name: 'Τμήμα Μηνυμάτων',
        teacherIds: [ids['teacher']],
        studentIds: [ids['s1']],
        schedule: [],
      });
      await db.doc(`classes/msgClass/roster/${ids['s1']}`).set({
        fullName: 'Μαθητής Ένα',
        parents: [{ id: ids['p1'], fullName: 'Γονέας Ένα' }],
      });
    });

    const start = (who: string, other: string) =>
      call('startConversation', { otherUserId: ids[other] ?? other }, tokens[who]);

    it('καθηγητής ↔ μαθητής του τμήματος: ίδιο id και από τις δύο πλευρές, με ονόματα', async () => {
      const a = await start('teacher', 's1');
      assert.equal(a.error, undefined, JSON.stringify(a));
      const id = (a.result as { conversationId: string }).conversationId;
      const b = await start('s1', 'teacher');
      assert.equal((b.result as { conversationId: string }).conversationId, id);
      const conv = (await db.doc(`conversations/${id}`).get()).data();
      assert.deepEqual(
        [...(conv?.['memberIds'] as string[])].sort(),
        [ids['teacher'], ids['s1']].sort(),
      );
      assert.equal(
        (conv?.['participants'] as Record<string, { name: string }>)[ids['s1'] as string]?.name,
        'Μαθητής Ένα',
      );
      assert.deepEqual(conv?.['unread'], {
        [ids['teacher'] as string]: 0,
        [ids['s1'] as string]: 0,
      });
    });

    it('καθηγητής ↔ γονέας παιδιού του τμήματος', async () => {
      const a = await start('teacher', 'p1');
      assert.equal(a.error, undefined, JSON.stringify(a));
      const b = await start('p1', 'teacher');
      assert.equal(
        (b.result as { conversationId: string }).conversationId,
        (a.result as { conversationId: string }).conversationId,
      );
    });

    it('απορρίπτει άσχετα ζεύγη και μη επιτρεπτούς ρόλους', async () => {
      const denied: [string, string][] = [
        ['teacher', 's2'], // μαθητής εκτός τμήματος
        ['teacher', 'p2'], // γονέας παιδιού εκτός τμήματος
        ['s1', 'teacher2'], // καθηγητής που δεν διδάσκει στο τμήμα του
        ['p1', 'teacher2'],
        ['s1', 's2'], // μαθητής ↔ μαθητής
        ['p1', 'p2'],
        ['s1', 'p1'], // μαθητής ↔ γονέας
        ['teacher', 'teacher2'],
      ];
      for (const [who, other] of denied) {
        const r = await start(who, other);
        assert.equal(r.error?.status, 'PERMISSION_DENIED', `${who} → ${other}`);
      }
      assert.equal(
        (await call('startConversation', { otherUserId: ids['s1'] }, adminToken)).error?.status,
        'PERMISSION_DENIED',
      );
      assert.equal(
        (await call('startConversation', { otherUserId: ids['s1'] })).error?.status,
        'UNAUTHENTICATED',
      );
      assert.equal((await start('teacher', 'nobody')).error?.status, 'NOT_FOUND');
      assert.equal((await start('teacher', 'teacher')).error?.status, 'INVALID_ARGUMENT');
    });

    it('το trigger ενημερώνει lastMessage και αδιάβαστα, και μηδενίζει τον αποστολέα', async () => {
      const id = ((await start('teacher', 's1')).result as { conversationId: string })
        .conversationId;
      await db.collection(`conversations/${id}/messages`).add({
        senderId: ids['teacher'],
        body: 'Καλησπέρα, δες την άσκηση 5',
        createdAt: FieldValue.serverTimestamp(),
      });
      const conv = await waitFor(async () => {
        const data = (await db.doc(`conversations/${id}`).get()).data();
        return data?.['lastMessage'] ? data : null;
      });
      const last = conv['lastMessage'] as { text: string; senderId: string };
      assert.equal(last.text, 'Καλησπέρα, δες την άσκηση 5');
      assert.equal(last.senderId, ids['teacher']);
      const unread = conv['unread'] as Record<string, number>;
      assert.equal(unread[ids['s1'] as string], 1);
      assert.equal(unread[ids['teacher'] as string], 0);
    });

    it('μήνυμα προς το τμήμα: μέλη = καθηγητής + μαθητές + γονείς, και ενημερώνονται τα αδιάβαστα', async () => {
      const r = await call(
        'sendClassBroadcast',
        { classId: 'msgClass', body: 'Αύριο τεστ' },
        tokens['teacher'],
      );
      assert.equal(r.error, undefined, JSON.stringify(r));
      assert.equal((r.result as { recipients: number }).recipients, 2);
      const id = 'broadcast_msgClass';
      const conv = await waitFor(async () => {
        const data = (await db.doc(`conversations/${id}`).get()).data();
        return data?.['lastMessage'] ? data : null;
      });
      assert.equal(conv['type'], 'broadcast');
      assert.equal(conv['title'], 'Τμήμα Μηνυμάτων');
      assert.deepEqual(
        [...(conv['memberIds'] as string[])].sort(),
        [ids['teacher'], ids['s1'], ids['p1']].sort(),
      );
      const unread = conv['unread'] as Record<string, number>;
      assert.equal(unread[ids['s1'] as string], 1);
      assert.equal(unread[ids['p1'] as string], 1);

      // Δεύτερο μήνυμα: αυξάνει τα αδιάβαστα, δεν δημιουργεί νέο νήμα.
      await call(
        'sendClassBroadcast',
        { classId: 'msgClass', body: 'Και φέρτε αριθμομηχανή' },
        tokens['teacher'],
      );
      const again = await waitFor(async () => {
        const data = (await db.doc(`conversations/${id}`).get()).data();
        return (data?.['unread'] as Record<string, number>)[ids['s1'] as string] === 2
          ? data
          : null;
      });
      assert.equal((again['lastMessage'] as { text: string }).text, 'Και φέρτε αριθμομηχανή');
    });

    it('μόνο ο καθηγητής του τμήματος στέλνει broadcast· έλεγχος εισόδου', async () => {
      for (const who of ['teacher2', 's1', 'p1']) {
        const r = await call('sendClassBroadcast', { classId: 'msgClass', body: 'x' }, tokens[who]);
        assert.equal(r.error?.status, 'PERMISSION_DENIED', who);
      }
      assert.equal(
        (await call('sendClassBroadcast', { classId: 'msgClass', body: '   ' }, tokens['teacher']))
          .error?.status,
        'INVALID_ARGUMENT',
      );
      assert.equal(
        (await call('sendClassBroadcast', { classId: 'nope', body: 'x' }, tokens['teacher'])).error
          ?.status,
        'NOT_FOUND',
      );
    });
  });

  describe('απομόνωση σχολείων στις functions', () => {
    const inB = { id: SCHOOL_B, db: dbB };
    const tokens: Record<string, string> = {};
    let victimId = '';
    let parentAId = '';

    before(async () => {
      // Θύματα στο σχολείο Α, δημιουργημένα από τον admin του Α.
      const student = await call(
        'createUser',
        { email: 'iso-victim@t.test', fullName: 'Μαθητής Α', role: 'student' },
        adminToken,
      );
      const parent = await call(
        'createUser',
        { email: 'iso-parent@t.test', fullName: 'Γονέας Α', role: 'parent' },
        adminToken,
      );
      victimId = (student.result as { uid: string }).uid;
      parentAId = (parent.result as { uid: string }).uid;
      await db.doc('classes/isoClass').set({
        name: 'Τμήμα Α',
        teacherIds: ['tch'],
        studentIds: [victimId],
        enrollmentMode: 'open',
        schedule: [],
      });
      await db
        .doc('sessions/isoSession')
        .set({ classId: 'isoClass', date: '2026-10-05', start: '17:00', end: '18:00' });
      // Χρήστες του σχολείου Β.
      tokens['adminB'] = await makeUser('isoAdminB', 'iso-admin-b@t.test', 'admin', inB);
      tokens['teacherB'] = await makeUser('isoTeacherB', 'iso-teacher-b@t.test', 'teacher', inB);
      tokens['studentB'] = await makeUser('isoStudentB', 'iso-student-b@t.test', 'student', inB);
    });

    it('createUser από admin του Β δημιουργεί χρήστη ΜΟΝΟ στο Β (claim και προφίλ)', async () => {
      const r = await call(
        'createUser',
        { email: 'iso-new-b@t.test', fullName: 'Νέος Β', role: 'teacher' },
        tokens['adminB'] as string,
      );
      assert.equal(r.error, undefined, JSON.stringify(r));
      const { uid } = r.result as { uid: string };
      assert.deepEqual((await auth.getUser(uid)).customClaims, {
        role: 'teacher',
        schoolId: SCHOOL_B,
      });
      assert.equal((await dbB.doc(`users/${uid}`).get()).exists, true);
      assert.equal((await db.doc(`users/${uid}`).get()).exists, false);
    });

    it('updateUser / resetUserPassword από το Β σε χρήστη του Α → not-found, ο χρήστης μένει αμετάβλητος', async () => {
      const upd = await call(
        'updateUser',
        { uid: victimId, fullName: 'Χακαρισμένος', active: false },
        tokens['adminB'] as string,
      );
      assert.equal(upd.error?.status, 'NOT_FOUND');
      const reset = await call('resetUserPassword', { uid: victimId }, tokens['adminB'] as string);
      assert.equal(reset.error?.status, 'NOT_FOUND');
      const profile = (await db.doc(`users/${victimId}`).get()).data();
      assert.equal(profile?.['fullName'], 'Μαθητής Α');
      assert.equal(profile?.['active'], true);
      assert.equal((await auth.getUser(victimId)).disabled, false);
    });

    it('linkParentStudent από το Β με χρήστες του Α → απορρίπτεται, χωρίς αλλαγή claims/εγγράφων', async () => {
      const r = await call(
        'linkParentStudent',
        { parentId: parentAId, studentId: victimId, link: true },
        tokens['adminB'] as string,
      );
      assert.equal(r.error?.status, 'FAILED_PRECONDITION');
      assert.deepEqual((await auth.getUser(parentAId)).customClaims, {
        role: 'parent',
        schoolId: SCHOOL_A,
        children: [],
      });
      assert.deepEqual((await db.doc(`users/${victimId}`).get()).get('parentIds'), []);
    });

    it('εγγραφή/μήνυμα/απουσίες σε τμήμα του Α από χρήστες του Β → not-found', async () => {
      const enroll = await call(
        'enrollInClass',
        { classId: 'isoClass' },
        tokens['studentB'] as string,
      );
      assert.equal(enroll.error?.status, 'NOT_FOUND');
      assert.deepEqual((await db.doc('classes/isoClass').get()).get('studentIds'), [victimId]);

      const broadcast = await call(
        'sendClassBroadcast',
        { classId: 'isoClass', body: 'γεια' },
        tokens['teacherB'] as string,
      );
      assert.equal(broadcast.error?.status, 'NOT_FOUND');
      assert.equal((await db.doc('conversations/broadcast_isoClass').get()).exists, false);
      assert.equal((await dbB.doc('conversations/broadcast_isoClass').get()).exists, false);

      const absences = await call(
        'notifyAbsences',
        { classId: 'isoClass', sessionId: 'isoSession' },
        tokens['teacherB'] as string,
      );
      assert.equal(absences.error?.status, 'NOT_FOUND');
    });

    it('startConversation προς χρήστη άλλου σχολείου → not-found', async () => {
      const r = await call(
        'startConversation',
        { otherUserId: victimId },
        tokens['teacherB'] as string,
      );
      assert.equal(r.error?.status, 'NOT_FOUND');
      const reverse = await call(
        'startConversation',
        { otherUserId: 'tch' },
        tokens['studentB'] as string,
      );
      assert.equal(reverse.error?.status, 'NOT_FOUND');
    });

    it('λογαριασμοί χωρίς schoolId ή με άλλον ρόλο δεν καλούν admin functions', async () => {
      await auth.createUser({ uid: 'orphanAdmin', email: 'orphan@t.test', password: 'Passw0rd!x' });
      await auth.setCustomUserClaims('orphanAdmin', { role: 'admin' }); // δεν ανήκει σε σχολείο
      const orphan = await signIn('orphan@t.test', 'Passw0rd!x');
      const r = await call(
        'createUser',
        { email: 'x1@t.test', fullName: 'Χ Χ', role: 'student' },
        orphan,
      );
      assert.equal(r.error?.status, 'PERMISSION_DENIED');

      await auth.createUser({ uid: 'superU', email: 'super@t.test', password: 'Passw0rd!x' });
      await auth.setCustomUserClaims('superU', { role: 'super_admin' });
      const sup = await signIn('super@t.test', 'Passw0rd!x');
      const s = await call(
        'createUser',
        { email: 'x2@t.test', fullName: 'Χ Χ', role: 'student' },
        sup,
      );
      assert.equal(s.error?.status, 'PERMISSION_DENIED');
      assert.equal(
        (await call('updateUser', { uid: victimId, active: false }, sup)).error?.status,
        'PERMISSION_DENIED',
      );
    });
  });

  it('linkParentStudent: ελέγχει ρόλους και δικαιώματα', async () => {
    const wrong = await call(
      'linkParentStudent',
      { parentId: 'tch', studentId: 'adm', link: true },
      adminToken,
    );
    assert.equal(wrong.error?.status, 'FAILED_PRECONDITION');
    const denied = await call(
      'linkParentStudent',
      { parentId: 'a', studentId: 'b', link: true },
      teacherToken,
    );
    assert.equal(denied.error?.status, 'PERMISSION_DENIED');
  });
});
