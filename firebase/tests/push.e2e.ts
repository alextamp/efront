import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import { after, before, describe, it } from 'node:test';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';

import { SCHOOL_A, SCHOOL_B, tenantDb } from './tenant';

// Τρέχει με: npm run test:push (emulators Auth+Firestore+Functions και EXPO_PUSH_URL προς τον mock server).
const PROJECT = 'demo-frontistirio';
const AUTH = process.env['FIREBASE_AUTH_EMULATOR_HOST'] ?? '127.0.0.1:9099';
const FUNCTIONS = 'http://127.0.0.1:5001';
const MOCK_PORT = Number(new URL(process.env['EXPO_PUSH_URL'] ?? 'http://127.0.0.1:9777').port);

initializeApp({ projectId: PROJECT });
const auth = getAuth();
const db = tenantDb(SCHOOL_A);
const dbB = tenantDb(SCHOOL_B);

interface Pushed {
  to: string;
  title: string;
  body: string;
  data: Record<string, string>;
}
const received: Pushed[] = [];
let server: Server;

/** Mock του Expo Push Service: καταγράφει τα μηνύματα· tokens που περιέχουν "Dead" επιστρέφουν DeviceNotRegistered. */
function startMock(): Promise<void> {
  server = createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      const messages = JSON.parse(body) as Pushed[];
      received.push(...messages);
      res.setHeader('Content-Type', 'application/json');
      res.end(
        JSON.stringify({
          data: messages.map((m) =>
            m.to.includes('Dead')
              ? {
                  status: 'error',
                  message: 'not registered',
                  details: { error: 'DeviceNotRegistered' },
                }
              : { status: 'ok', id: 'x' },
          ),
        }),
      );
    });
  });
  return new Promise((resolve) => server.listen(MOCK_PORT, '127.0.0.1', resolve));
}

const token = (uid: string) => `ExponentPushToken[${uid}]`;
const to = (uid: string) => received.filter((m) => m.to === token(uid));
const clear = () => received.splice(0, received.length);

async function waitFor<T>(read: () => T | null | undefined | false, ms = 8000): Promise<T> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const value = read();
    if (value) return value;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('timeout');
}
const settle = (ms = 1200) => new Promise((r) => setTimeout(r, ms));

async function signIn(email: string, password: string): Promise<string> {
  const res = await fetch(
    `http://${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    },
  );
  return ((await res.json()) as { idToken: string }).idToken;
}

async function call(name: string, data: unknown, idToken: string) {
  const res = await fetch(`${FUNCTIONS}/${PROJECT}/europe-west1/${name}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ data }),
  });
  return (await res.json()) as { result?: Record<string, unknown>; error?: { status: string } };
}

const ids = {
  admin: 'pa',
  t1: 'pt1',
  t2: 'pt2',
  s1: 'ps1',
  s2: 'ps2',
  s3: 'ps3',
  p1: 'pp1',
  p2: 'pp2',
  p3: 'pp3',
};
const tokens: Record<string, string> = {};

async function makeUser(
  uid: string,
  role: string,
  name: string,
  extra: Record<string, unknown> = {},
  school: { id: string; db: typeof db } = { id: SCHOOL_A, db },
) {
  await auth.createUser({ uid, email: `${uid}@t.test`, password: 'Passw0rd!x' });
  await auth.setCustomUserClaims(uid, { role, schoolId: school.id });
  await school.db.doc(`users/${uid}`).set({
    role,
    fullName: name,
    email: `${uid}@t.test`,
    active: true,
    childIds: [],
    parentIds: [],
    ...extra,
  });
  await school.db
    .doc(`users/${uid}/pushTokens/${uid}`)
    .set({ token: token(uid), platform: 'ios', updatedAt: Timestamp.now() });
  tokens[uid] = await signIn(`${uid}@t.test`, 'Passw0rd!x');
}

describe('ειδοποιήσεις push', () => {
  before(async () => {
    await startMock();
    const meta = { name: 'Σχολείο', status: 'active', plan: 'basic' };
    await db.raw.doc(`schools/${SCHOOL_A}`).set({ ...meta, slug: 'a', joinCode: 'AAAA' });
    await db.raw.doc(`schools/${SCHOOL_B}`).set({ ...meta, slug: 'b', joinCode: 'BBBB' });
    await makeUser(ids.admin, 'admin', 'Διαχειριστής');
    await makeUser(ids.t1, 'teacher', 'Καθηγήτρια Ένα');
    await makeUser(ids.t2, 'teacher', 'Καθηγητής Δύο');
    await makeUser(ids.s1, 'student', 'Μαθητής Ένα', { parentIds: [ids.p1] });
    await makeUser(ids.s2, 'student', 'Μαθητής Δύο', { parentIds: [ids.p1, ids.p2] });
    await makeUser(ids.s3, 'student', 'Μαθητής Τρία', { parentIds: [ids.p3] });
    await makeUser(ids.p1, 'parent', 'Γονέας Ένα', { childIds: [ids.s1, ids.s2] });
    await makeUser(ids.p2, 'parent', 'Γονέας Δύο', { childIds: [ids.s2] });
    await makeUser(ids.p3, 'parent', 'Γονέας Τρία', { childIds: [ids.s3] });
    // Σχολείο Β: ένας διαχειριστής και ένας μαθητής με push token (δεν πρέπει να λάβουν τίποτα από το Α).
    const inB = { id: SCHOOL_B, db: dbB };
    await makeUser('pbAdmin', 'admin', 'Διαχειριστής Β', {}, inB);
    await makeUser('pbStudent', 'student', 'Μαθητής Β', {}, inB);
    // Τμήμα pc1: καθηγήτρια t1, μαθητές s1+s2 (s3 είναι εκτός).
    await db.doc('classes/pc1').set({
      name: 'Μαθηματικά Π',
      teacherIds: [ids.t1],
      studentIds: [ids.s1, ids.s2],
      schedule: [],
    });
    await db
      .doc(`classes/pc1/roster/${ids.s1}`)
      .set({ fullName: 'Μαθητής Ένα', parents: [{ id: ids.p1, fullName: 'Γονέας Ένα' }] });
    await db.doc(`classes/pc1/roster/${ids.s2}`).set({
      fullName: 'Μαθητής Δύο',
      parents: [
        { id: ids.p1, fullName: 'Γονέας Ένα' },
        { id: ids.p2, fullName: 'Γονέας Δύο' },
      ],
    });
  });
  after(() => new Promise<void>((resolve) => server.close(() => resolve())));

  it('ανακοίνωση προς όλους → όλοι εκτός από τον συγγραφέα', async () => {
    clear();
    await db.doc('announcements/a-all').set({
      authorId: ids.admin,
      authorName: 'Διαχειριστής',
      title: 'Κλειστά την Παρασκευή',
      body: 'Λόγω εορτής.',
      audience: 'all',
      classId: null,
      role: null,
      pinned: false,
      createdAt: FieldValue.serverTimestamp(),
    });
    await waitFor(() => received.length >= 8);
    await settle();
    assert.equal(received.length, 8); // 9 χρήστες του Α - ο admin· κανένας του Β
    assert.equal(to('pbStudent').length, 0);
    assert.equal(to('pbAdmin').length, 0);
    assert.equal(to(ids.admin).length, 0);
    const msg = to(ids.s1)[0];
    assert.equal(msg?.title, 'Κλειστά την Παρασκευή');
    assert.equal(msg?.body, 'Διαχειριστής: Λόγω εορτής.');
    assert.deepEqual(msg?.data, { kind: 'announcement', id: 'a-all' });
  });

  it('ανακοίνωση τμήματος → καθηγητές, μαθητές και γονείς του τμήματος μόνο', async () => {
    clear();
    await db.doc('announcements/a-class').set({
      authorId: ids.t1,
      authorName: 'Καθηγήτρια Ένα',
      title: 'Τεστ Τετάρτης',
      body: 'Κεφάλαιο 3.',
      audience: 'class',
      classId: 'pc1',
      role: null,
      pinned: false,
      createdAt: FieldValue.serverTimestamp(),
    });
    await waitFor(() => received.length >= 4);
    await settle();
    const recipients = received.map((m) => m.to).sort();
    assert.deepEqual(recipients, [ids.p1, ids.p2, ids.s1, ids.s2].map(token).sort());
    assert.equal(to(ids.s3).length, 0);
    assert.equal(to(ids.t2).length, 0);
  });

  it('ανακοίνωση ρόλου → μόνο όσοι έχουν τον ρόλο', async () => {
    clear();
    await db.doc('announcements/a-role').set({
      authorId: ids.admin,
      authorName: 'Διαχειριστής',
      title: 'Συνάντηση γονέων',
      body: 'Σάββατο 11:00.',
      audience: 'role',
      classId: null,
      role: 'parent',
      pinned: true,
      createdAt: FieldValue.serverTimestamp(),
    });
    await waitFor(() => received.length >= 3);
    await settle();
    assert.deepEqual(received.map((m) => m.to).sort(), [ids.p1, ids.p2, ids.p3].map(token).sort());
  });

  it('νέο homework και νέα εργασία → μαθητές και γονείς του τμήματος (όχι οι καθηγητές)', async () => {
    clear();
    await db.doc('homework/h1').set({
      classId: 'pc1',
      title: 'Ασκήσεις 1-10',
      dueAt: Timestamp.now(),
      attachments: [],
      createdBy: ids.t1,
      createdAt: Timestamp.now(),
    });
    await waitFor(() => received.length >= 4);
    await settle();
    assert.deepEqual(
      received.map((m) => m.to).sort(),
      [ids.p1, ids.p2, ids.s1, ids.s2].map(token).sort(),
    );
    assert.equal(received[0]?.title, 'Νέο homework — Μαθηματικά Π');
    assert.deepEqual(received[0]?.data, { kind: 'homework', classId: 'pc1', id: 'h1' });

    clear();
    await db.doc('assignments/as1').set({
      classId: 'pc1',
      title: 'Εργασία κεφ. 2',
      dueAt: Timestamp.now(),
      attachments: [],
      createdBy: ids.t1,
      createdAt: Timestamp.now(),
    });
    await waitFor(() => received.length >= 4);
    assert.equal(received[0]?.title, 'Νέα εργασία — Μαθηματικά Π');
    assert.equal(received[0]?.data['kind'], 'assignment');
  });

  it('νέο μήνυμα → ο άλλος συμμετέχων με τίτλο το όνομα του αποστολέα· όχι ο αποστολέας', async () => {
    clear();
    await db.doc('conversations/direct_pps1_ppt1').set({
      type: 'direct',
      memberIds: [ids.t1, ids.s1],
      participants: {
        [ids.t1]: { name: 'Καθηγήτρια Ένα', role: 'teacher' },
        [ids.s1]: { name: 'Μαθητής Ένα', role: 'student' },
      },
      lastReadAt: {},
      unread: {},
      lastMessage: null,
    });
    await db.collection('conversations/direct_pps1_ppt1/messages').add({
      senderId: ids.t1,
      body: 'Δες την άσκηση 5',
      createdAt: FieldValue.serverTimestamp(),
    });
    await waitFor(() => received.length >= 1);
    await settle();
    assert.equal(received.length, 1);
    assert.equal(received[0]?.to, token(ids.s1));
    assert.equal(received[0]?.title, 'Καθηγήτρια Ένα');
    assert.equal(received[0]?.body, 'Δες την άσκηση 5');
    assert.deepEqual(received[0]?.data, { kind: 'message', conversationId: 'direct_pps1_ppt1' });
  });

  it('απουσίες: ειδοποιεί τους γονείς των απόντων μία φορά· όχι δικαιολογημένες/παρόντες', async () => {
    const sessionId = 'pc1_2026-10-05_1700';
    await db
      .doc(`sessions/${sessionId}`)
      .set({ classId: 'pc1', date: '2026-10-05', start: '17:00', end: '18:30' });
    const mark = (studentId: string, status: string) =>
      db.doc(`attendance/${sessionId}_${studentId}`).set({
        classId: 'pc1',
        sessionId,
        studentId,
        date: '2026-10-05',
        status,
        markedBy: ids.t1,
        markedAt: Timestamp.now(),
      });
    await mark(ids.s1, 'present');
    await mark(ids.s2, 'absent');

    clear();
    const first = await call(
      'notifyAbsences',
      { classId: 'pc1', sessionId },
      tokens[ids.t1] as string,
    );
    assert.equal(first.error, undefined, JSON.stringify(first));
    assert.deepEqual(first.result, { students: 1, parents: 2 });
    assert.deepEqual(received.map((m) => m.to).sort(), [ids.p1, ids.p2].map(token).sort());
    assert.equal(received[0]?.title, 'Απουσία — Μαθηματικά Π');
    assert.equal(received[0]?.body, 'Μαθητής Δύο απουσίασε από το μάθημα της 05/10.');

    clear();
    const again = await call(
      'notifyAbsences',
      { classId: 'pc1', sessionId },
      tokens[ids.t1] as string,
    );
    assert.deepEqual(again.result, { students: 0, parents: 0 });
    assert.equal(received.length, 0);

    await mark(ids.s1, 'excused');
    const excused = await call(
      'notifyAbsences',
      { classId: 'pc1', sessionId },
      tokens[ids.t1] as string,
    );
    assert.deepEqual(excused.result, { students: 0, parents: 0 });
  });

  it('απουσίες: μόνο καθηγητής του τμήματος', async () => {
    for (const who of [ids.t2, ids.s1, ids.p1]) {
      const r = await call(
        'notifyAbsences',
        { classId: 'pc1', sessionId: 'x' },
        tokens[who] as string,
      );
      assert.equal(r.error?.status, 'PERMISSION_DENIED', who);
    }
  });

  it('ανενεργά tokens (DeviceNotRegistered) διαγράφονται', async () => {
    await db
      .doc(`users/${ids.s1}/pushTokens/dead`)
      .set({ token: 'ExponentPushToken[Dead-1]', platform: 'android', updatedAt: Timestamp.now() });
    clear();
    await db.doc('announcements/a-dead').set({
      authorId: ids.admin,
      authorName: 'Διαχειριστής',
      title: 'Δοκιμή',
      body: 'x',
      audience: 'role',
      classId: null,
      role: 'student',
      pinned: false,
      createdAt: FieldValue.serverTimestamp(),
    });
    await waitFor(() => received.some((m) => m.to.includes('Dead')));
    await settle(1500);
    assert.equal((await db.doc(`users/${ids.s1}/pushTokens/dead`).get()).exists, false);
    assert.equal((await db.doc(`users/${ids.s1}/pushTokens/${ids.s1}`).get()).exists, true);
  });

  it('απομόνωση: ανακοίνωση σχολείου Β φτάνει μόνο στους χρήστες του Β', async () => {
    clear();
    await dbB.doc('announcements/b-all').set({
      authorId: 'pbAdmin',
      authorName: 'Διαχειριστής Β',
      title: 'Μόνο για το Β',
      body: 'x',
      audience: 'all',
      classId: null,
      role: null,
      pinned: false,
      createdAt: FieldValue.serverTimestamp(),
    });
    await waitFor(() => received.length >= 1);
    await settle();
    assert.deepEqual(
      received.map((m) => m.to),
      [token('pbStudent')],
    );
  });

  it('υπενθύμιση "λήγει αύριο": μόνο όσοι δεν το έχουν κάνει/παραδώσει, και οι γονείς τους', async () => {
    const { runDueReminders, tomorrowRange } = await import('../functions/lib/dueReminders');
    const now = new Date('2026-10-14T14:00:00Z'); // 17:00 Ελλάδας
    const { start } = tomorrowRange(now);
    const dueTomorrow = Timestamp.fromMillis(start.getTime() + 15 * 3600_000); // 15/10 18:00 περίπου
    const base = {
      classId: 'pc1',
      dueAt: dueTomorrow,
      attachments: [],
      createdBy: ids.t1,
      createdAt: Timestamp.now(),
    };
    await db.doc('homework/hDue').set({ ...base, title: 'Homework αύριο' });
    await db.doc('assignments/aDue').set({ ...base, title: 'Εργασία αύριο' });
    await db.doc('homework/hLater').set({
      ...base,
      title: 'Αργότερα',
      dueAt: Timestamp.fromMillis(start.getTime() + 3 * 24 * 3600_000),
    });
    // Ο s1 έχει ολοκληρώσει το homework· ο s2 όχι. Ο s1 έχει παραδώσει την εργασία· ο s2 όχι.
    await db
      .doc(`homeworkStatus/hDue_${ids.s1}`)
      .set({ homeworkId: 'hDue', classId: 'pc1', studentId: ids.s1, done: true });
    await db.doc(`submissions/aDue_${ids.s1}`).set({
      assignmentId: 'aDue',
      classId: 'pc1',
      studentId: ids.s1,
      files: [],
      submittedAt: Timestamp.now(),
    });

    await settle(800);
    clear();
    const items = await runDueReminders(now);
    assert.equal(items, 2);
    const hw = received.filter((m) => m.data['id'] === 'hDue');
    const as = received.filter((m) => m.data['id'] === 'aDue');
    // Εκκρεμεί μόνο ο s2 → ο s2 και οι γονείς του (p1, p2). Ο s1 και η s1-μόνο γονέας δεν ειδοποιούνται.
    assert.deepEqual(hw.map((m) => m.to).sort(), [ids.p1, ids.p2, ids.s2].map(token).sort());
    assert.deepEqual(as.map((m) => m.to).sort(), [ids.p1, ids.p2, ids.s2].map(token).sort());
    assert.equal(hw[0]?.title, 'Λήγει αύριο — Μαθηματικά Π');
    assert.equal(received.filter((m) => m.data['id'] === 'hLater').length, 0);
  });
});
