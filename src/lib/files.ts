import { MAX_FILE_BYTES } from './limits';

/** Τύποι αρχείων που δέχονται τα Storage Rules: εικόνες, PDF, DOC/DOCX. */
export const ALLOWED_DOCUMENT_TYPES = [
  'image/*',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
] as const;

export interface PickedFile {
  uri: string;
  name: string;
  /** Μέγεθος σε bytes (αν το γνωρίζει ο picker). */
  size: number | null;
  contentType: string;
}

export type FileProblem = 'type' | 'size';

/** Έλεγχος πριν το ανέβασμα — ίδιοι κανόνες με τα Storage Rules (10 MB, εικόνες/PDF/Word). */
export function validateFile(file: Pick<PickedFile, 'size' | 'contentType'>): FileProblem | null {
  const type = file.contentType.toLowerCase();
  const typeOk =
    type.startsWith('image/') ||
    ALLOWED_DOCUMENT_TYPES.some((allowed) => allowed !== 'image/*' && allowed === type);
  if (!typeOk) return 'type';
  if (file.size !== null && file.size > MAX_FILE_BYTES) return 'size';
  return null;
}

/** Ασφαλές όνομα για path του Storage: χωρίς "/" και ειδικούς χαρακτήρες, με σταθερό μήκος. */
export function safeFileName(name: string): string {
  const cleaned = name
    .normalize('NFC')
    .replace(/[\\/]/g, '_')
    .replace(/[^\p{L}\p{N}._ -]/gu, '_')
    .trim();
  return (cleaned || 'file').slice(-80);
}
