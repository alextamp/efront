import { memo, useCallback, useMemo, useRef, useState } from 'react';
import { Alert, FlatList, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import {
  Button,
  Chip,
  Divider,
  EmptyState,
  ErrorState,
  LoadingState,
  NotebookBackground,
  Screen,
  Text,
  TextField,
} from '@/components';
import { useRoster } from '@/features/attendance/hooks';
import { useProfile } from '@/features/auth';
import { useClass } from '@/features/courses/hooks';
import { t } from '@/i18n';
import { confirmAction, showError } from '@/lib/confirm';
import { dateString } from '@/lib/schedule';
import { minTouchTarget, useTheme } from '@/theme';
import type { RosterEntry } from '@/types/firestore';
import { newTestId, type GradeEntry } from '../api';
import { useClassGrades, useDeleteTest, useSaveTest } from '../hooks';
import { formatGreekDate, parseGreekDate, parseScore } from '../stats';

interface RowProps {
  student: RosterEntry;
  score: string;
  comment: string;
  invalid: boolean;
  onScore: (studentId: string, value: string) => void;
  onComment: (studentId: string, value: string) => void;
  onSubmit: (studentId: string) => void;
  register: (studentId: string, input: TextInput | null) => void;
}

const GradeRow = memo(function GradeRow({
  student,
  score,
  comment,
  invalid,
  onScore,
  onComment,
  onSubmit,
  register,
}: RowProps) {
  const { colors, spacing, radius, fonts, typography } = useTheme();
  const [showComment, setShowComment] = useState(comment.length > 0);
  return (
    <View style={{ paddingVertical: spacing.sm, gap: spacing.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <Text variant="bodyStrong" style={{ flex: 1 }} numberOfLines={2}>
          {student.fullName}
        </Text>
        <TextInput
          ref={(input) => register(student.id, input)}
          value={score}
          onChangeText={(value) => onScore(student.id, value)}
          onSubmitEditing={() => onSubmit(student.id)}
          keyboardType="decimal-pad"
          returnKeyType="next"
          blurOnSubmit={false}
          maxLength={5}
          selectTextOnFocus
          placeholder="–"
          placeholderTextColor={colors.textMuted}
          accessibilityLabel={`${t('grades.score')}: ${student.fullName}`}
          accessibilityHint={invalid ? t('grades.invalidScores') : undefined}
          style={{
            width: 76,
            minHeight: minTouchTarget,
            textAlign: 'center',
            color: invalid ? colors.danger : colors.text,
            fontFamily: fonts.serifBold,
            fontSize: typography.subheading.fontSize,
            borderWidth: invalid ? 2 : 1,
            borderColor: invalid ? colors.danger : colors.border,
            borderRadius: radius.md,
            backgroundColor: colors.surface,
          }}
        />
      </View>
      {showComment ? (
        <TextField
          label={t('grades.comment')}
          value={comment}
          onChangeText={(value) => onComment(student.id, value)}
          placeholder={t('grades.commentPlaceholder')}
          maxLength={200}
        />
      ) : (
        <View style={{ flexDirection: 'row' }}>
          <Chip
            label={t('grades.addComment')}
            selected={false}
            onPress={() => setShowComment(true)}
          />
        </View>
      )}
    </View>
  );
});

/**
 * Καταχώρηση/διόρθωση βαθμών ενός τεστ για όλη την τάξη: τίτλος, ημερομηνία, ένα πεδίο
 * βαθμού ανά μαθητή (Enter → επόμενος), προαιρετικό σχόλιο, μία αποθήκευση (batch).
 */
export function GradeEntryScreen() {
  const { classId, testId: editingId } = useLocalSearchParams<{
    classId: string;
    testId?: string;
  }>();
  const profile = useProfile();
  const router = useRouter();
  const { colors, spacing, layout } = useTheme();

  const course = useClass(classId);
  const roster = useRoster(classId);
  const classGrades = useClassGrades(classId);
  const save = useSaveTest();
  const remove = useDeleteTest();

  const [newId] = useState(newTestId);
  const testId = editingId ?? newId;
  const existing = useMemo(
    () => (classGrades.data ?? []).filter((g) => g.testId === testId),
    [classGrades.data, testId],
  );
  const students = useMemo(() => roster.data ?? [], [roster.data]);

  const [header, setHeader] = useState<{ title?: string; date?: string }>({});
  const [edits, setEdits] = useState<{
    score: Record<string, string>;
    comment: Record<string, string>;
  }>({
    score: {},
    comment: {},
  });
  const [showErrors, setShowErrors] = useState(false);
  const inputs = useRef<Record<string, TextInput | null>>({});

  const title = header.title ?? existing[0]?.title ?? '';
  const dateText = header.date ?? formatGreekDate(existing[0]?.date ?? dateString());

  const scoreText = useCallback(
    (studentId: string) =>
      edits.score[studentId] ??
      String(existing.find((g) => g.studentId === studentId)?.score ?? '').replace('.', ','),
    [edits.score, existing],
  );
  const commentText = useCallback(
    (studentId: string) =>
      edits.comment[studentId] ?? existing.find((g) => g.studentId === studentId)?.comment ?? '',
    [edits.comment, existing],
  );

  const onScore = useCallback(
    (studentId: string, value: string) =>
      setEdits((e) => ({ ...e, score: { ...e.score, [studentId]: value } })),
    [],
  );
  const onComment = useCallback(
    (studentId: string, value: string) =>
      setEdits((e) => ({ ...e, comment: { ...e.comment, [studentId]: value } })),
    [],
  );
  const register = useCallback((studentId: string, input: TextInput | null) => {
    inputs.current[studentId] = input;
  }, []);
  const focusNext = useCallback(
    (studentId: string) => {
      const index = students.findIndex((s) => s.id === studentId);
      const next = students[index + 1];
      if (next) inputs.current[next.id]?.focus();
      else inputs.current[studentId]?.blur();
    },
    [students],
  );

  if (!profile) return null;
  if (course.isLoading || roster.isLoading || classGrades.isLoading) {
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );
  }
  if (course.isError || roster.isError || classGrades.isError || !course.data) {
    return (
      <Screen>
        <ErrorState
          onRetry={() => {
            void course.refetch();
            void roster.refetch();
            void classGrades.refetch();
          }}
        />
      </Screen>
    );
  }
  if (editingId && existing.length === 0) {
    return (
      <Screen>
        <ErrorState title={t('grades.notFound')} description="" />
      </Screen>
    );
  }

  const parsed = students.map((s) => ({ student: s, result: parseScore(scoreText(s.id)) }));
  const invalidIds = new Set(
    parsed.filter((p) => p.result.kind === 'invalid').map((p) => p.student.id),
  );

  const onSave = () => {
    setShowErrors(true);
    const isoDate = parseGreekDate(dateText);
    if (title.trim().length < 2) return showError(t('grades.nameRequired'));
    if (!isoDate) return showError(t('grades.invalidDate'));
    if (invalidIds.size > 0) return showError(t('grades.invalidScores'));

    const entries: GradeEntry[] = parsed.flatMap(({ student, result }) =>
      result.kind === 'ok'
        ? [
            {
              studentId: student.id,
              score: result.value,
              comment: commentText(student.id),
              teacherId: existing.find((g) => g.studentId === student.id)?.teacherId,
            },
          ]
        : [],
    );
    const removeStudentIds = parsed
      .filter(
        ({ student, result }) =>
          result.kind === 'empty' && existing.some((g) => g.studentId === student.id),
      )
      .map((p) => p.student.id);
    if (entries.length === 0) return showError(t('grades.nothingToSave'));

    save.mutate(
      {
        classId,
        subjectId: course.data?.subjectId ?? '',
        testId,
        title: title.trim(),
        date: isoDate,
        teacherId: profile.id,
        entries,
        removeStudentIds,
      },
      {
        onSuccess: () =>
          Alert.alert(t('grades.saved'), undefined, [
            { text: t('common.done'), onPress: () => router.back() },
          ]),
        onError: () => showError(t('authErrors.unknown')),
      },
    );
  };

  const onDelete = () =>
    confirmAction({
      title: t('grades.deleteConfirmTitle'),
      message: t('grades.deleteConfirmMessage'),
      confirmLabel: t('common.delete'),
      destructive: true,
      onConfirm: () =>
        remove.mutate(
          { classId, testId },
          { onSuccess: () => router.back(), onError: () => showError(t('authErrors.unknown')) },
        ),
    });

  const listHeader = (
    <View style={{ gap: spacing.md, marginBottom: spacing.md }}>
      <Text variant="heading" accessibilityRole="header">
        {course.data.name}
      </Text>
      <TextField
        label={t('grades.testName')}
        value={title}
        onChangeText={(value) => setHeader((h) => ({ ...h, title: value }))}
        placeholder={t('grades.testNamePlaceholder')}
        maxLength={100}
        error={showErrors && title.trim().length < 2 ? t('grades.nameRequired') : undefined}
      />
      <TextField
        label={t('grades.testDate')}
        value={dateText}
        onChangeText={(value) => setHeader((h) => ({ ...h, date: value }))}
        keyboardType="numbers-and-punctuation"
        maxLength={10}
        error={showErrors && !parseGreekDate(dateText) ? t('grades.invalidDate') : undefined}
      />
      {editingId ? (
        <Button
          title={t('grades.deleteTest')}
          variant="ghost"
          loading={remove.isPending}
          onPress={onDelete}
        />
      ) : null}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <NotebookBackground />
      <FlatList
        data={students}
        keyExtractor={(s) => s.id}
        ListHeaderComponent={listHeader}
        ItemSeparatorComponent={Divider}
        ListEmptyComponent={<EmptyState title={t('attendance.emptyRoster')} />}
        renderItem={({ item }) => (
          <GradeRow
            student={item}
            score={scoreText(item.id)}
            comment={commentText(item.id)}
            invalid={invalidIds.has(item.id)}
            onScore={onScore}
            onComment={onComment}
            onSubmit={focusNext}
            register={register}
          />
        )}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingTop: spacing.lg,
          paddingBottom: spacing.xl,
          paddingLeft: layout.contentPaddingLeft,
          paddingRight: layout.contentPaddingRight,
        }}
      />
      {students.length > 0 ? (
        <View
          style={{
            paddingVertical: spacing.md,
            paddingLeft: layout.contentPaddingLeft,
            paddingRight: layout.contentPaddingRight,
            backgroundColor: colors.background,
            borderTopWidth: 1,
            borderTopColor: colors.border,
          }}
        >
          <Button title={t('grades.save')} loading={save.isPending} onPress={onSave} />
        </View>
      ) : null}
    </View>
  );
}
