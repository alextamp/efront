/**
 * Seed με demo δεδομένα: 1 admin, 2 καθηγητές, 3 τμήματα, 10 μαθητές, 5 γονείς.
 *
 *   npm run seed                      → στον Firebase Emulator (προεπιλογή, ασφαλές)
 *   npm run seed:prod -- --project X  → στο πραγματικό project (ζητά επιβεβαίωση)
 *
 * Τα ids είναι σταθερά (demo-*), άρα η επανεκτέλεση ΕΠΑΝΑΦΕΡΕΙ τα demo δεδομένα
 * στην αρχική τους κατάσταση (αντικαθιστά όσα έγγραφα έχουν τα ίδια ids).
 */
import { createInterface } from 'node:readline/promises';
import { applicationDefault, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { Timestamp, getFirestore, type Firestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';

// ----------------------------------------------------------------- στόχος

const args = process.argv.slice(2);
const isProd = args.includes('--prod');
const skipConfirm = args.includes('--yes');
const projectArg =
  args.find((a, i) => args[i - 1] === '--project') ?? process.env['GCLOUD_PROJECT'];

if (isProd) {
  if (!projectArg) {
    console.error('Για --prod δώσε --project <id>.');
    process.exit(1);
  }
} else {
  process.env['FIRESTORE_EMULATOR_HOST'] ??= '127.0.0.1:8080';
  process.env['FIREBASE_AUTH_EMULATOR_HOST'] ??= '127.0.0.1:9099';
  process.env['STORAGE_EMULATOR_HOST'] ??= 'http://127.0.0.1:9199';
}
const projectId = isProd ? (projectArg as string) : (projectArg ?? 'demo-frontistirio');

const DEMO_PASSWORD = 'Demo#2026pass';

/** Τα δύο demo σχολεία. Όλα τα δεδομένα τους ζουν κάτω από schools/{id}/… */
const SCHOOL_A = 'demo-school';
const SCHOOL_B = 'demo-school-b';
const schoolPath = (schoolId: string, path: string) => `schools/${schoolId}/${path}`;

// ------------------------------------------------------------------ βοηθητικά

/** Ντετερμινιστική τυχαιότητα, ώστε το seed να βγαίνει ίδιο κάθε φορά. */
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(2026);

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d: Date, n: number) => {
  const copy = new Date(d);
  copy.setDate(copy.getDate() + n);
  return copy;
};
/** 1 = Δευτέρα … 7 = Κυριακή. */
const isoWeekday = (d: Date) => (d.getDay() === 0 ? 7 : d.getDay());
const at = (d: Date, hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number) as [number, number];
  const copy = new Date(d);
  copy.setHours(h, m, 0, 0);
  return copy;
};

// ------------------------------------------------------------------ δεδομένα

type Role = 'admin' | 'teacher' | 'student' | 'parent';

interface Person {
  uid: string;
  email: string;
  fullName: string;
  role: Role;
  phone: string;
}

const admin: Person = {
  uid: 'demo-admin',
  email: 'admin@demo.test',
  fullName: 'Αλέξανδρος Διευθυντής',
  role: 'admin',
  phone: '2101234567',
};

const teachers: Person[] = [
  {
    uid: 'demo-t1',
    email: 'teacher1@demo.test',
    fullName: 'Ιωάννα Παπαγεωργίου',
    role: 'teacher',
    phone: '6911111111',
  },
  {
    uid: 'demo-t2',
    email: 'teacher2@demo.test',
    fullName: 'Μιχάλης Σταματίου',
    role: 'teacher',
    phone: '6922222222',
  },
];

const studentNames = [
  'Γιώργος Αντωνίου',
  'Μαρία Αντωνίου',
  'Νίκος Γεωργίου',
  'Ελένη Δημητρίου',
  'Κώστας Δημητρίου',
  'Σοφία Καραγιάννη',
  'Δημήτρης Λαμπρόπουλος',
  'Αθανασία Μακρή',
  'Παναγιώτης Νικολάου',
  'Ειρήνη Οικονόμου',
];
const students: Person[] = studentNames.map((fullName, i) => ({
  uid: `demo-s${pad(i + 1)}`,
  email: `student${pad(i + 1)}@demo.test`,
  fullName,
  role: 'student',
  phone: '',
}));

const parents: (Person & { children: string[] })[] = [
  {
    uid: 'demo-p1',
    email: 'parent1@demo.test',
    fullName: 'Κωνσταντίνος Αντωνίου',
    role: 'parent',
    phone: '6933000001',
    children: ['demo-s01', 'demo-s02'],
  },
  {
    uid: 'demo-p2',
    email: 'parent2@demo.test',
    fullName: 'Ελευθερία Γεωργίου',
    role: 'parent',
    phone: '6933000002',
    children: ['demo-s03'],
  },
  {
    uid: 'demo-p3',
    email: 'parent3@demo.test',
    fullName: 'Βασίλης Δημητρίου',
    role: 'parent',
    phone: '6933000003',
    children: ['demo-s04', 'demo-s05'],
  },
  {
    uid: 'demo-p4',
    email: 'parent4@demo.test',
    fullName: 'Αναστασία Καραγιάννη',
    role: 'parent',
    phone: '6933000004',
    children: ['demo-s06'],
  },
  {
    uid: 'demo-p5',
    email: 'parent5@demo.test',
    fullName: 'Χρήστος Λαμπρόπουλος',
    role: 'parent',
    phone: '6933000005',
    children: ['demo-s07'],
  },
];

const subjects = [
  { id: 'math', name: 'Μαθηματικά' },
  { id: 'physics', name: 'Φυσική' },
  { id: 'chemistry', name: 'Χημεία' },
];

interface ClassSeed {
  id: string;
  name: string;
  subjectId: string;
  room: string;
  teacherIds: string[];
  studentIds: string[];
  schedule: { day: number; start: string; end: string }[];
  enrollmentMode: 'open' | 'code' | 'closed';
  enrollmentCode?: string;
}

const sid = (n: number) => `demo-s${pad(n)}`;
const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => sid(from + i));

const classes: ClassSeed[] = [
  {
    id: 'demo-c1',
    name: 'Μαθηματικά Β΄ Λυκείου',
    subjectId: 'math',
    room: 'Αίθουσα 1',
    enrollmentMode: 'open',
    teacherIds: ['demo-t1'],
    studentIds: range(1, 10),
    schedule: [
      { day: 1, start: '17:00', end: '18:30' },
      { day: 3, start: '17:00', end: '18:30' },
    ],
  },
  {
    id: 'demo-c2',
    name: 'Φυσική Β΄ Λυκείου',
    subjectId: 'physics',
    room: 'Αίθουσα 2',
    enrollmentMode: 'open',
    teacherIds: ['demo-t2'],
    studentIds: range(1, 6),
    schedule: [
      { day: 2, start: '18:00', end: '19:30' },
      { day: 4, start: '18:00', end: '19:30' },
    ],
  },
  {
    id: 'demo-c3',
    name: 'Χημεία Β΄ Λυκείου',
    subjectId: 'chemistry',
    room: 'Εργαστήριο',
    enrollmentMode: 'code',
    enrollmentCode: 'XHM2026',
    teacherIds: ['demo-t2', 'demo-t1'],
    studentIds: range(5, 10),
    schedule: [{ day: 5, start: '17:00', end: '18:30' }],
  },
];

const nameOf = new Map<string, string>(
  [admin, ...teachers, ...students, ...parents].map((p) => [p.uid, p.fullName]),
);
const parentsOfStudent = (studentId: string) =>
  parents
    .filter((p) => p.children.includes(studentId))
    .map((p) => ({ id: p.uid, fullName: p.fullName }));

// ------------------------------------------------------------------ εκτέλεση

async function confirmProd(): Promise<void> {
  if (!isProd || skipConfirm) return;
  console.warn(
    `\n⚠️  Πρόκειται να γράψεις DEMO δεδομένα στο ΠΡΑΓΜΑΤΙΚΟ project "${projectId}".\n` +
      `   Θα δημιουργηθούν λογαριασμοί με γνωστό κωδικό (${DEMO_PASSWORD}) — διέγραψέ τους πριν από πραγματική χρήση.\n`,
  );
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question(`Γράψε το id του project (${projectId}) για επιβεβαίωση: `);
  rl.close();
  if (answer.trim() !== projectId) {
    console.error('Ακυρώθηκε.');
    process.exit(1);
  }
}

async function upsertAuthUser(
  auth: Auth,
  person: Person,
  claims: Record<string, unknown>,
): Promise<void> {
  const props = {
    uid: person.uid,
    email: person.email,
    password: DEMO_PASSWORD,
    displayName: person.fullName,
    emailVerified: true,
    disabled: false,
  };
  try {
    await auth.getUser(person.uid);
    await auth.updateUser(person.uid, props);
  } catch (error) {
    if ((error as { code?: string }).code !== 'auth/user-not-found') throw error;
    await auth.createUser(props);
  }
  await auth.setCustomUserClaims(person.uid, claims);
}

async function seedUsers(auth: Auth, db: Firestore, schoolId: string): Promise<void> {
  const writer = db.bulkWriter();
  const now = Timestamp.now();

  const people: { person: Person; childIds: string[]; parentIds: string[] }[] = [
    { person: admin, childIds: [], parentIds: [] },
    ...teachers.map((person) => ({ person, childIds: [], parentIds: [] })),
    ...students.map((person) => ({
      person,
      childIds: [],
      parentIds: parentsOfStudent(person.uid).map((p) => p.id),
    })),
    ...parents.map((person) => ({ person, childIds: person.children, parentIds: [] })),
  ];

  for (const { person, childIds, parentIds } of people) {
    const claims =
      person.role === 'parent'
        ? { role: 'parent', schoolId, children: childIds }
        : { role: person.role, schoolId };
    await upsertAuthUser(auth, person, claims);
    void writer.set(db.doc(schoolPath(schoolId, `users/${person.uid}`)), {
      role: person.role,
      fullName: person.fullName,
      email: person.email,
      phone: person.phone || null,
      avatarUrl: null,
      childIds,
      parentIds,
      active: true,
      mustChangePassword: false,
      createdAt: now,
    });
  }
  await writer.close();
}

async function seedSchool(db: Firestore, schoolId: string): Promise<number> {
  const writer = db.bulkWriter();
  let docs = 0;
  const set = (path: string, data: Record<string, unknown>) => {
    docs++;
    void writer.set(db.doc(schoolPath(schoolId, path)), data);
  };

  set('settings/school', {
    name: 'Φροντιστήριο Δοκιμής',
    address: 'Λεωφ. Αλεξάνδρας 100, Αθήνα 115 21',
    phone: '210 1234567',
    email: 'info@frontistirio.example',
    hours: ['Δευτέρα–Παρασκευή: 16:00–21:00', 'Σάββατο: 10:00–14:00', 'Κυριακή: κλειστά'],
    mapUrl: 'https://www.google.com/maps/search/?api=1&query=Λεωφ.+Αλεξάνδρας+100+Αθήνα',
  });
  for (const s of subjects) set(`subjects/${s.id}`, { name: s.name });

  for (const cls of classes) {
    set(`classes/${cls.id}`, {
      name: cls.name,
      subjectId: cls.subjectId,
      schoolYear: '2026-2027',
      room: cls.room,
      teacherIds: cls.teacherIds,
      studentIds: cls.studentIds,
      schedule: cls.schedule,
      enrollmentMode: cls.enrollmentMode,
    });
    if (cls.enrollmentCode) set(`classSecrets/${cls.id}`, { enrollmentCode: cls.enrollmentCode });
    for (const studentId of cls.studentIds) {
      set(`classes/${cls.id}/roster/${studentId}`, {
        fullName: nameOf.get(studentId),
        avatarUrl: null,
        parents: parentsOfStudent(studentId),
      });
    }
    seedSyllabus(cls, set);
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  for (const cls of classes) {
    docs += seedSessionsAndAttendance(cls, today, set);
    seedGrades(cls, today, set);
    seedHomework(cls, today, set);
    seedAssignments(cls, today, set);
  }
  seedConversations(set);
  seedAnnouncements(today, set);

  await writer.close();
  return docs;
}

type SetDoc = (path: string, data: Record<string, unknown>) => void;

/** Διαδρομές Storage των demo παραδόσεων — ανεβαίνουν ως placeholder PDF (μόνο στον emulator). */
const placeholderFiles: string[] = [];

function seedSyllabus(cls: ClassSeed, set: SetDoc): void {
  const topics: Record<string, string[]> = {
    math: [
      'Συναρτήσεις',
      'Όρια',
      'Συνέχεια',
      'Παράγωγοι',
      'Εφαρμογές παραγώγων',
      'Ολοκληρώματα',
      'Εμβαδά',
      'Επανάληψη',
    ],
    physics: [
      'Κινηματική',
      'Νόμοι Newton',
      'Έργο–Ενέργεια',
      'Ορμή',
      'Κρούσεις',
      'Ταλαντώσεις',
      'Κύματα',
      'Επανάληψη',
    ],
    chemistry: [
      'Δομή ατόμου',
      'Περιοδικός πίνακας',
      'Χημικοί δεσμοί',
      'Στοιχειομετρία',
      'Διαλύματα',
      'Οξέα–Βάσεις',
      'Χημική ισορροπία',
      'Επανάληψη',
    ],
  };
  const items = topics[cls.subjectId] ?? [];
  const base = new Date();
  base.setDate(base.getDate() - 28);
  items.forEach((title, i) => {
    const status = i < 3 ? 'completed' : i === 3 ? 'inProgress' : 'notStarted';
    set(`classes/${cls.id}/syllabusItems/item${pad(i + 1)}`, {
      title,
      position: i + 1,
      status,
      startedAt: status === 'notStarted' ? null : Timestamp.fromDate(addDays(base, i * 7 - 7)),
      completedAt: status === 'completed' ? Timestamp.fromDate(addDays(base, i * 7)) : null,
    });
  });
}

/** Sessions των τελευταίων 4 εβδομάδων (εκτός από σήμερα, ώστε να δοκιμάζεται η λήψη παρουσιών). */
function seedSessionsAndAttendance(cls: ClassSeed, today: Date, set: SetDoc): number {
  let count = 0;
  for (let offset = 28; offset >= 1; offset--) {
    const day = addDays(today, -offset);
    for (const slot of cls.schedule.filter((s) => s.day === isoWeekday(day))) {
      const date = ymd(day);
      const sessionId = `${cls.id}_${date}_${slot.start.replace(':', '')}`;
      set(`sessions/${sessionId}`, {
        classId: cls.id,
        date,
        start: slot.start,
        end: slot.end,
        topic: null,
        createdBy: cls.teacherIds[0],
        createdAt: Timestamp.fromDate(at(day, slot.start)),
      });
      count++;
      for (const studentId of cls.studentIds) {
        const r = rand();
        const status = r < 0.8 ? 'present' : r < 0.88 ? 'late' : r < 0.96 ? 'absent' : 'excused';
        set(`attendance/${sessionId}_${studentId}`, {
          classId: cls.id,
          sessionId,
          studentId,
          date,
          status,
          note: status === 'excused' ? 'Δικαιολογημένη απουσία (γονέας)' : null,
          markedBy: cls.teacherIds[0],
          markedAt: Timestamp.fromDate(at(day, slot.end)),
        });
        count++;
      }
    }
  }
  return count;
}

function seedGrades(cls: ClassSeed, today: Date, set: SetDoc): void {
  const tests = [
    { title: 'Διαγώνισμα 1', daysAgo: 21 },
    { title: 'Τεστ κεφαλαίου', daysAgo: 12 },
    { title: 'Διαγώνισμα 2', daysAgo: 4 },
  ];
  for (const studentId of cls.studentIds) {
    const ability = 11 + rand() * 7; // 11–18 μέσος όρος ανά μαθητή
    tests.forEach((test, i) => {
      const score = Math.max(4, Math.min(20, Math.round((ability + (rand() - 0.5) * 5) * 2) / 2));
      const day = addDays(today, -test.daysAgo);
      const testId = `${cls.id}_test${i + 1}`;
      set(`grades/${testId}_${studentId}`, {
        classId: cls.id,
        testId,
        subjectId: cls.subjectId,
        studentId,
        title: test.title,
        score,
        date: ymd(day),
        comment: score >= 17 ? 'Εξαιρετική δουλειά!' : score < 10 ? 'Χρειάζεται επανάληψη.' : null,
        teacherId: cls.teacherIds[0],
        createdAt: Timestamp.fromDate(at(day, '20:00')),
      });
    });
  }
}

function seedHomework(cls: ClassSeed, today: Date, set: SetDoc): void {
  const teacherId = cls.teacherIds[0] as string;
  const items = [
    {
      n: 1,
      title: 'Ασκήσεις από το βιβλίο',
      due: -5,
      desc: 'Λύστε τις ασκήσεις 1–10 της σελίδας 45.',
    },
    {
      n: 2,
      title: 'Φυλλάδιο επανάληψης',
      due: 3,
      desc: 'Ολοκληρώστε το φυλλάδιο που μοιράστηκε στην τάξη.',
    },
  ];
  for (const hw of items) {
    const id = `${cls.id}_hw${hw.n}`;
    set(`homework/${id}`, {
      classId: cls.id,
      title: hw.title,
      description: hw.desc,
      dueAt: Timestamp.fromDate(at(addDays(today, hw.due), '18:00')),
      attachments: [],
      createdBy: teacherId,
      createdAt: Timestamp.fromDate(addDays(today, hw.due - 7)),
    });
    if (hw.n === 1) {
      for (const studentId of cls.studentIds) {
        if (rand() < 0.7) {
          set(`homeworkStatus/${id}_${studentId}`, {
            homeworkId: id,
            classId: cls.id,
            studentId,
            done: true,
            doneAt: Timestamp.fromDate(addDays(today, hw.due - 1)),
          });
        }
      }
    }
  }
}

function seedAssignments(cls: ClassSeed, today: Date, set: SetDoc): void {
  const teacherId = cls.teacherIds[0] as string;
  const upcomingId = `${cls.id}_as2`;
  set(`assignments/${upcomingId}`, {
    classId: cls.id,
    title: 'Εργασία: Εφαρμογές στην καθημερινότητα',
    description: 'Γράψτε μια σύντομη εργασία (1–2 σελίδες) και ανεβάστε την ως PDF ή φωτογραφία.',
    dueAt: Timestamp.fromDate(at(addDays(today, 6), '23:59')),
    attachments: [],
    createdBy: teacherId,
    createdAt: Timestamp.fromDate(addDays(today, -1)),
  });

  const pastId = `${cls.id}_as1`;
  set(`assignments/${pastId}`, {
    classId: cls.id,
    title: 'Εργασία: Περίληψη κεφαλαίου',
    description: 'Περίληψη του τελευταίου κεφαλαίου.',
    dueAt: Timestamp.fromDate(at(addDays(today, -8), '23:59')),
    attachments: [],
    createdBy: teacherId,
    createdAt: Timestamp.fromDate(addDays(today, -15)),
  });
  // Το path δείχνει πού θα ήταν το αρχείο· τα demo αρχεία δεν ανεβαίνουν στο Storage.
  cls.studentIds.slice(0, 4).forEach((studentId, i) => {
    const graded = i < 2;
    placeholderFiles.push(
      schoolPath(SCHOOL_A, `submissions/${cls.id}/${pastId}/${studentId}/ergasia.pdf`),
    );
    set(`submissions/${pastId}_${studentId}`, {
      assignmentId: pastId,
      classId: cls.id,
      studentId,
      files: [
        {
          path: schoolPath(SCHOOL_A, `submissions/${cls.id}/${pastId}/${studentId}/ergasia.pdf`),
          name: 'ergasia.pdf',
          size: 120_000,
          contentType: 'application/pdf',
        },
      ],
      submittedAt: Timestamp.fromDate(at(addDays(today, -9), '21:15')),
      score: graded ? 15 + i : null,
      feedback: graded ? 'Καλή δουλειά, πρόσεξε τη διατύπωση.' : null,
      gradedAt: graded ? Timestamp.fromDate(addDays(today, -6)) : null,
      gradedBy: graded ? cls.teacherIds[0] : null,
    });
  });
}

function seedConversations(set: SetDoc): void {
  const t1 = 'demo-t1';
  const minutesAgo = (m: number) => Timestamp.fromMillis(Date.now() - m * 60_000);
  const roleOf = new Map<string, string>(
    [admin, ...teachers, ...students, ...parents].map((p) => [p.uid, p.role]),
  );

  const conversation = (
    id: string,
    type: 'direct' | 'broadcast',
    memberIds: string[],
    messages: { sender: string; body: string; ago: number }[],
    unread: Record<string, number>,
    extra: Record<string, unknown> = {},
  ) => {
    const last = messages[messages.length - 1] as (typeof messages)[number];
    // Στα direct όλοι οι συμμετέχοντες εμφανίζονται· στα broadcast μόνο οι καθηγητές (για τα ονόματα αποστολέων).
    const shown =
      type === 'direct' ? memberIds : memberIds.filter((m) => roleOf.get(m) === 'teacher');
    set(`conversations/${id}`, {
      type,
      memberIds,
      participants: Object.fromEntries(
        shown.map((m) => [m, { name: nameOf.get(m), role: roleOf.get(m) }]),
      ),
      title: null,
      classId: null,
      ...extra,
      lastMessage: { text: last.body, senderId: last.sender, at: minutesAgo(last.ago) },
      // Όσοι δεν έχουν αδιάβαστα θεωρείται ότι διάβασαν μέχρι το τελευταίο μήνυμα.
      lastReadAt: Object.fromEntries(
        memberIds.filter((m) => !unread[m]).map((m) => [m, minutesAgo(Math.max(0, last.ago - 1))]),
      ),
      unread: Object.fromEntries(memberIds.map((m) => [m, unread[m] ?? 0])),
      createdAt: minutesAgo(messages[0]?.ago ?? 0),
    });
    messages.forEach((m, i) => {
      set(`conversations/${id}/messages/m${pad(i + 1)}`, {
        silent: true, // το seed ορίζει ο ίδιος το lastMessage/unread· το trigger δεν πρέπει να τα ξαναμετρήσει
        senderId: m.sender,
        body: m.body,
        createdAt: minutesAgo(m.ago),
      });
    });
  };

  // Ο μαθητής έχει 1 αδιάβαστο μήνυμα από τον καθηγητή (για να φαίνεται το badge).
  conversation(
    'direct_demo-s01_demo-t1',
    'direct',
    ['demo-s01', t1],
    [
      { sender: 'demo-s01', body: 'Καλησπέρα κυρία, μπορώ να δω τη λύση της άσκησης 7;', ago: 300 },
      { sender: t1, body: 'Καλησπέρα Γιώργο! Θα την δούμε αύριο στο μάθημα.', ago: 280 },
      { sender: 'demo-s01', body: 'Ευχαριστώ πολύ!', ago: 270 },
      { sender: t1, body: 'Φέρε και το τετράδιο με τις προηγούμενες ασκήσεις.', ago: 20 },
    ],
    { 'demo-s01': 1 },
  );
  // Η μητέρα έγραψε τελευταία → ο καθηγητής έχει 1 αδιάβαστο.
  conversation(
    'direct_demo-p1_demo-t1',
    'direct',
    ['demo-p1', t1],
    [
      {
        sender: t1,
        body: 'Καλησπέρα, ο Γιώργος πήγε πολύ καλά στο τελευταίο διαγώνισμα.',
        ago: 600,
      },
      {
        sender: 'demo-p1',
        body: 'Σας ευχαριστούμε πολύ για την ενημέρωση! Θα μπορούσαμε να μιλήσουμε το Σάββατο;',
        ago: 90,
      },
    ],
    { [t1]: 1 },
  );
  // Μήνυμα προς όλο το τμήμα (μαθητές + γονείς των παιδιών του demo-c1).
  const c1 = classes[0] as ClassSeed;
  const c1Parents = [
    ...new Set(
      parents.filter((p) => p.children.some((c) => c1.studentIds.includes(c))).map((p) => p.uid),
    ),
  ];
  conversation(
    'broadcast_demo-c1',
    'broadcast',
    [...c1.teacherIds, ...c1.studentIds, ...c1Parents],
    [{ sender: t1, body: 'Την Τετάρτη θα γράψουμε σύντομο τεστ στα όρια. Καλή μελέτη!', ago: 120 }],
    Object.fromEntries([...c1.studentIds, ...c1Parents].map((m) => [m, 1])),
    { classId: 'demo-c1', title: c1.name },
  );
}

function seedAnnouncements(today: Date, set: SetDoc): void {
  const ts = (daysAgo: number) => Timestamp.fromDate(at(addDays(today, -daysAgo), '10:00'));
  set('announcements/demo-ann1', {
    authorId: 'demo-admin',
    authorName: admin.fullName,
    title: 'Καλώς ήρθατε στη νέα σχολική χρονιά',
    body: 'Σας ευχόμαστε καλή χρονιά! Το πρόγραμμα μαθημάτων είναι διαθέσιμο στην εφαρμογή.',
    audience: 'all',
    classId: null,
    role: null,
    pinned: true,
    createdAt: ts(14),
  });
  set('announcements/demo-ann2', {
    authorId: 'demo-t1',
    authorName: nameOf.get('demo-t1'),
    title: 'Τεστ Τετάρτης',
    body: 'Την Τετάρτη γράφουμε τεστ στα όρια. Φέρτε αριθμομηχανή.',
    audience: 'class',
    classId: 'demo-c1',
    role: null,
    pinned: false,
    createdAt: ts(2),
  });
  set('announcements/demo-ann3', {
    authorId: 'demo-admin',
    authorName: admin.fullName,
    title: 'Συνάντηση γονέων',
    body: 'Η συνάντηση γονέων θα γίνει το Σάββατο στις 11:00 στο φροντιστήριο.',
    audience: 'role',
    classId: null,
    role: 'parent',
    pinned: false,
    createdAt: ts(5),
  });
}

// ----------------------------------------------------------------- πλατφόρμα & σχολείο Β

interface SchoolMeta {
  id: string;
  name: string;
  slug: string;
  joinCode: string;
  accentColor: string;
  plan: 'free' | 'basic' | 'pro';
}

const SCHOOLS: SchoolMeta[] = [
  {
    id: SCHOOL_A,
    name: 'Φροντιστήριο Δοκιμής',
    slug: 'dokimi',
    joinCode: 'DEMO-2026',
    accentColor: '#1D3E8A',
    plan: 'pro',
  },
  {
    id: SCHOOL_B,
    name: 'Φροντιστήριο Άλφα',
    slug: 'alfa',
    joinCode: 'ALFA-2026',
    accentColor: '#8A3E1D',
    plan: 'basic',
  },
];

const superAdmin: Person = {
  uid: 'demo-super',
  email: 'superadmin@demo.test',
  fullName: 'Διαχειριστής Πλατφόρμας',
  role: 'admin',
  phone: '',
};

/** Εγγραφές σχολείων (schools/{id}), ευρετήρια κωδικών/slugs και ο super_admin της πλατφόρμας. */
async function seedPlatform(auth: Auth, db: Firestore): Promise<void> {
  const now = Timestamp.now();
  for (const school of SCHOOLS) {
    await db.doc(`schools/${school.id}`).set({
      name: school.name,
      slug: school.slug,
      joinCode: school.joinCode,
      logoUrl: null,
      accentColor: school.accentColor,
      plan: school.plan,
      status: 'active',
      createdAt: now,
    });
    // Ευρετήρια για αναζήτηση χωρίς σύνδεση (κωδικός → σχολείο)· διαβάζονται μόνο από functions.
    await db.doc(`schoolCodes/${school.joinCode}`).set({ schoolId: school.id });
    await db.doc(`slugs/${school.slug}`).set({ schoolId: school.id });
  }
  // Ο super_admin ΔΕΝ ανήκει σε σχολείο: claim χωρίς schoolId, κανένα προφίλ σε σχολείο.
  await upsertAuthUser(auth, { ...superAdmin }, { role: 'super_admin' });
  await db.doc('platform/stats').set({ schools: SCHOOLS.length, updatedAt: now });
}

/** Μικρό δεύτερο σχολείο: αποδεικνύει ότι τα δεδομένα δεν μπλέκονται (και χρησιμεύει στα tests απομόνωσης). */
async function seedSchoolB(auth: Auth, db: Firestore): Promise<number> {
  const people: (Person & { children?: string[]; parentIds?: string[] })[] = [
    {
      uid: 'demoB-admin',
      email: 'adminb@demo.test',
      fullName: 'Ελένη Διευθύντρια',
      role: 'admin',
      phone: '',
    },
    {
      uid: 'demoB-t1',
      email: 'teacherb1@demo.test',
      fullName: 'Πέτρος Καθηγητής',
      role: 'teacher',
      phone: '6944000001',
    },
    {
      uid: 'demoB-s1',
      email: 'studentb1@demo.test',
      fullName: 'Άννα Μαθήτρια',
      role: 'student',
      phone: '',
      parentIds: ['demoB-p1'],
    },
    {
      uid: 'demoB-s2',
      email: 'studentb2@demo.test',
      fullName: 'Βασίλης Μαθητής',
      role: 'student',
      phone: '',
    },
    {
      uid: 'demoB-p1',
      email: 'parentb1@demo.test',
      fullName: 'Μαρία Γονέας',
      role: 'parent',
      phone: '',
      children: ['demoB-s1'],
    },
  ];
  const now = Timestamp.now();
  const writer = db.bulkWriter();
  let docs = 0;
  const set = (path: string, data: Record<string, unknown>) => {
    docs += 1;
    void writer.set(db.doc(schoolPath(SCHOOL_B, path)), data);
  };

  for (const person of people) {
    const claims =
      person.role === 'parent'
        ? { role: 'parent', schoolId: SCHOOL_B, children: person.children ?? [] }
        : { role: person.role, schoolId: SCHOOL_B };
    await upsertAuthUser(auth, person, claims);
    set(`users/${person.uid}`, {
      role: person.role,
      fullName: person.fullName,
      email: person.email,
      phone: person.phone || null,
      avatarUrl: null,
      childIds: person.children ?? [],
      parentIds: person.parentIds ?? [],
      active: true,
      mustChangePassword: false,
      createdAt: now,
    });
  }
  set('settings/school', {
    name: 'Φροντιστήριο Άλφα',
    address: 'Οδός Δοκιμής 1, Θεσσαλονίκη',
    phone: '2310123456',
    email: 'info@alfa.example',
    hours: ['Δευ–Παρ: 16:00–21:00'],
  });
  set('subjects/math', { name: 'Μαθηματικά' });
  set('classes/b-c1', {
    name: 'Άλφα Μαθηματικά Γ΄ Λυκείου',
    subjectId: 'math',
    schoolYear: '2026-2027',
    room: 'Αίθουσα 1',
    teacherIds: ['demoB-t1'],
    studentIds: ['demoB-s1', 'demoB-s2'],
    schedule: [{ day: 2, start: '18:00', end: '19:30' }],
    enrollmentMode: 'closed',
  });
  set('classes/b-c1/roster/demoB-s1', {
    fullName: 'Άννα Μαθήτρια',
    avatarUrl: null,
    parents: [{ id: 'demoB-p1', fullName: 'Μαρία Γονέας' }],
  });
  set('classes/b-c1/roster/demoB-s2', {
    fullName: 'Βασίλης Μαθητής',
    avatarUrl: null,
    parents: [],
  });
  set('announcements/b-ann1', {
    authorId: 'demoB-admin',
    authorName: 'Ελένη Διευθύντρια',
    title: 'Καλώς ήρθατε στο Φροντιστήριο Άλφα',
    body: 'Το πρόγραμμα της χρονιάς είναι διαθέσιμο.',
    audience: 'all',
    classId: null,
    role: null,
    pinned: true,
    createdAt: now,
  });
  await writer.close();
  return docs;
}

/** Ελάχιστο έγκυρο PDF με μία γραμμή κειμένου, για να ανοίγουν τα demo αρχεία. */
const DEMO_PDF = Buffer.from(
  '%PDF-1.1\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n' +
    '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 144]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj\n' +
    '4 0 obj<</Length 42>>stream\nBT /F1 18 Tf 20 70 Td (Demo ergasia) Tj ET\nendstream endobj\n' +
    '5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF',
);

async function seedFiles(): Promise<number> {
  if (isProd) return 0; // στο πραγματικό project δεν ανεβάζουμε αρχεία
  const bucket = getStorage().bucket(`${projectId}.appspot.com`);
  await Promise.all(
    placeholderFiles.map((path) =>
      bucket.file(path).save(DEMO_PDF, { contentType: 'application/pdf' }),
    ),
  );
  return placeholderFiles.length;
}

async function main(): Promise<void> {
  await confirmProd();

  if (getApps().length === 0) {
    initializeApp(isProd ? { projectId, credential: applicationDefault() } : { projectId });
  }
  const auth = getAuth();
  const db = getFirestore();
  console.log(`Seeding project "${projectId}" (${isProd ? 'ΠΡΑΓΜΑΤΙΚΟ' : 'emulator'})…`);

  await seedPlatform(auth, db);
  await seedUsers(auth, db, SCHOOL_A);
  const docsA = await seedSchool(db, SCHOOL_A);
  const docsB = await seedSchoolB(auth, db);
  const docs = docsA + docsB;
  let files = 0;
  try {
    files = await seedFiles();
  } catch (error) {
    console.warn(
      '⚠️  Δεν ανέβηκαν τα demo αρχεία (τρέχει ο Storage emulator;):',
      (error as Error).message,
    );
  }

  console.log(
    `\n✅ Έτοιμο: 2 σχολεία, ${1 + teachers.length + students.length + parents.length + 5 + 1} λογαριασμοί, ${docs} έγγραφα, ${files} αρχεία.`,
  );
  console.log(`\nΚωδικός για ΟΛΟΥΣ: ${DEMO_PASSWORD}\n`);
  console.table(
    [admin, ...teachers, ...students.slice(0, 2), ...parents.slice(0, 2)].map((p) => ({
      ρόλος: p.role,
      email: p.email,
      όνομα: p.fullName,
    })),
  );
  console.log('Επίσης: student03…student10@demo.test, parent3…parent5@demo.test');
  console.log(
    'Σχολείο Β (Φροντιστήριο Άλφα): adminb@demo.test, teacherb1@demo.test, studentb1@demo.test, studentb2@demo.test, parentb1@demo.test',
  );
  console.log(
    'Ιδιοκτήτης πλατφόρμας: superadmin@demo.test (χωρίς σχολείο· χρησιμοποιεί το web panel)',
  );
  console.log('Κωδικοί σχολείων: DEMO-2026 (Φροντιστήριο Δοκιμής), ALFA-2026 (Φροντιστήριο Άλφα)');
  console.log(
    'Εγγραφή σε μαθήματα: demo-c1, demo-c2 ανοιχτά · demo-c3 (Χημεία) με κωδικό XHM2026.',
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
