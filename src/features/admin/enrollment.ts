import type { RosterEntry } from '@/types/firestore';
import type { UserProfile } from '@/types/user';

export type RosterData = Omit<RosterEntry, 'id'>;

/** Τα στοιχεία που αντιγράφονται στο classes/{id}/roster/{studentId} για τους καθηγητές. */
export function buildRosterData(
  student: UserProfile,
  usersById: ReadonlyMap<string, UserProfile>,
): RosterData {
  const parents = student.parentIds
    .map((id) => usersById.get(id))
    .filter((parent): parent is UserProfile => parent !== undefined)
    .map((parent) => ({ id: parent.id, fullName: parent.fullName }));
  return { fullName: student.fullName, avatarUrl: student.avatarUrl ?? null, parents };
}

/** Ποιοι μαθητές προστέθηκαν/αφαιρέθηκαν από ένα τμήμα. */
export function diffEnrollment(prev: readonly string[], next: readonly string[]) {
  const before = new Set(prev);
  const after = new Set(next);
  return {
    added: next.filter((id) => !before.has(id)),
    removed: prev.filter((id) => !after.has(id)),
  };
}
