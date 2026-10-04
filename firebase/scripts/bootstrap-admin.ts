/**
 * Ορίζει έναν υπάρχοντα χρήστη του Firebase Auth ως admin (custom claim + users/{uid}).
 * Χρειάζεται μία φορά, για τον πρώτο admin, αφού όλοι οι υπόλοιποι δημιουργούνται από την εφαρμογή.
 *
 *   export GOOGLE_APPLICATION_CREDENTIALS=/path/to/serviceAccount.json
 *   npm run bootstrap-admin -- --project <id> --email <email> --name "Ονοματεπώνυμο"
 *
 * Αν ο λογαριασμός δεν υπάρχει στο Auth, δημιουργείται με προσωρινό κωδικό (--password).
 */
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

const args = process.argv.slice(2);
const arg = (name: string) => args.find((_, i) => args[i - 1] === `--${name}`);

const projectId = arg('project');
const email = arg('email');
const name = arg('name') ?? 'Διαχειριστής';
const password = arg('password');

if (!projectId || !email) {
  console.error(
    'Χρήση: npm run bootstrap-admin -- --project <id> --email <email> [--name "..."] [--password ...]',
  );
  process.exit(1);
}

async function main(): Promise<void> {
  initializeApp({ projectId, credential: applicationDefault() });
  const auth = getAuth();
  const db = getFirestore();

  let uid: string;
  try {
    uid = (await auth.getUserByEmail(email as string)).uid;
  } catch (error) {
    if ((error as { code?: string }).code !== 'auth/user-not-found') throw error;
    if (!password)
      throw new Error('Ο λογαριασμός δεν υπάρχει· δώσε --password για να δημιουργηθεί.');
    uid = (await auth.createUser({ email, password, displayName: name })).uid;
    console.log(`Δημιουργήθηκε λογαριασμός ${email}`);
  }

  await auth.setCustomUserClaims(uid, { role: 'admin' });
  await db.doc(`users/${uid}`).set(
    {
      role: 'admin',
      fullName: name,
      email,
      phone: null,
      avatarUrl: null,
      childIds: [],
      parentIds: [],
      active: true,
      mustChangePassword: false,
      createdAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );
  console.log(
    `✅ ${email} (uid ${uid}) είναι πλέον admin. Συνδέσου ξανά στην εφαρμογή για να ενημερωθεί το token.`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
