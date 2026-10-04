import type { RulesTestContext } from '@firebase/rules-unit-testing';
import { collection as fbCollection, doc as fbDoc, type Firestore } from 'firebase/firestore';
import { ref as fbRef, type FirebaseStorage } from 'firebase/storage';
import { getFirestore as getAdminFirestore } from 'firebase-admin/firestore';

// Οι contexts του @firebase/rules-unit-testing επιστρέφουν compat instances, ενώ τα e2e tests
// χρησιμοποιούν το modular SDK· δεχόμαστε και τα δύο (τα compat δουλεύουν με τα modular functions).
type Db = Firestore | ReturnType<RulesTestContext['firestore']>;
type Storage = FirebaseStorage | ReturnType<RulesTestContext['storage']>;

/** Τα δύο σχολεία των tests απομόνωσης. Οι υπόλοιπες δοκιμές τρέχουν στο σχολείο Α. */
export const SCHOOL_A = 'schoolA';
export const SCHOOL_B = 'schoolB';

/** Όλα τα collections που ανήκουν σε σχολείο (ζουν κάτω από schools/{schoolId}/…). */
export const TENANT_COLLECTIONS = [
  'users',
  'settings',
  'subjects',
  'classes',
  'classSecrets',
  'enrollmentAttempts',
  'sessions',
  'attendance',
  'grades',
  'homework',
  'homeworkStatus',
  'assignments',
  'submissions',
  'conversations',
  'announcements',
] as const;

/** Collections που τα διαχειρίζεται μόνο ο server: ΔΕΝ έχουν κανόνα, άρα είναι κλειστά για όλους. */
export const SERVER_ONLY_COLLECTIONS = ['enrollmentAttempts'] as const;

/** Οι ρίζες των διαδρομών Storage ενός σχολείου. */
export const TENANT_STORAGE_ROOTS = ['avatars', 'attachments', 'submissions', 'branding'] as const;

const collectionSet = new Set<string>(TENANT_COLLECTIONS);
const storageSet = new Set<string>(TENANT_STORAGE_ROOTS);

/** Προσθέτει schools/{schoolId}/ μπροστά από διαδρομές που ανήκουν σε σχολείο. */
export function scopePath(path: string, schoolId: string): string {
  const root = path.split('/')[0] ?? '';
  return collectionSet.has(root) ? `schools/${schoolId}/${path}` : path;
}

export function scopeStoragePath(path: string, schoolId: string): string {
  const root = path.split('/')[0] ?? '';
  return storageSet.has(root) ? `schools/${schoolId}/${path}` : path;
}

/** `doc`/`collection`/`ref` που δουλεύουν μέσα σε ένα σχολείο, με την ίδια σύνταξη με το Firebase SDK. */
export function inSchool(schoolId: string) {
  return {
    doc: (db: Db, path: string, ...rest: string[]) =>
      fbDoc(db as Firestore, scopePath(path, schoolId), ...rest),
    collection: (db: Db, path: string, ...rest: string[]) =>
      fbCollection(db as Firestore, scopePath(path, schoolId), ...rest),
    ref: (storage: Storage, path: string) =>
      fbRef(storage as FirebaseStorage, scopeStoragePath(path, schoolId)),
  };
}

export const { doc, collection, ref } = inSchool(SCHOOL_A);

/** Admin SDK: `db.doc('classes/c1')` γράφει στο σχολείο που ορίζεται (προεπιλογή: Α). */
export function tenantDb(schoolId: string = SCHOOL_A) {
  const raw = getAdminFirestore();
  return {
    raw,
    doc: (path: string) => raw.doc(scopePath(path, schoolId)),
    collection: (path: string) => raw.collection(scopePath(path, schoolId)),
    batch: () => raw.batch(),
  };
}
