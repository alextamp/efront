import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';

import { Badge, Button, QueryList, Screen, SearchField } from '@/components';
import { useProfile } from '@/features/auth';
import { t } from '@/i18n';
import { confirmAction, showError } from '@/lib/confirm';
import { courseHref } from '@/lib/routes';
import { useTheme } from '@/theme';
import type { SchoolClass } from '@/types/firestore';
import { CourseRow } from '../components/CourseRow';
import { EnrollSheet } from '../components/EnrollSheet';
import { useCourseNames } from '../components/useNames';
import { courseErrorMessage } from '../errors';
import { useCatalog, useEnroll, useStudentClasses } from '../hooks';

/** Κατάλογος μαθημάτων με ανοιχτή εγγραφή: ο μαθητής εγγράφεται μόνος του (με κωδικό όπου απαιτείται). */
export function CatalogScreen() {
  const profile = useProfile();
  const router = useRouter();
  const { spacing } = useTheme();
  const { teacherNames, subjectNames } = useCourseNames();
  const catalog = useCatalog();
  const mine = useStudentClasses(profile?.id ?? '');
  const enroll = useEnroll();
  const [search, setSearch] = useState('');
  const [codeFor, setCodeFor] = useState<SchoolClass | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);

  const available = useMemo(() => {
    const enrolled = new Set((mine.data ?? []).map((c) => c.id));
    const term = search.trim().toLocaleLowerCase('el-GR');
    return (catalog.data ?? []).filter(
      (c) => !enrolled.has(c.id) && (!term || c.name.toLocaleLowerCase('el-GR').includes(term)),
    );
  }, [catalog.data, mine.data, search]);

  if (!profile) return null;

  const done = (course: SchoolClass) => {
    setCodeFor(null);
    router.replace(courseHref('student', course.id));
  };

  const submit = (course: SchoolClass, code?: string) =>
    enroll.mutate(
      { classId: course.id, code },
      {
        onSuccess: () => done(course),
        onError: (error) => {
          if (code === undefined) showError(courseErrorMessage(error));
          else setCodeError(courseErrorMessage(error));
        },
      },
    );

  const onEnroll = (course: SchoolClass) => {
    if (course.enrollmentMode === 'code') {
      setCodeError(null);
      setCodeFor(course);
      return;
    }
    confirmAction({
      title: t('courses.enrollTitle'),
      message: t('courses.enrollConfirm', { name: course.name }),
      confirmLabel: t('courses.enroll'),
      onConfirm: () => submit(course),
    });
  };

  const header = (
    <View style={{ marginBottom: spacing.md }}>
      <SearchField
        value={search}
        onChangeText={setSearch}
        placeholder={t('courses.catalogSearch')}
      />
    </View>
  );

  return (
    <Screen padded={false}>
      <QueryList
        query={catalog}
        data={available}
        header={header}
        keyExtractor={(c) => c.id}
        emptyTitle={t('courses.catalogEmptyTitle')}
        emptyDescription={t('courses.catalogEmptyDescription')}
        renderItem={(course) => (
          <CourseRow
            course={course}
            subjectNames={subjectNames}
            teacherNames={teacherNames}
            right={
              <View style={{ gap: spacing.xs, alignItems: 'flex-end' }}>
                <Badge
                  label={
                    course.enrollmentMode === 'code' ? t('courses.codeRequired') : t('courses.open')
                  }
                  tone={course.enrollmentMode === 'code' ? 'warning' : 'success'}
                />
                <Button
                  title={t('courses.enroll')}
                  variant="secondary"
                  loading={
                    enroll.isPending && codeFor === null && enroll.variables?.classId === course.id
                  }
                  onPress={() => onEnroll(course)}
                />
              </View>
            }
          />
        )}
      />
      <EnrollSheet
        visible={codeFor !== null}
        courseName={codeFor?.name ?? ''}
        loading={enroll.isPending}
        error={codeError}
        onCancel={() => setCodeFor(null)}
        onSubmit={(code) => codeFor && submit(codeFor, code)}
      />
    </Screen>
  );
}
