import {
  addDoc,
  deleteDoc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';

import {
  fetchChildrenClasses,
  fetchStudentClasses,
  fetchTeacherClasses,
} from '@/features/courses/api';

import { announcementsCol, validDocs } from '@/lib/firestore';
import type { Announcement, AnnouncementAudience } from '@/types/firestore';
import type { Role, UserProfile } from '@/types/user';
import { mergeById, sortAnnouncements } from './logic';
import { tcollection, tdoc } from '@/lib/tenant';

const chunk = <T>(items: readonly T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) =>
    items.slice(i * size, (i + 1) * size),
  );

/** Τα τμήματα που βλέπει ο χρήστης (για τις ανακοινώσεις τμήματος). */
async function myClassIds(profile: UserProfile): Promise<string[]> {
  const classes =
    profile.role === 'teacher'
      ? await fetchTeacherClasses(profile.id)
      : profile.role === 'parent'
        ? await fetchChildrenClasses(profile.childIds)
        : profile.role === 'student'
          ? await fetchStudentClasses(profile.id)
          : [];
  return classes.map((c) => c.id);
}

/**
 * Οι ανακοινώσεις που δικαιούται ο χρήστης. Τα Firestore Rules δεν λειτουργούν ως φίλτρα,
 * οπότε κάνουμε ξεχωριστό query ανά κοινό (όλοι / ρόλος / τμήματα / δικές μου) και συγχωνεύουμε.
 * Ο admin βλέπει τα πάντα με ένα query.
 */
export async function fetchAnnouncements(profile: UserProfile): Promise<Announcement[]> {
  if (profile.role === 'admin')
    return sortAnnouncements(validDocs(await getDocs(announcementsCol())));

  const classIds = await myClassIds(profile);
  const queries = [
    query(announcementsCol(), where('audience', '==', 'all')),
    query(announcementsCol(), where('audience', '==', 'role'), where('role', '==', profile.role)),
    ...chunk(classIds, 30).map((ids) =>
      query(announcementsCol(), where('audience', '==', 'class'), where('classId', 'in', ids)),
    ),
    ...(profile.role === 'teacher'
      ? [query(announcementsCol(), where('authorId', '==', profile.id))]
      : []),
  ];
  const results = await Promise.all(queries.map(async (q) => validDocs(await getDocs(q))));
  return sortAnnouncements(mergeById(...results));
}

export interface NewAnnouncement {
  authorId: string;
  authorName: string;
  title: string;
  body: string;
  audience: AnnouncementAudience;
  classId: string | null;
  role: Role | null;
  pinned: boolean;
}

/** Δημιουργία: η ειδοποίηση push στέλνεται αυτόματα από trigger στον server. */
export async function createAnnouncement(input: NewAnnouncement): Promise<void> {
  await addDoc(tcollection('announcements'), {
    ...input,
    title: input.title.trim(),
    body: input.body.trim(),
    createdAt: serverTimestamp(),
  });
}

export async function updateAnnouncement(
  id: string,
  changes: { title: string; body: string; pinned: boolean },
): Promise<void> {
  await updateDoc(tdoc('announcements', id), {
    title: changes.title.trim(),
    body: changes.body.trim(),
    pinned: changes.pinned,
  });
}

export async function deleteAnnouncement(id: string): Promise<void> {
  await deleteDoc(tdoc('announcements', id));
}
