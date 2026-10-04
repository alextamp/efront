import { t } from '@/i18n';
import type { Announcement } from '@/types/firestore';
import type { Role } from '@/types/user';

/** Καρφιτσωμένες πρώτα, μετά νεότερες πρώτα. */
export function sortAnnouncements<T extends Pick<Announcement, 'pinned' | 'createdAt'>>(
  list: readonly T[],
): T[] {
  return [...list].sort(
    (a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt.getTime() - a.createdAt.getTime(),
  );
}

/** Συγχωνεύει αποτελέσματα πολλών queries χωρίς διπλότυπα. */
export function mergeById<T extends { id: string }>(...lists: (readonly T[])[]): T[] {
  return [...new Map(lists.flat().map((item) => [item.id, item])).values()];
}

const ROLE_LABEL: Record<Role, string> = {
  student: t('announcements.roleStudents'),
  parent: t('announcements.roleParents'),
  teacher: t('announcements.roleTeachers'),
  admin: t('announcements.roleAdmins'),
};

export const roleAudienceLabel = (role: Role) => ROLE_LABEL[role];

/** Σε ποιους απευθύνεται: "Προς όλους", "Τμήμα: …", "Προς: Γονείς". */
export function audienceLabel(
  a: Pick<Announcement, 'audience' | 'classId' | 'role'>,
  classNames: ReadonlyMap<string, string>,
): string {
  if (a.audience === 'all') return t('announcements.audienceAll');
  if (a.audience === 'class') {
    return t('announcements.audienceClass', {
      name: (a.classId && classNames.get(a.classId)) || '…',
    });
  }
  return t('announcements.audienceRole', { role: a.role ? ROLE_LABEL[a.role] : '…' });
}

/** Ο συγγραφέας ή ο admin μπορεί να επεξεργαστεί/διαγράψει (το επιβάλλουν και τα Rules). */
export const canManage = (a: Pick<Announcement, 'authorId'>, uid: string, role: Role) =>
  role === 'admin' || a.authorId === uid;
