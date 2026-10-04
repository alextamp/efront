import { memo, useCallback, useMemo, useState } from 'react';
import { Alert, FlatList, View } from 'react-native';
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
  StickyNote,
  Text,
  TextField,
} from '@/components';
import { useProfile } from '@/features/auth';
import { useClass } from '@/features/courses/hooks';
import { t } from '@/i18n';
import { formatWeekdayDate } from '@/lib/date';
import { showError } from '@/lib/confirm';
import { notifyAbsences } from '@/lib/functions';
import { addMinutes, dateString, isoWeekday, nextQuarterHour, slotsForDay } from '@/lib/schedule';
import { useTheme } from '@/theme';
import type { RosterEntry } from '@/types/firestore';
import { AttendanceToggle } from '../components/AttendanceToggle';
import { useRoster, useSaveAttendance, useSessionAttendance, useSessionsOn } from '../hooks';
import { fromStoredStatus, type DraftMark } from '../summary';

interface SlotOption {
  start: string;
  end: string;
  /** Υπάρχει ήδη συνεδρία στη βάση (άρα δεν χρειάζεται δημιουργία). */
  exists: boolean;
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const PRESENT: DraftMark = { status: 'present', excused: false };

interface RowProps {
  student: RosterEntry;
  mark: DraftMark;
  onStatus: (studentId: string, status: DraftMark['status']) => void;
  onExcused: (studentId: string) => void;
}

const StudentRow = memo(function StudentRow({ student, mark, onStatus, onExcused }: RowProps) {
  const { spacing } = useTheme();
  return (
    <View style={{ paddingVertical: spacing.sm, gap: spacing.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <Text variant="bodyStrong" style={{ flex: 1 }} numberOfLines={2}>
          {student.fullName}
        </Text>
        <AttendanceToggle
          studentName={student.fullName}
          value={mark.status}
          onChange={(status) => onStatus(student.id, status)}
        />
      </View>
      {mark.status === 'absent' ? (
        <View style={{ flexDirection: 'row' }}>
          <Chip
            label={t('attendance.excusedAbsence')}
            selected={mark.excused}
            onPress={() => onExcused(student.id)}
          />
        </View>
      ) : null}
    </View>
  );
});

/**
 * Λήψη παρουσιών σε < 30": η σημερινή συνεδρία βρίσκεται/δημιουργείται αυτόματα από το
 * πρόγραμμα, όλοι είναι "παρόντες" από προεπιλογή, ο καθηγητής αλλάζει μόνο τις εξαιρέσεις
 * και πατά ένα κουμπί αποθήκευσης (ένα batch write για όλη την τάξη).
 */
export function AttendanceScreen() {
  const { classId } = useLocalSearchParams<{ classId: string }>();
  const profile = useProfile();
  const router = useRouter();
  const { colors, spacing, layout } = useTheme();

  const course = useClass(classId);
  const roster = useRoster(classId);
  const today = useMemo(() => dateString(), []);
  const sessions = useSessionsOn(classId, today);
  const save = useSaveAttendance();

  const [pickedStart, setPickedStart] = useState<string | null>(null);
  const [showExtra, setShowExtra] = useState(false);
  const [notifyParents, setNotifyParents] = useState(true);
  const [extra, setExtra] = useState(() => {
    const start = nextQuarterHour();
    return { start, end: addMinutes(start, 90) };
  });
  const [extraError, setExtraError] = useState<string | null>(null);
  const [extraSlot, setExtraSlot] = useState<SlotOption | null>(null);
  const [edits, setEdits] = useState<{ key: string; marks: Record<string, DraftMark> }>({
    key: '',
    marks: {},
  });

  // Ώρες μαθήματος σήμερα: πρόγραμμα + ήδη υπάρχουσες συνεδρίες + τυχόν έκτακτο που ορίστηκε τώρα.
  const slots = useMemo<SlotOption[]>(() => {
    const existing = new Set((sessions.data ?? []).map((s) => s.start));
    const list = new Map<string, SlotOption>();
    for (const slot of slotsForDay(course.data?.schedule ?? [], isoWeekday())) {
      list.set(slot.start, { start: slot.start, end: slot.end, exists: existing.has(slot.start) });
    }
    for (const s of sessions.data ?? []) {
      list.set(s.start, { start: s.start, end: s.end, exists: true });
    }
    if (extraSlot) list.set(extraSlot.start, extraSlot);
    return [...list.values()].sort((a, b) => a.start.localeCompare(b.start));
  }, [course.data?.schedule, sessions.data, extraSlot]);

  const slot = useMemo(
    () =>
      slots.find((s) => s.start === pickedStart) ??
      (slots.length === 1 ? (slots[0] ?? null) : null),
    [slots, pickedStart],
  );
  const sessionId = slot ? `${classId}_${today}_${slot.start.replace(':', '')}` : null;
  const existing = useSessionAttendance(classId, slot?.exists ? sessionId : null);

  const key = `${classId}|${slot?.start ?? ''}`;
  const students = useMemo(() => roster.data ?? [], [roster.data]);

  // Βασικές τιμές = υπάρχουσες παρουσίες ή "παρών"· οι αλλαγές του καθηγητή τις υπερκαλύπτουν.
  const marks = useMemo(() => {
    const saved = new Map(
      (existing.data ?? []).map((r) => [r.studentId, fromStoredStatus(r.status)]),
    );
    const overrides = edits.key === key ? edits.marks : {};
    return Object.fromEntries(
      students.map((s) => [s.id, overrides[s.id] ?? saved.get(s.id) ?? PRESENT]),
    ) as Record<string, DraftMark>;
  }, [students, existing.data, edits, key]);

  const setMark = useCallback(
    (studentId: string, next: (current: DraftMark) => DraftMark) =>
      setEdits((prev) => {
        const base = prev.key === key ? prev.marks : {};
        const current = base[studentId] ?? marks[studentId] ?? PRESENT;
        return { key, marks: { ...base, [studentId]: next(current) } };
      }),
    [key, marks],
  );
  const onStatus = useCallback(
    (studentId: string, status: DraftMark['status']) =>
      setMark(studentId, (m) => ({ status, excused: status === 'absent' ? m.excused : false })),
    [setMark],
  );
  const onExcused = useCallback(
    (studentId: string) => setMark(studentId, (m) => ({ ...m, excused: !m.excused })),
    [setMark],
  );

  if (!profile) return null;
  if (course.isLoading || roster.isLoading || sessions.isLoading) {
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );
  }
  if (course.isError || roster.isError || sessions.isError || !course.data) {
    return (
      <Screen>
        <ErrorState
          onRetry={() => {
            void course.refetch();
            void roster.refetch();
            void sessions.refetch();
          }}
        />
      </Screen>
    );
  }

  const counts = Object.values(marks).reduce(
    (acc, m) => ({ ...acc, [m.status]: acc[m.status] + 1 }),
    { present: 0, absent: 0, late: 0 },
  );

  const startExtra = () => {
    if (!TIME.test(extra.start) || !TIME.test(extra.end) || extra.end <= extra.start) {
      setExtraError(t('validation.time'));
      return;
    }
    setExtraError(null);
    setExtraSlot({ start: extra.start, end: extra.end, exists: false });
    setPickedStart(extra.start);
    setShowExtra(false);
  };

  const onSave = () => {
    if (!slot) return;
    save.mutate(
      {
        classId,
        date: today,
        slot,
        createSession: !slot.exists,
        marks,
        teacherId: profile.id,
      },
      {
        onSuccess: (sessionId) => {
          // Οι γονείς των απόντων ειδοποιούνται από τον server (μία φορά ανά μαθητή και μάθημα).
          const notify = notifyParents && counts.absent > 0;
          if (notify) void notifyAbsences({ classId, sessionId }).catch(() => undefined);
          Alert.alert(notify ? t('attendance.savedNotified') : t('attendance.saved'), undefined, [
            { text: t('common.done'), onPress: () => router.back() },
          ]);
        },
        onError: () => showError(t('authErrors.unknown')),
      },
    );
  };

  const header = (
    <View style={{ gap: spacing.md, marginBottom: spacing.md }}>
      <View>
        <Text variant="heading" accessibilityRole="header">
          {course.data.name}
        </Text>
        <Text variant="date" color="textMuted">
          {`${t('attendance.today')} · ${formatWeekdayDate(new Date())}`}
        </Text>
      </View>

      {slots.length === 0 && !showExtra ? (
        <StickyNote seed={classId}>{t('attendance.noLessonToday')}</StickyNote>
      ) : null}

      {slots.length > 0 ? (
        <View style={{ gap: spacing.sm }}>
          <Text variant="bodyStrong">{t('attendance.pickSlot')}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {slots.map((s) => (
              <Chip
                key={s.start}
                label={`${s.start}–${s.end}`}
                selected={slot?.start === s.start}
                onPress={() => setPickedStart(s.start)}
              />
            ))}
          </View>
        </View>
      ) : null}

      {showExtra || slots.length === 0 ? (
        <View style={{ gap: spacing.sm }}>
          <Text variant="bodyStrong">{t('attendance.extraLesson')}</Text>
          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            <View style={{ flex: 1 }}>
              <TextField
                label={t('admin.classes.start')}
                value={extra.start}
                onChangeText={(start) => setExtra((e) => ({ ...e, start }))}
                keyboardType="numbers-and-punctuation"
                maxLength={5}
              />
            </View>
            <View style={{ flex: 1 }}>
              <TextField
                label={t('admin.classes.end')}
                value={extra.end}
                onChangeText={(end) => setExtra((e) => ({ ...e, end }))}
                keyboardType="numbers-and-punctuation"
                maxLength={5}
              />
            </View>
          </View>
          {extraError ? <Text color="danger">{extraError}</Text> : null}
          <Button
            title={t('attendance.extraLessonStart')}
            variant="secondary"
            onPress={startExtra}
          />
        </View>
      ) : (
        <View style={{ flexDirection: 'row' }}>
          <Chip
            label={t('attendance.extraLesson')}
            selected={false}
            onPress={() => setShowExtra(true)}
          />
        </View>
      )}

      {slot ? (
        <View style={{ gap: spacing.sm }}>
          {slot.exists ? (
            <Text variant="note" color="textMuted">
              {t('attendance.alreadySaved')}
            </Text>
          ) : null}
          <Text variant="bodyStrong" accessibilityLiveRegion="polite">
            {t('attendance.summary', counts)}
          </Text>
          <View style={{ gap: spacing.xs }}>
            <View style={{ flexDirection: 'row' }}>
              <Chip
                label={t('notifications.attendanceNotify')}
                selected={notifyParents}
                onPress={() => setNotifyParents((n) => !n)}
              />
            </View>
            <Text variant="caption" color="textMuted">
              {t('notifications.attendanceNotifyHint')}
            </Text>
          </View>
          <Button
            title={t('attendance.allPresent')}
            variant="secondary"
            onPress={() =>
              setEdits({ key, marks: Object.fromEntries(students.map((s) => [s.id, PRESENT])) })
            }
          />
        </View>
      ) : null}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <NotebookBackground />
      <FlatList
        data={slot ? students : []}
        keyExtractor={(s) => s.id}
        ListHeaderComponent={header}
        ItemSeparatorComponent={Divider}
        ListEmptyComponent={slot ? <EmptyState title={t('attendance.emptyRoster')} /> : null}
        renderItem={({ item }) => (
          <StudentRow
            student={item}
            mark={marks[item.id] ?? PRESENT}
            onStatus={onStatus}
            onExcused={onExcused}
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
      {slot && students.length > 0 ? (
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
          <Button title={t('attendance.save')} loading={save.isPending} onPress={onSave} />
        </View>
      ) : null}
    </View>
  );
}
