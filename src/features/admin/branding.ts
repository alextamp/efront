import { doc, updateDoc } from 'firebase/firestore';

import { db } from '@/lib/firebase';
import { requireSchoolId } from '@/lib/tenant';
import { pickLogo, uploadSchoolLogo } from '@/lib/upload';

/** Ενημερώνει το branding του σχολείου. Τα Rules επιτρέπουν στον admin ΜΟΝΟ logoUrl και accentColor. */
export async function saveBranding(changes: {
  accentColor?: string;
  logoUrl?: string | null;
}): Promise<void> {
  await updateDoc(doc(db, 'schools', requireSchoolId()), changes);
}

/** Διαλέγει και ανεβάζει νέο λογότυπο. Επιστρέφει τον σύνδεσμο ή null αν ο χρήστης ακύρωσε. */
export async function chooseAndUploadLogo(): Promise<string | null> {
  const file = await pickLogo();
  return file ? uploadSchoolLogo(file) : null;
}
