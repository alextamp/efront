# AUDIT.md — Κατάσταση της εφαρμογής (STEP 0)

Ημερομηνία: 2026-10-04 · Έκδοση κώδικα: τοπικό working tree (βλ. §1.1)

> **Σημαντική διαφορά με την εντολή:** η εντολή μιλά για **Supabase/RLS/SQL migrations/Edge Functions**. Η εφαρμογή είναι χτισμένη σε **Firebase** (απόφασή σου από την αρχή, επιβεβαιωμένη και στην πολυ-ενοικιαστική σχεδίαση). Στο έγγραφο αυτό «RLS» = **Firestore/Storage Security Rules**, «migration» = **script μετάπτωσης δεδομένων + Rules**, «Edge Function» = **Cloud Function**. Η επιλογή αυτή έχει συνέπειες για τα Modules C/E (βλ. §6). Χρειάζομαι την απόφασή σου πριν τη Φάση 1.

Όλα τα παρακάτω προέρχονται από ανάγνωση του κώδικα και από τα αποτελέσματα των αυτόματων tests. Όπου κάτι **δεν** το έχω επαληθεύσει (π.χ. σε πραγματική συσκευή ή στο production project), το γράφω ρητά.

---

## 1. Τι υπάρχει σήμερα

### 1.1 Μέγεθος και κατάσταση repo
- ~19.500 γραμμές TypeScript (`src/` + `firebase/`), strict TS, ESLint + Prettier καθαρά.
- **Όλη η δουλειά είναι uncommitted.** Το git έχει ένα μόνο commit («Initial commit»)· 16 αλλαγμένα/νέα paths δεν έχουν αποθηκευτεί. Ένας χαλασμένος δίσκος ή λάθος `git clean` χάνει μήνες δουλειάς. → **Κρίσιμο, διορθώνεται πρώτο (5 λεπτά).**

### 1.2 Αρχιτεκτονική
- Expo SDK 57 + React Native 0.86 + Expo Router (`src/app`), TanStack Query, Zustand, react-hook-form + zod, `date-fns/el`.
- Firebase: Auth (email/password, custom claims `{role, schoolId, children?}`), Firestore, Storage, Cloud Functions v2 (Node 22, europe-west1), Expo Push.
- **Πολυ-ενοικίαση μέσα στο path:** όλα τα δεδομένα στο `schools/{schoolId}/…`· ένας `signedIn()` gate στα Rules συγκρίνει `token.schoolId` με το path. Το `super_admin` έχει μόνο πρόσβαση στο έγγραφο σχολείου και στο `platform/**`.
- Θέμα «Notebook» με branding ανά σχολείο (χρώμα με εγγυημένη αντίθεση ≥ 4,5:1, λογότυπο).
- Όλα τα κείμενα UI στο `src/i18n/el.ts` (547 γραμμές).

### 1.3 Λειτουργίες που δουλεύουν (σε emulator, όχι σε production)
Login/ρόλοι· διαχείριση χρηστών και τάξεων από admin· σύνδεση γονέα–παιδιών· μαθήματα με αυτο-εγγραφή (κωδικός)· πρόγραμμα· παρουσίες (batch αποθήκευση)· βαθμοί 0–20 + μέσος όρος· ασκήσεις/εργασίες με αρχεία· υλη· μηνύματα realtime + class broadcast· ανακοινώσεις· push (Expo)· υπενθύμιση προθεσμιών (scheduled)· branding σχολείου.

### 1.4 Tests
- **485 αυτόματα tests, όλα πράσινα** στο τελευταίο run: 93 unit, 285 Rules (ένα `isolation.test.ts` ελέγχει *κάθε* collection × 5 εισβολείς × read/list/create/update/delete, και Storage), 29 Cloud Functions e2e, 68 seed e2e (πραγματικά logins), 10 push e2e (mock Expo server).
- Δεν υπάρχουν: UI/component tests, E2E σε συσκευή (Maestro), CI.

---

## 2. Ασφάλεια

### 2.1 Δυνατά σημεία (επαληθευμένα με tests)
- Καμία πρόσβαση εκτός `schools/{id}` ή `platform` (static test απαγορεύει `{document=**}`).
- Cross-school: αναγνώσεις, λίστες, εγγραφές, διαγραφές από άλλο σχολείο αποτυγχάνουν σε **όλες** τις collections· το ίδιο ισχύει και για Storage.
- Server-only collections (`enrollmentAttempts`) χωρίς κανόνα → κλειστές.
- Λογαριασμοί/ρόλοι/claims δημιουργούνται μόνο από Cloud Functions (όχι από τον client). Throttle εγγραφής μαθημάτων (5 αποτυχίες/15 λεπτά).

### 2.2 Κενά (ταξινομημένα)

| # | Κενό | Σοβαρότητα |
|---|------|-----------|
| S1 | **Τίποτα δεν έχει γίνει deploy στο πραγματικό project** (`efront-9cbc7`). Τα Rules που τρέχουν εκεί είναι τα παλιά, *χωρίς πολυ-ενοικίαση*. Ο παλιός admin δεν έχει school/claims. | **Κρίσιμο πριν από οποιονδήποτε πραγματικό χρήστη** |
| S2 | **Δεν υπάρχει audit log** (αλλαγές βαθμών, διαγραφές, πληρωμές, αλλαγές ρόλων). Οι βαθμοί ενημερώνονται/διαγράφονται απευθείας από τον client χωρίς ίχνος. | Υψηλό |
| S3 | **Δεν υπάρχει 2FA** για admins. | Υψηλό (δεδομένα ανηλίκων) |
| S4 | **Δεν υπάρχει App Check** → οποιοσδήποτε με το (δημόσιο) API key μπορεί να χτυπά Auth/Firestore από script. | Μεσαίο–Υψηλό |
| S5 | **Rate limiting** μόνο στην εγγραφή μαθήματος. Login/reset password βασίζονται στις εγγενείς προστασίες του Firebase Auth· δεν υπάρχει δική μας πολιτική/ειδοποίηση. | Μεσαίο |
| S6 | Rules με πολλά `get()` ανά αίτημα (ρόλοι/ρόστερ). Υπάρχει όριο 10 `get()` ανά αίτημα και **κάθε `get()` χρεώνεται ως ανάγνωση**. Δεν έχω μετρήσει κόστος/όριο στα πιο βαριά queries. | Μεσαίο (κόστος/απόδοση) |
| S7 | **Καμία διαχείριση κύκλου ζωής δεδομένων ανηλίκων (GDPR):** δεν υπάρχει εξαγωγή δεδομένων σχολείου, διαγραφή σχολείου, διαγραφή λογαριασμού από την εφαρμογή, ρυθμίσεις retention, σύνδεσμος privacy policy. (Προγραμματισμένα στη Φάση 4 του προηγούμενου roadmap.) | **Υψηλό — μπλοκάρει store submission** |
| S8 | **Περιοχή δεδομένων (EU) δεν έχει επαληθευτεί** για Firestore/Storage στο `efront-9cbc7`· οι Functions είναι europe-west1. Η τοποθεσία Firestore *δεν αλλάζει* μετά τη δημιουργία. | Υψηλό (αν δεν είναι EU, χρειάζεται νέο project) |
| S9 | **Backups:** δεν έχει ρυθμιστεί scheduled export/PITR, ούτε δοκιμή επαναφοράς. | Υψηλό |
| S10 | Ορφανά αρχεία στο Storage (παλιά logos, αρχεία διαγραμμένων εργασιών). | Χαμηλό |
| S11 | Το `.env` (δημόσιο web API key) είναι στο `.gitignore` — OK. Μυστικά (service accounts, κλειδιά πληρωμών) δεν υπάρχουν στο repo· θα μπουν σε Functions secrets. | Χαμηλό |

---

## 3. Απόδοση και offline

- **P1 — Offline παρουσιών δεν δουλεύει με τον τρόπο που το απαιτείς.** Το Firestore JS SDK σε React Native **δεν έχει persistent cache (IndexedDB)**: μόνο μνήμη. Ένα `batch.commit()` χωρίς δίκτυο μένει στην ουρά *μόνο όσο ζει η εφαρμογή*· αν ο καθηγητής την κλείσει, **χάνεται**. Σήμερα το `commit()` απλώς περιμένει/αποτυγχάνει. Χρειάζεται δική μας ουρά (AsyncStorage/SQLite) με retry και ένδειξη «εκκρεμεί συγχρονισμός». Η ανάγνωση πρόσφατων δεδομένων offline απαιτεί persisted TanStack Query cache.
- **P2 — Cold start < 2 s δεν έχει μετρηθεί** (ούτε σε mid-range Android). Φορτώνουμε 2 οικογένειες γραμματοσειρών + splash gate πριν το πρώτο render.
- **P3 — Λίστες:** 5 αρχεία χρησιμοποιούν `FlatList`, 2 `ScrollView`. Δεν έχω ελέγξει συστηματικά μεγάλες λίστες (150+ μαθητές) ούτε `getItemLayout`/`keyExtractor`/memoization.
- **P4 — Aggregations στον client:** μέσοι όροι, σύνοψη παρουσιών, στατιστικά διαβάζουν πολλά έγγραφα και τα συνθέτουν στη συσκευή. Δουλεύει για μία τάξη, **δεν κλιμακώνεται** για «Owner dashboard»/at-risk (βλ. §6).
- **P5 — Εικόνες:** συμπίεση logo ≤ 1 MB υπάρχει· δεν υπάρχει image cache (`expo-image`) ούτε συμπίεση για φωτογραφίες εργασιών (μόνο όριο 10 MB).
- **P6 — Indexes:** υπάρχουν στο `firestore.indexes.json` για τα τρέχοντα queries· κάθε νέο module θα χρειαστεί νέα και χωρίς έλεγχο στο production θα εμφανίζονται σφάλματα.

---

## 4. Ποιότητα κώδικα
- Strict TS· **0 `any`/`@ts-ignore`**· 2 `eslint-disable` (λόγος τεκμηριωμένος: `exhaustive-deps` και lazy `require` για Expo Go).
- Feature-based δομή (`features/*` με api/hooks/logic/screens), καθαρά `logic.ts` αρχεία με unit tests.
- Στο `src/` υπάρχουν ελληνικά strings εκτός i18n μόνο σε σχόλια και στον `localeCompare('el')`· **δεν εντόπισα UI string εκτός `el.ts`** (έλεγξα με grep· δεν έχω διαβάσει κάθε αρχείο).
- **Αδυναμίες:** (α) καμία κεντρική στρατηγική σφαλμάτων/logging· (β) το `useContacts` έχει καταστολή `exhaustive-deps` που αξίζει επανεξέταση· (γ) δεν υπάρχει design-system documentation/Storybook.

## 5. Προσβασιμότητα, UX, ποιότητα
- 66 χρήσεις `accessibilityLabel/Role` (καλή αρχή, όχι εξαντλητική κάλυψη).
- Αντίθεση χρωμάτων: **αυτοματοποιημένα εγγυημένη** για τα accent (tests). Δεν έχει ελεγχθεί για κάθε συνδυασμό κειμένου/φόντου των Notebook στοιχείων.
- Touch targets ≥ 44px: μόνο 15 σημεία ορίζουν `minHeight/hitSlop` → **πιθανώς ανεπαρκές, χρειάζεται έλεγχος κάθε `Pressable`**.
- Dynamic text size: δεν υπάρχει καμία χρήση `maxFontSizeMultiplier`/έλεγχος διάταξης με μεγάλα γράμματα (χρειάζεται δοκιμή με 200%).
- Loading/empty/error/pull-to-refresh: υπάρχουν στις λίστες· **κατάσταση «offline» δεν υπάρχει πουθενά** (δεν υπάρχει NetInfo).
- **Όλο το UI δεν έχει δοκιμαστεί οπτικά σε συσκευή από εμένα.** Το μόνο που έχει επαληθευτεί είναι typecheck, lint, bundles iOS/Android και `expo-doctor`.

## 6. Δομικός κίνδυνος: Firestore vs. τα Modules C και E
Το Supabase (Postgres) κάνει εύκολα joins/aggregations· το Firestore όχι.
- **C (οφειλές, δόσεις, εκπτώσεις αδελφών)** και **E (dashboard, at-risk, τάσεις ανά μήνα)** χρειάζονται συγκεντρωτικά ερωτήματα. Στο Firestore λύνονται με: προ-υπολογισμένα συγκεντρωτικά έγγραφα (ενημερώνονται από triggers) + scheduled functions, ή export σε BigQuery. Είναι εφικτό, αλλά **πιο σύνθετο, με πιο ακριβό κόστος σε reads** και αυστηρότερη πειθαρχία στο data model.
- Η εναλλακτική (μετάβαση σε Supabase) θα σήμαινε επανεγγραφή Rules → RLS, Functions → Edge Functions, Auth, Storage, όλων των tests και των ~50% της εφαρμογής (**εκτίμηση: 3–5 εβδομάδες χωρίς νέα features**). Δεν τη συστήνω τώρα: ό,τι έχουμε δουλεύει, είναι δοκιμασμένο, και το ρίσκο δεν δικαιολογείται πριν υπάρξουν πελάτες. Την αναφέρω γιατί η εντολή την υποθέτει.

## 7. Λειτουργικά κενά ως προς την εντολή (σύνοψη)
Δεν υπάρχουν: offline, weekly digest, quiet hours, πληρωμές/δόσεις/myDATA, ωρολόγιο πρόγραμμα με conflict detection, owner dashboard/at-risk, Πανελλαδικές/μόρια/PDF, CSV import, leads, web panel, super-admin εργαλεία, Sentry, analytics, CI/CD (EAS Build/Update), E2E Maestro, staging/dev περιβάλλοντα. Αναλυτικά στο `ROADMAP.md`.

## 8. Top-10 προτεραιότητες πριν γραφτεί νέο feature
1. **Commit/push** όλου του κώδικα (σε ιδιωτικό remote).
2. Απόφαση πλατφόρμας (Firebase vs Supabase) — βλ. §6.
3. Δημιουργία **staging project** και deploy εκεί των Rules/Functions/indexes· έλεγχος περιοχής EU (S8).
4. Κατασκευή **offline ουράς παρουσιών** + persisted query cache + NetInfo/banner (P1).
5. **Audit log** (Functions-only collection) για βαθμούς/διαγραφές/ρόλους (S2).
6. **App Check** + 2FA admin (S3, S4).
7. **Backups** + δοκιμή επαναφοράς (S9).
8. Sentry + EAS Build/Update + CI που τρέχει lint/tsc/tests (δύο υπηρεσίες τρίτων: χρειάζεται έγκρισή σου).
9. Έλεγχος a11y: touch targets, font scaling, screen reader (§5).
10. Μέτρηση cold start και λιστών σε πραγματική mid-range Android (P2, P3).
