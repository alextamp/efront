import { useEffect, type ReactNode } from 'react';
import { getIdTokenResult, onAuthStateChanged, type User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';

import { auth, db } from '@/lib/firebase';
import { queryClient } from '@/lib/queryClient';
import { setSchoolId, tdoc } from '@/lib/tenant';
import { useBrandingStore } from '@/theme/branding';
import { schoolSchema, type School } from '@/types/firestore';
import { userProfileSchema, type UserProfile } from '@/types/user';
import { useAuthStore } from './store';

/**
 * Συγχρονίζει το Firebase Auth με το Zustand store.
 *  1. Το σχολείο του χρήστη προέρχεται από το claim `schoolId` του token (το ορίζει ο server).
 *  2. Για το σχολείο και το προφίλ του χρήστη ακούμε σε πραγματικό χρόνο, ώστε αλλαγές ρόλου,
 *     απενεργοποίηση, branding ή καθαρισμός του mustChangePassword να εφαρμόζονται αμέσως.
 *
 * Το role που χρησιμοποιείται εδώ είναι μόνο για πλοήγηση (UX)· η πραγματική εξουσιοδότηση
 * γίνεται στα Firestore Rules με βάση τα custom claims.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    const set = useAuthStore.setState;
    let unsubscribeData: (() => void) | undefined;
    let generation = 0;

    const stopData = () => {
      unsubscribeData?.();
      unsubscribeData = undefined;
    };

    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      stopData();
      const current = ++generation;

      if (!user) {
        // Καθαρίζουμε την cache ώστε ο επόμενος χρήστης να μην δει δεδομένα του προηγούμενου.
        queryClient.clear();
        setSchoolId(null);
        set({ status: 'signedOut' }, true);
        return;
      }

      set({ status: 'loading' }, true);
      void resolveClaims(user).then(({ role, schoolId }) => {
        if (current !== generation) return; // ο χρήστης άλλαξε στο μεταξύ

        if (role === 'super_admin') {
          setSchoolId(null);
          set({ status: 'blocked', reason: 'superAdmin' }, true);
          return;
        }
        if (!schoolId) {
          setSchoolId(null);
          set({ status: 'blocked', reason: 'noSchool' }, true);
          return;
        }

        setSchoolId(schoolId);
        let profile: UserProfile | null = null;
        let school: School | null = null;
        let failed = false;

        const publish = () => {
          if (failed) return set({ status: 'blocked', reason: 'loadFailed' }, true);
          if (profile === null || school === null) return; // περιμένουμε και τα δύο
          if (school.status !== 'active')
            return set({ status: 'blocked', reason: 'suspended' }, true);
          if (!profile.active) return set({ status: 'blocked', reason: 'inactive' }, true);
          set(
            profile.mustChangePassword
              ? { status: 'mustChangePassword', profile, school }
              : { status: 'ready', profile, school },
            true,
          );
        };

        const unsubscribeProfile = onSnapshot(
          tdoc('users', user.uid),
          (snapshot) => {
            const parsed = snapshot.exists() ? userProfileSchema.safeParse(snapshot.data()) : null;
            if (!parsed?.success) {
              set({ status: 'blocked', reason: 'noProfile' }, true);
              return;
            }
            profile = {
              ...parsed.data,
              id: user.uid,
              email: parsed.data.email || user.email || '',
            };
            // Αν το token δεν περιέχει τον ρόλο του προφίλ (π.χ. μόλις άλλαξε), ζητάμε νέο μία φορά.
            void syncClaims(user, profile.role);
            publish();
          },
          () => {
            failed = true;
            publish();
          },
        );

        const unsubscribeSchool = onSnapshot(
          doc(db, 'schools', schoolId),
          (snapshot) => {
            const parsed = snapshot.exists() ? schoolSchema.safeParse(snapshot.data()) : null;
            if (!parsed?.success) {
              set({ status: 'blocked', reason: 'noSchool' }, true);
              return;
            }
            school = { ...parsed.data, id: schoolId };
            useBrandingStore.getState().remember({
              name: school.name,
              accentColor: school.accentColor,
              logoUrl: school.logoUrl ?? null,
            });
            publish();
          },
          () => {
            failed = true;
            publish();
          },
        );

        unsubscribeData = () => {
          unsubscribeProfile();
          unsubscribeSchool();
        };
      });
    });

    return () => {
      stopData();
      unsubscribeAuth();
    };
  }, []);

  return <>{children}</>;
}

/** Ρόλος και σχολείο από το token. Αν λείπει το schoolId ζητάμε νέο token μία φορά (μόλις ορίστηκε). */
async function resolveClaims(
  user: User,
): Promise<{ role: string | null; schoolId: string | null }> {
  const read = async (force: boolean) => {
    const { claims } = await getIdTokenResult(user, force);
    return {
      role: typeof claims['role'] === 'string' ? claims['role'] : null,
      schoolId: typeof claims['schoolId'] === 'string' ? claims['schoolId'] : null,
    };
  };
  try {
    const first = await read(false);
    if (first.schoolId || first.role === 'super_admin') return first;
    return await read(true);
  } catch {
    return { role: null, schoolId: null };
  }
}

async function syncClaims(user: User, expectedRole: string): Promise<void> {
  try {
    const { claims } = await getIdTokenResult(user);
    if (claims['role'] !== expectedRole) await user.getIdToken(true);
  } catch {
    // Offline ή προσωρινό σφάλμα: θα ξαναδοκιμάσει στην επόμενη αλλαγή του προφίλ.
  }
}
