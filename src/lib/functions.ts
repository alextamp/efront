import { getApp } from 'firebase/app';
import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions';

import type { Role } from '@/types/user';

// Ίδια περιοχή με το setGlobalOptions στο firebase/functions/src/index.ts.
import { env } from './env';

const functions = getFunctions(getApp(), 'europe-west1');
if (env.emulatorHost) connectFunctionsEmulator(functions, env.emulatorHost, 5001);

export interface CreateUserInput {
  email: string;
  fullName: string;
  role: Role;
  phone?: string;
  tempPassword?: string;
}

export interface CreateUserResult {
  uid: string;
  /** Ο προσωρινός κωδικός εμφανίζεται μία μόνο φορά· ο admin τον δίνει στον χρήστη. */
  tempPassword: string;
}

export const createUser = httpsCallable<CreateUserInput, CreateUserResult>(functions, 'createUser');

export interface LinkParentStudentInput {
  parentId: string;
  studentId: string;
  link: boolean;
}

export const linkParentStudent = httpsCallable<LinkParentStudentInput, { childIds: string[] }>(
  functions,
  'linkParentStudent',
);

export interface UpdateUserInput {
  uid: string;
  fullName?: string;
  /** null = διαγραφή τηλεφώνου. */
  phone?: string | null;
  active?: boolean;
}

export const updateUser = httpsCallable<UpdateUserInput, { ok: boolean }>(functions, 'updateUser');

export const resetUserPassword = httpsCallable<{ uid: string }, { tempPassword: string }>(
  functions,
  'resetUserPassword',
);

export const enrollInClass = httpsCallable<{ classId: string; code?: string }, { classId: string }>(
  functions,
  'enrollInClass',
);

export const leaveClass = httpsCallable<{ classId: string }, { classId: string }>(
  functions,
  'leaveClass',
);

export const startConversation = httpsCallable<{ otherUserId: string }, { conversationId: string }>(
  functions,
  'startConversation',
);

export const sendClassBroadcast = httpsCallable<
  { classId: string; body: string },
  { conversationId: string; recipients: number }
>(functions, 'sendClassBroadcast');

export const notifyAbsences = httpsCallable<
  { classId: string; sessionId: string },
  { students: number; parents: number }
>(functions, 'notifyAbsences');
