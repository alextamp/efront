import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
} from 'firebase/auth';
import { updateDoc } from 'firebase/firestore';

import { auth } from '@/lib/firebase';
import { unregisterPushToken } from '@/features/notifications/pushToken';
import { tdoc } from '@/lib/tenant';

export async function signIn(email: string, password: string): Promise<void> {
  await signInWithEmailAndPassword(auth, email.trim(), password);
}

export async function signOutUser(): Promise<void> {
  // Πρώτα αφαιρούμε το push token της συσκευής, όσο ο χρήστης είναι ακόμα συνδεδεμένος.
  if (auth.currentUser) await unregisterPushToken(auth.currentUser.uid);
  await signOut(auth);
}

export async function requestPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

/**
 * Αλλαγή κωδικού στην πρώτη σύνδεση: επαναπιστοποίηση με τον προσωρινό κωδικό,
 * ορισμός νέου και καθαρισμός της σημαίας mustChangePassword.
 * (Τα Firestore Rules της Φάσης 2 θα επιτρέπουν στον χρήστη να αλλάξει μόνο αυτό το πεδίο.)
 */
export async function changeOwnPassword(
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const user = auth.currentUser;
  if (!user?.email) throw new Error('Δεν υπάρχει συνδεδεμένος χρήστης.');

  await reauthenticateWithCredential(
    user,
    EmailAuthProvider.credential(user.email, currentPassword),
  );
  await updatePassword(user, newPassword);
  await updateDoc(tdoc('users', user.uid), { mustChangePassword: false });
}
