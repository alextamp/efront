import { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import {
  Avatar,
  Button,
  Card,
  Chip,
  Divider,
  ErrorState,
  ListItem,
  LoadingState,
  Screen,
  SectionTitle,
  Text,
} from '@/components';
import { useRoster } from '@/features/attendance/hooks';
import { useProfile } from '@/features/auth';
import { t } from '@/i18n';
import { confirmAction, showError } from '@/lib/confirm';
import { attendanceHistoryHref, courseGradesHref, courseSectionHref } from '@/lib/routes';
import { scheduleSummary } from '@/lib/schedule';
import { useTheme } from '@/theme';
import { useCourseNames } from '../components/useNames';
import { courseErrorMessage } from '../errors';
import { useClass, useLeave, useProfiles } from '../hooks';

/**
 * Η σελίδα ενός μαθήματος (eclass-style): πληροφορίες και ενότητες — παρουσίες τώρα,
 * ύλη και εργασίες στις επόμενες φάσεις. Κοινή για μαθητή, γονέα και καθηγητή.
 */
export function CourseScreen() {
  const { id, childId } = useLocalSearchParams<{ id: string; childId?: string }>();
  const profile = useProfile();
  const router = useRouter();
  const { spacing } = useTheme();
  const { teacherNames, subjectNames } = useCourseNames();
  const course = useClass(id);
  const leave = useLeave();
  const isTeacher = profile?.role === 'teacher';
  const roster = useRoster(isTeacher ? id : '');
  const children = useProfiles(profile?.role === 'parent' ? profile.childIds : []);
  const [pickedChild, setPickedChild] = useState<string | undefined>(childId);

  if (!profile) return null;
  if (course.isLoading)
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );
  if (course.isError || !course.data) {
    return (
      <Screen>
        <ErrorState
          title={course.isError ? t('courses.notEnrolled') : t('courses.notFound')}
          description=""
        />
      </Screen>
    );
  }

  const cls = course.data;
  const childrenInClass = (children.data ?? []).filter((c) => cls.studentIds.includes(c.id));
  const activeChild = pickedChild ?? childrenInClass[0]?.id;
  const attendanceStudentId = profile.role === 'parent' ? activeChild : profile.id;

  const rows: { key: string; title: string; right?: React.ReactNode; onPress?: () => void }[] = [
    {
      key: 'attendance',
      title: isTeacher ? t('home.takeAttendance') : t('courses.attendance'),
      onPress: isTeacher
        ? () => router.push({ pathname: '/teacher/classes/attendance', params: { classId: id } })
        : attendanceStudentId
          ? () => router.push(attendanceHistoryHref(profile.role, id, attendanceStudentId))
          : undefined,
    },
    {
      key: 'grades',
      title: t('courses.grades'),
      onPress: () => router.push(courseGradesHref(profile.role, id, attendanceStudentId)),
    },
    {
      key: 'syllabus',
      title: t('courses.syllabus'),
      onPress: () => router.push(courseSectionHref(profile.role, id, 'syllabus')),
    },
    {
      key: 'homework',
      title: t('courses.homework'),
      onPress: () =>
        router.push(courseSectionHref(profile.role, id, 'homework', attendanceStudentId)),
    },
    {
      key: 'assignments',
      title: t('courses.assignments'),
      onPress: () =>
        router.push(courseSectionHref(profile.role, id, 'assignments', attendanceStudentId)),
    },
  ];

  const onLeave = () =>
    confirmAction({
      title: t('courses.leaveConfirmTitle'),
      message: t('courses.leaveConfirmMessage', { name: cls.name }),
      confirmLabel: t('courses.leave'),
      destructive: true,
      onConfirm: () =>
        leave.mutate(cls.id, {
          onSuccess: () => router.back(),
          onError: (error) => showError(courseErrorMessage(error)),
        }),
    });

  return (
    <Screen scroll>
      <Card tiltSeed={cls.id} style={{ gap: spacing.xs }}>
        <Text variant="heading">{cls.name}</Text>
        {subjectNames?.get(cls.subjectId) ? (
          <Text color="textMuted">{subjectNames.get(cls.subjectId)}</Text>
        ) : null}
        {cls.room ? <Text color="textMuted">{cls.room}</Text> : null}
        {cls.schedule.length > 0 ? (
          <Text variant="date" color="textMuted">
            {scheduleSummary(cls.schedule)}
          </Text>
        ) : null}
        <Text color="textMuted">
          {`${t('courses.teachers')}: ${
            cls.teacherIds
              .map((tid) => teacherNames.get(tid))
              .filter(Boolean)
              .join(', ') || t('common.none')
          }`}
        </Text>
      </Card>

      {profile.role === 'parent' && childrenInClass.length > 1 ? (
        <View style={{ gap: spacing.sm }}>
          <Text variant="bodyStrong">{t('courses.forChild')}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {childrenInClass.map((c) => (
              <Chip
                key={c.id}
                label={c.fullName}
                selected={c.id === activeChild}
                onPress={() => setPickedChild(c.id)}
              />
            ))}
          </View>
        </View>
      ) : null}

      <View style={{ gap: spacing.sm }}>
        <SectionTitle>{t('courses.sections')}</SectionTitle>
        {rows.map((row, index) => (
          <View key={row.key}>
            {index > 0 ? <Divider /> : null}
            <ListItem title={row.title} right={row.right} onPress={row.onPress} />
          </View>
        ))}
      </View>

      {isTeacher ? (
        <View style={{ gap: spacing.sm }}>
          <SectionTitle>{`${t('courses.students')} (${roster.data?.length ?? cls.studentIds.length})`}</SectionTitle>
          {(roster.data ?? []).map((s, index) => (
            <View key={s.id}>
              {index > 0 ? <Divider /> : null}
              <ListItem title={s.fullName} left={<Avatar name={s.fullName} size={36} />} />
            </View>
          ))}
        </View>
      ) : null}

      {profile.role === 'student' && cls.enrollmentMode !== 'closed' ? (
        <Button
          title={t('courses.leave')}
          variant="ghost"
          loading={leave.isPending}
          onPress={onLeave}
        />
      ) : null}
    </Screen>
  );
}
