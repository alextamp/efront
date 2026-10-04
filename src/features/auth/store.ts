import { create } from 'zustand';

import type { School } from '@/types/firestore';
import type { UserProfile } from '@/types/user';

export type BlockedReason =
  | 'noProfile'
  | 'inactive'
  | 'loadFailed'
  /** Ο λογαριασμός δεν ανήκει σε σχολείο (λείπει το claim schoolId). */
  | 'noSchool'
  /** Ιδιοκτήτης της πλατφόρμας: χρησιμοποιεί το web panel, όχι την εφαρμογή. */
  | 'superAdmin'
  /** Το σχολείο έχει ανασταλεί. */
  | 'suspended';

export type AuthState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'blocked'; reason: BlockedReason }
  | { status: 'mustChangePassword'; profile: UserProfile; school: School }
  | { status: 'ready'; profile: UserProfile; school: School };

export const useAuthStore = create<AuthState>(() => ({ status: 'loading' }));

export function useProfile(): UserProfile | null {
  return useAuthStore((s) =>
    s.status === 'ready' || s.status === 'mustChangePassword' ? s.profile : null,
  );
}

/** Το σχολείο του συνδεδεμένου χρήστη (όνομα, λογότυπο, χρώμα). */
export function useSchool(): School | null {
  return useAuthStore((s) =>
    s.status === 'ready' || s.status === 'mustChangePassword' ? s.school : null,
  );
}
