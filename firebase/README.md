# Firebase backend

Firestore + Security Rules, Cloud Storage rules, Cloud Functions, seed και tests.
Οι κανόνες εξηγούνται αναλυτικά με σχόλια μέσα στο [firestore.rules](firestore.rules) και [storage.rules](storage.rules).

## Multi-tenancy (πολλά σχολεία, μία εφαρμογή)

Κάθε σχολείο είναι ένας «tenant». **Όλα τα δεδομένα του ζουν κάτω από `schools/{schoolId}/…`**
(το schoolId είναι μέρος του path, όχι πεδίο που μπορεί να ξεχαστεί), και το ίδιο ισχύει στο Cloud Storage.

- **Claims:** κάθε χρήστης έχει `role` και `schoolId` στο token (τα ορίζουν μόνο οι functions). Ο `super_admin`
  (ιδιοκτήτης της πλατφόρμας) έχει `role: 'super_admin'` χωρίς `schoolId`.
- **Rules:** μία συνάρτηση `signedIn()` απαιτεί `token.schoolId == schoolId` και περνούν από αυτήν **όλοι** οι κανόνες.
  Έξω από το `schools/{id}` υπάρχει μόνο το `platform` (μόνο για super_admin). Ο super_admin διαβάζει/γράφει
  το έγγραφο του σχολείου και το `platform`, **όχι** δεδομένα μαθητών/γονέων.
- **Functions:** το σχολείο προκύπτει πάντα από το claim του καλούντος, ποτέ από την είσοδο· όλη η πρόσβαση
  σε δεδομένα γίνεται μέσω `tenant(schoolId)` (`src/tenant.ts`), άρα κανένα path δεν βγαίνει εκτός σχολείου.
- **Έγγραφο σχολείου** `schools/{id}`: `name, slug, joinCode, logoUrl, accentColor, plan, status, createdAt`.
  Ευρετήρια για αναζήτηση χωρίς σύνδεση (μόνο για functions): `schoolCodes/{joinCode}`, `slugs/{slug}`.
- **Branding:** το `accentColor` (#RRGGBB) και το `logoUrl` του σχολείου φορτώνονται μετά τη σύνδεση. Το Notebook μένει, αλλάζουν μόνο τα «μελάνι» χρώματα, με αυτόματη διόρθωση ώστε κάθε ζεύγος κειμένου να έχει αντίθεση ≥ 4.5:1 (`src/theme/accent.ts`). Ο admin τα αλλάζει από την κάρτα «Εμφάνιση σχολείου» στο προφίλ του· τα Rules του επιτρέπουν μόνο αυτά τα δύο πεδία (λογότυπο ≤ 1 MB, μόνο εικόνα).
- **Λογαριασμοί:** το Firebase Auth έχει ενιαίο χώρο λογαριασμών, άρα το ίδιο email δεν μπορεί να ανήκει σε δύο σχολεία.
- **Tests απομόνωσης** (`firebase/tests/isolation.test.ts`): για κάθε collection και υπο-collection, χρήστες
  του άλλου σχολείου (admin, καθηγητής, μαθητής, γονέας, χωρίς σχολείο, super_admin) δεν διαβάζουν,
  λιστάρουν, δημιουργούν, αλλάζουν ή διαγράφουν· ο πίνακας ελέγχεται ότι καλύπτει όλα τα collections των Rules.

## Μοντέλο δεδομένων

Όλα τα παρακάτω collections βρίσκονται κάτω από `schools/{schoolId}/`.

| Collection                                | Περιεχόμενο                                                                                      | Id                             |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------ |
| `users/{uid}`                             | role, fullName, email, phone, childIds (γονείς), parentIds (μαθητές), active, mustChangePassword | Auth uid                       |
| `users/{uid}/pushTokens/{token}`          | Expo push token, platform                                                                        | token                          |
| `settings/school`                         | στοιχεία σχολείου                                                                                |                                |
| `subjects/{id}`                           | μαθήματα                                                                                         |                                |
| `classes/{id}`                            | name, subjectId, teacherIds, studentIds, schedule[{day,start,end}]                               |                                |
| `classSecrets/{classId}`                  | κωδικός εγγραφής μαθήματος (μόνο admin· ο έλεγχος γίνεται server-side)                           | classId                        |
| `classes/{id}/roster/{studentId}`         | όνομα μαθητή + γονείς (για καθηγητές)                                                            | studentId                      |
| `classes/{id}/syllabusItems/{id}`         | ύλη: title, position, status, startedAt, completedAt                                             |                                |
| `sessions/{id}`                           | μάθημα συγκεκριμένης ημέρας: classId, date, start, end                                           | `{classId}_{date}_{HHmm}`      |
| `attendance/{id}`                         | ανά μαθητή/συνεδρία: status present/absent/late/excused                                          | `{sessionId}_{studentId}`      |
| `grades/{id}`                             | score 0–20, testId, title, date, comment                                                         | `{testId}_{studentId}`         |
| `homework/{id}`, `assignments/{id}`       | classId, title, description, dueAt, attachments (έως 3)                                          |                                |
| `homeworkStatus/{id}`                     | done, doneAt ανά μαθητή                                                                          | `{homeworkId}_{studentId}`     |
| `submissions/{id}`                        | files, submittedAt, score, feedback, gradedAt                                                    | `{assignmentId}_{studentId}`   |
| `conversations/{id}` (+ `/messages/{id}`) | memberIds, type direct/broadcast, lastMessage, lastReadAt{uid}                                   | direct: `direct_{uidA}_{uidB}` |
| `announcements/{id}`                      | audience all/class/role, classId, role, pinned                                                   |                                |

Οι ημερολογιακές ημερομηνίες είναι strings `YYYY-MM-DD`· οι χρονικές στιγμές Timestamps.
Τα ντετερμινιστικά ids αποτρέπουν διπλότυπα (π.χ. δύο παρουσίες για τον ίδιο μαθητή στο ίδιο μάθημα).

## Δικαιώματα (σύνοψη)

Ο ρόλος είναι **custom claim** στο token (`role`), και οι γονείς έχουν και `children` (uid παιδιών).
Τα claims τα ορίζουν μόνο οι Cloud Functions, άρα ο χρήστης δεν μπορεί να τα αλλάξει.

| Δεδομένα               | admin                       | teacher (του τμήματος)        | student (εγγεγραμμένος)                  | parent (των παιδιών του)   |
| ---------------------- | --------------------------- | ----------------------------- | ---------------------------------------- | -------------------------- |
| users                  | όλα (εκτός ρόλου/συνδέσεων) | μόνο προφίλ καθηγητών         | μόνο το δικό του + καθηγητές             | παιδιά + καθηγητές         |
| classes                | CRUD                        | διαβάζει τα δικά του          | διαβάζει τα δικά του                     | διαβάζει των παιδιών       |
| roster                 | CRUD                        | διαβάζει                      | —                                        | —                          |
| syllabusItems          | CRUD                        | CRUD                          | διαβάζει                                 | διαβάζει                   |
| sessions               | CRUD                        | δημιουργεί/ενημερώνει         | διαβάζει                                 | διαβάζει                   |
| attendance             | CRUD                        | δημιουργεί/ενημερώνει         | διαβάζει τις δικές του                   | διαβάζει των παιδιών       |
| grades (0–20)          | CRUD                        | CRUD                          | διαβάζει τους δικούς του                 | διαβάζει των παιδιών       |
| homework/assignments   | CRUD                        | CRUD                          | διαβάζει                                 | διαβάζει                   |
| homeworkStatus         | διαγραφή                    | διαβάζει                      | γράφει μόνο τη δική του                  | διαβάζει των παιδιών       |
| submissions            | CRUD                        | διαβάζει + βαθμολογεί         | γράφει τη δική του μέχρι να βαθμολογηθεί | διαβάζει των παιδιών       |
| conversations/messages | —                           | μέλος: διαβάζει/στέλνει       | μέλος: διαβάζει/στέλνει                  | μέλος: διαβάζει/στέλνει    |
| announcements          | CRUD                        | δημιουργεί για δικό του τμήμα | διαβάζει (all/τμήμα/ρόλος)               | διαβάζει (all/τμήμα/ρόλος) |

Σημειώσεις σχεδιασμού:

- Ο admin **δεν** διαβάζει ιδιωτικές συνομιλίες (δεν είναι μέλος). Αν το θες, αλλάζει με μία γραμμή στους κανόνες.
- Οι συνομιλίες δημιουργούνται από Cloud Function (Φάση 8), ώστε να ελέγχεται ότι οι δύο πλευρές σχετίζονται μέσω τμήματος.
- Οι μαθητές δεν βλέπουν τους συμμαθητές τους (το roster είναι μόνο για καθηγητές/admin).
- Τα Firestore queries πρέπει να περιέχουν τα φίλτρα των κανόνων (π.χ. `where('studentId','==',uid)`). Βλ. `tests/seed.e2e.ts` για τα ακριβή queries.

## Cloud Functions (`functions/`, περιοχή `europe-west1`)

| Function            | Ποιος | Τι κάνει                                                                                   |
| ------------------- | ----- | ------------------------------------------------------------------------------------------ |
| `createUser`        | admin | Auth user + `users/{uid}` + claims· τυχαίος προσωρινός κωδικός, `mustChangePassword: true` |
| `linkParentStudent` | admin | σύνδεση/αποσύνδεση γονέα–μαθητή, ενημέρωση claim `children` και roster                     |

Έρχονται στις επόμενες φάσεις: ειδοποιήσεις push, δημιουργία συνομιλιών, υπενθυμίσεις προθεσμιών.

## Τοπική ανάπτυξη (emulators)

Απαιτούνται **Java 21** (`brew install openjdk@21`) και **Firebase CLI** (`npm i -g firebase-tools`).

```bash
export JAVA_HOME=/opt/homebrew/opt/openjdk@21 PATH=/opt/homebrew/opt/openjdk@21/bin:$PATH
npm run emulators        # Auth 9099, Firestore 8080, Functions 5001, Storage 9199, UI http://localhost:4000
npm run seed             # σε δεύτερο terminal: demo δεδομένα στον emulator
```

Τα δεδομένα του emulator αποθηκεύονται στο `firebase/emulator-data/` (εκτός git).

### Demo σχολεία και λογαριασμοί (κωδικός για όλους: `Demo#2026pass`)

- **Φροντιστήριο Δοκιμής** (`demo-school`, κωδικός `DEMO-2026`): τα παρακάτω.
- **Φροντιστήριο Άλφα** (`demo-school-b`, κωδικός `ALFA-2026`): `adminb@`, `teacherb1@`, `studentb1@`, `studentb2@`, `parentb1@demo.test`.
- **Ιδιοκτήτης πλατφόρμας:** `superadmin@demo.test` (δεν ανήκει σε σχολείο· προορίζεται για το web panel).

| Ρόλος   | Email                                                                            |
| ------- | -------------------------------------------------------------------------------- |
| admin   | `admin@demo.test`                                                                |
| teacher | `teacher1@demo.test` (Μαθηματικά, Χημεία), `teacher2@demo.test` (Φυσική, Χημεία) |
| student | `student01@demo.test` … `student10@demo.test`                                    |
| parent  | `parent1@demo.test` … `parent5@demo.test` (π.χ. parent1 → student01, student02)  |

Τμήματα: `demo-c1` Μαθηματικά (10 μαθητές, ανοιχτή εγγραφή), `demo-c2` Φυσική (6, ανοιχτή), `demo-c3` Χημεία (6, εγγραφή με κωδικό `XHM2026`).
Το σημερινό session δεν δημιουργείται από το seed, ώστε να δοκιμάζεται η λήψη παρουσιών.

## Tests

```bash
npm test                 # όλα (485 tests)
npm run test:caffeinated # το ίδιο με caffeinate: σε αδρανές Mac το macOS μπορεί να «παγώσει» τα tests για ~15 λεπτά
npm run test:unit        # 93 unit tests (… μηνύματα, ανακοινώσεις, δρομολόγηση ειδοποιήσεων, αρχεία)
npm run test:rules       # 285 tests: Firestore + Storage rules και απομόνωση σχολείων
npm run test:functions   # 23 tests: Cloud Functions στον emulator
npm run test:push        # 9 tests: push (mock Expo server), απουσίες, υπενθυμίσεις προθεσμίας
npm run test:seed        # 68 tests: seed + εγγραφές + παρουσίες + βαθμοί + homework + ύλη + εργασίες + μηνύματα + ανακοινώσεις ως πραγματικοί χρήστες
```

## Deploy στο πραγματικό project

```bash
firebase login
firebase use efront-9cbc7
firebase deploy --only firestore:rules,firestore:indexes,storage   # rules + indexes
firebase deploy --only functions                                    # απαιτεί Blaze plan
```

### Πρώτος admin στο πραγματικό project

Τα claims δεν μπορούν να οριστούν από την εφαρμογή· χρειάζεται μία φορά service account
(Firebase Console → Project settings → Service accounts → Generate new private key):

```bash
export GOOGLE_APPLICATION_CREDENTIALS=~/Downloads/serviceAccount.json
npm run bootstrap-admin -- --project efront-9cbc7 --email admin@efront.test --name "Διαχειριστής"
```

Ύστερα συνδέσου ξανά στην εφαρμογή. Προαιρετικά `npm run seed:prod -- --project efront-9cbc7`
για demo δεδομένα (ζητά επιβεβαίωση· δημιουργεί λογαριασμούς με γνωστό κωδικό — να διαγραφούν πριν από πραγματική χρήση).

## Ειδοποιήσεις push

- Η εφαρμογή αποθηκεύει το Expo push token στο `users/{uid}/pushTokens/{token}` μετά τη σύνδεση και το διαγράφει στην αποσύνδεση. Ο server στέλνει μέσω Expo Push Service και διαγράφει tokens που ο Expo δηλώνει ανενεργά (`DeviceNotRegistered`).
- Στον emulator **δεν** στέλνονται πραγματικά push (εκτός αν οριστεί `EXPO_PUSH_URL`, όπως κάνουν τα tests).
- Το remote push **δεν δουλεύει στο Expo Go του Android** (SDK 53+). Χρειάζεται development build:
  1. `npx eas-cli@latest login` και `npx eas-cli@latest init` (γράφει το `extra.eas.projectId` στο `app.json`),
  2. `npx eas-cli@latest build --profile development --platform android` (ή `ios`),
  3. Android: ρύθμιση FCM credentials (`eas credentials`)· iOS: Apple Developer account.
- Στο deploy των functions, οι Firestore triggers πρέπει να είναι στην ίδια περιοχή με τη βάση.
