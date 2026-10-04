import { FirebaseError } from 'firebase/app';

import { t } from '@/i18n';

/** Οι Cloud Functions επιστρέφουν ήδη ελληνικά μηνύματα για τα αναμενόμενα σφάλματα. */
export function adminErrorMessage(error: unknown): string {
  if (error instanceof FirebaseError) {
    if (error.code === 'functions/unavailable' || error.code === 'unavailable') {
      return t('authErrors.network');
    }
    const generic = ['functions/internal', 'functions/unknown', 'functions/deadline-exceeded'];
    if (error.code.startsWith('functions/') && !generic.includes(error.code)) return error.message;
    if (error.code === 'permission-denied') return t('states.errorMessage');
  }
  if (error instanceof Error && error.message === 'class-has-data') {
    return t('admin.classes.hasData');
  }
  return t('authErrors.unknown');
}
