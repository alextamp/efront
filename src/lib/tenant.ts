import { collection, doc } from 'firebase/firestore';

import { db } from './firebase';

/**
 * Το σχολείο του συνδεδεμένου χρήστη. Ορίζεται από το AuthProvider αμέσως μετά τη σύνδεση
 * (από το claim `schoolId` του token) και καθαρίζεται στην αποσύνδεση. Ό,τι διαβάζει ή γράφει η
 * εφαρμογή περνά από τα tcollection/tdoc παρακάτω, άρα κανένα path δεν βγαίνει εκτός
 * schools/{schoolId}/… (και τα Security Rules το απαγορεύουν ούτως ή άλλως).
 */
let currentSchoolId: string | null = null;

export function setSchoolId(schoolId: string | null): void {
  currentSchoolId = schoolId;
}

export function requireSchoolId(): string {
  if (!currentSchoolId) throw new Error('Δεν έχει οριστεί σχολείο για τον τρέχοντα χρήστη.');
  return currentSchoolId;
}

/** schools/{schoolId}/{path} */
export const schoolPath = (path: string): string => `schools/${requireSchoolId()}/${path}`;

/** Σαν το collection(db, path, …) αλλά μέσα στο σχολείο του χρήστη. */
export const tcollection = (path: string, ...segments: string[]) =>
  collection(db, schoolPath(path), ...segments);

/** Σαν το doc(db, path, …) αλλά μέσα στο σχολείο του χρήστη. */
export const tdoc = (path: string, ...segments: string[]) => doc(db, schoolPath(path), ...segments);
