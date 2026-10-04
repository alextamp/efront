# Φροντιστήριο — εφαρμογή για μαθητές, γονείς, καθηγητές και διαχειριστές

Expo (SDK 57) + Expo Router + TypeScript + Firebase (Auth, Firestore, Storage, Cloud Functions).
Όλα τα κείμενα του UI είναι στα ελληνικά και βρίσκονται στο `src/i18n/el.ts`.

> Κατάσταση: **Φάσεις 1–2** (setup, auth, role-based πλοήγηση· σχήμα Firestore, Security Rules, Cloud Functions, seed, tests).
> Backend, rules, seed και οδηγίες deploy: [firebase/README.md](firebase/README.md).

## Προαπαιτούμενα

- Node 20+ και npm
- Εφαρμογή **Expo Go** (iOS/Android) ή προσομοιωτής
- Λογαριασμός Firebase (Blaze plan θα χρειαστεί από τη Φάση 2 για Cloud Functions)

## Ρύθμιση Firebase

1. Firebase Console → **Add project**.
2. **Build → Authentication → Sign-in method** → ενεργοποίησε **Email/Password**.
3. **Build → Firestore Database → Create database** (production mode, περιοχή `eur3` ή `europe-west`).
4. **Project settings → Your apps → Web (`</>`)** → κάνε register και αντίγραψε το `firebaseConfig`.
5. Αντίγραψε το `.env.example` σε `.env` και συμπλήρωσε τις τιμές:

   ```bash
   cp .env.example .env
   ```

   Τα `EXPO_PUBLIC_*` είναι δημόσια αναγνωριστικά και δεν είναι μυστικά. Το `.env` δεν μπαίνει στο git.

### Firestore Rules

Τα πραγματικά rules είναι στο `firebase/firestore.rules` (deploy: βλ. [firebase/README.md](firebase/README.md)).
Αν δεν τα έχεις κάνει ακόμα deploy, μπορείς προσωρινά να χρησιμοποιήσεις μόνο το παρακάτω (Φάση 1):

Στο **Firestore → Rules** βάλε τα παρακάτω ώστε κάθε χρήστης να διαβάζει το δικό του προφίλ.
Αντικαθίστανται από τα πραγματικά rules στη Φάση 2.

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid} {
      allow read: if request.auth != null && request.auth.uid == uid;
      allow update: if request.auth != null && request.auth.uid == uid
        && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['mustChangePassword']);
    }
  }
}
```

### Δημιουργία δοκιμαστικών χρηστών

Για κάθε ρόλο που θέλεις να δοκιμάσεις:

1. **Authentication → Users → Add user** (email + κωδικός). Αντίγραψε το **User UID**.
2. **Firestore → Start collection `users`** → Document ID = το UID, με πεδία:

   | Πεδίο                | Τύπος   | Τιμή                                              |
   | -------------------- | ------- | ------------------------------------------------- |
   | `role`               | string  | `admin` / `teacher` / `student` / `parent`        |
   | `fullName`           | string  | π.χ. `Μαρία Παπαδοπούλου`                         |
   | `active`             | boolean | `true`                                            |
   | `mustChangePassword` | boolean | `false` (ή `true` για να δεις την αλλαγή κωδικού) |

## Εκτέλεση

```bash
npm install
npx expo start --clear
```

Σκάναρε το QR με το Expo Go. Στο iOS/Android simulator πάτα `i` / `a`.

## Εντολές

| Εντολή              | Περιγραφή            |
| ------------------- | -------------------- |
| `npm run typecheck` | TypeScript (strict)  |
| `npm run lint`      | ESLint (+ Prettier)  |
| `npm run format`    | Μορφοποίηση Prettier |
| `npx expo-doctor`   | Έλεγχος εξαρτήσεων   |

## Δομή

```
src/
  app/            Expo Router (routes): (auth), admin, teacher, student, parent
  components/     Button, Card, ListItem, Avatar, Badge, Screen, EmptyState/ErrorState/LoadingState, TextField
  features/       auth, profile, home (και οι επόμενες: attendance, grades, ...)
  lib/            firebase.ts, env.ts, queryClient.ts, date.ts
  theme/          colors, tokens, ThemeProvider (light/dark/system)
  i18n/           el.ts + typed t()
  types/          user.ts (zod schema + τύποι)
```

## Σημειώσεις

- Το `src/app/` (και όχι `app/`) είναι η σύμβαση του Expo Router σε αυτό το SDK.
- Το Firebase JS SDK δουλεύει σε Expo Go. Τα remote push notifications (Φάση 9) απαιτούν development build (EAS).
- Το `tsconfig.json` έχει alias `@firebase/auth` → RN typings, επειδή το `firebase/auth` δεν εξάγει τύπους για το `getReactNativePersistence`.
