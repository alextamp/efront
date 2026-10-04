import { FirebaseError } from 'firebase/app';

import { t } from '@/i18n';

/** Μετατρέπει σφάλματα του Firebase Auth σε φιλικά ελληνικά μηνύματα. */
export function authErrorMessage(error: unknown): string {
  if (!(error instanceof FirebaseError)) return t('authErrors.unknown');

  switch (error.code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-email':
      return t('authErrors.invalidCredentials');
    case 'auth/user-disabled':
      return t('authErrors.userDisabled');
    case 'auth/too-many-requests':
      return t('authErrors.tooManyRequests');
    case 'auth/network-request-failed':
      return t('authErrors.network');
    case 'auth/weak-password':
      return t('authErrors.weakPassword');
    case 'auth/requires-recent-login':
      return t('authErrors.requiresRecentLogin');
    default:
      return t('authErrors.unknown');
  }
}
