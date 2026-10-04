import { deleteDoc } from 'firebase/firestore';

import { tdoc } from '@/lib/tenant';

// Το token που καταχωρήθηκε σε αυτή τη συσκευή (null αν δεν έχει γίνει εγγραφή, π.χ. Expo Go).
let registeredToken: string | null = null;

export const setRegisteredToken = (token: string | null) => {
  registeredToken = token;
};

/**
 * Διαγράφει το token της συσκευής από τον χρήστη που αποσυνδέεται, ώστε να μη λαμβάνει πια
 * ειδοποιήσεις του (ένα κοινό τηλέφωνο δεν πρέπει να δείχνει μηνύματα του προηγούμενου χρήστη).
 * Αποτυχία (π.χ. χωρίς δίκτυο) δεν εμποδίζει την αποσύνδεση.
 */
export async function unregisterPushToken(uid: string): Promise<void> {
  const token = registeredToken;
  registeredToken = null;
  if (!token) return;
  try {
    await deleteDoc(tdoc('users', uid, 'pushTokens', token));
  } catch {
    // Ο server καθαρίζει τα ανενεργά tokens όταν ο Expo τα απορρίψει (DeviceNotRegistered).
  }
}
