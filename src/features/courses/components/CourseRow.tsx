import type { ReactNode } from 'react';

import { ListItem } from '@/components';
import { scheduleSummary } from '@/lib/schedule';
import type { SchoolClass } from '@/types/firestore';

export interface CourseRowProps {
  course: SchoolClass;
  subjectNames: ReadonlyMap<string, string> | undefined;
  teacherNames: ReadonlyMap<string, string>;
  /** Επιπλέον γραμμή κάτω από τον τίτλο (π.χ. "Για το παιδί: Μαρία"). */
  extra?: string;
  right?: ReactNode;
  onPress?: () => void;
}

/** Μία γραμμή μαθήματος: όνομα, μάθημα · καθηγητές, πρόγραμμα. */
export function CourseRow({
  course,
  subjectNames,
  teacherNames,
  extra,
  right,
  onPress,
}: CourseRowProps) {
  const teachers = course.teacherIds
    .map((id) => teacherNames.get(id))
    .filter((name): name is string => Boolean(name))
    .join(', ');
  const subtitle = [
    extra,
    [subjectNames?.get(course.subjectId), teachers].filter(Boolean).join(' · '),
    scheduleSummary(course.schedule),
  ]
    .filter(Boolean)
    .join('\n');

  return <ListItem title={course.name} subtitle={subtitle} right={right} onPress={onPress} />;
}
