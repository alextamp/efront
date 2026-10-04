import type { Tenant } from './tenant';

export interface ClassAudience {
  className: string;
  teachers: string[];
  students: string[];
  parents: string[];
  /** Για κάθε μαθητή, οι γονείς του (από το roster του τμήματος). */
  parentsByStudent: Map<string, string[]>;
}

/** Καθηγητές, μαθητές και γονείς ενός τμήματος (οι γονείς προκύπτουν από το roster). */
export async function classAudience(
  school: Tenant,
  classId: string,
): Promise<ClassAudience | null> {
  const cls = await school.doc(`classes/${classId}`).get();
  if (!cls.exists) return null;
  const roster = await school.collection(`classes/${classId}/roster`).get();
  const parentsByStudent = new Map<string, string[]>();
  for (const entry of roster.docs) {
    const parents = ((entry.get('parents') as { id: string }[] | undefined) ?? []).map((p) => p.id);
    parentsByStudent.set(entry.id, parents);
  }
  return {
    className: cls.get('name') as string,
    teachers: (cls.get('teacherIds') as string[] | undefined) ?? [],
    students: (cls.get('studentIds') as string[] | undefined) ?? [],
    parents: [...new Set([...parentsByStudent.values()].flat())],
    parentsByStudent,
  };
}

/** Όλοι οι ενεργοί χρήστες του σχολείου, προαιρετικά με συγκεκριμένο ρόλο. */
export async function activeUsers(school: Tenant, role?: string): Promise<string[]> {
  const base = school.collection('users').where('active', '==', true);
  const snap = await (role ? base.where('role', '==', role) : base).get();
  return snap.docs.map((d) => d.id);
}

/** Οι γονείς των δοσμένων μαθητών (από τα προφίλ τους). */
export async function parentsOfStudents(
  school: Tenant,
  studentIds: readonly string[],
): Promise<Map<string, string[]>> {
  const docs = await Promise.all(studentIds.map((id) => school.doc(`users/${id}`).get()));
  return new Map(
    docs.map(
      (d) => [d.id, (d.get('parentIds') as string[] | undefined) ?? []] as [string, string[]],
    ),
  );
}
