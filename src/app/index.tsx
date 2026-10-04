import { Redirect } from 'expo-router';

import { useAuthStore } from '@/features/auth';

/** Σημείο εισόδου: στέλνει τον χρήστη στη σωστή περιοχή ανάλογα με την κατάσταση και τον ρόλο. */
export default function Index() {
  const state = useAuthStore();

  switch (state.status) {
    case 'loading':
      return null; // Το splash screen παραμένει ορατό μέχρι να λυθεί η κατάσταση.
    case 'signedOut':
      return <Redirect href="/login" />;
    case 'blocked':
      return <Redirect href="/blocked" />;
    case 'mustChangePassword':
      return <Redirect href="/change-password" />;
    case 'ready':
      return <Redirect href={`/${state.profile.role}`} />;
  }
}
