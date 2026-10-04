import { FirebaseError } from 'firebase/app';

import { t } from '@/i18n';

/** Τα μηνύματα των callable functions είναι ήδη ελληνικά (π.χ. "Λάθος κωδικός εγγραφής."). */
export function courseErrorMessage(error: unknown): string {
  if (error instanceof FirebaseError) {
    if (error.code === 'functions/unavailable' || error.code === 'unavailable') {
      return t('authErrors.network');
    }
    const generic = ['functions/internal', 'functions/unknown', 'functions/deadline-exceeded'];
    if (error.code.startsWith('functions/') && !generic.includes(error.code)) return error.message;
    if (error.code === 'permission-denied') return t('courses.notEnrolled');
  }
  return t('authErrors.unknown');
}
