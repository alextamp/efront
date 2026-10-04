import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';

import { Badge, Card, QueryList, Screen, Text } from '@/components';
import { useStudentAttendance } from '@/features/attendance/hooks';
import { summarizeAttendance } from '@/features/attendance/summary';
import { useProfile } from '@/features/auth';
import { t } from '@/i18n';
import { formatWeekdayDate } from '@/lib/date';
import { useTheme } from '@/theme';
import type { AttendanceStatus } from '@/types/firestore';

const STATUS_BADGE: Record<
  AttendanceStatus,
  { label: string; tone: 'success' | 'warning' | 'danger' | 'primary' }
> = {
  present: { label: t('attendance.present'), tone: 'success' },
  late: { label: t('attendance.late'), tone: 'warning' },
  absent: { label: t('attendance.absent'), tone: 'danger' },
  excused: { label: t('attendance.excused'), tone: 'primary' },
};

const parseDate = (value: string) => {
  const [y, m, d] = value.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d);
};

/** Ιστορικό παρουσιών ενός μαθητή σε ένα μάθημα, με μέτρηση απουσιών. */
export function AttendanceHistoryScreen() {
  const { id, studentId } = useLocalSearchParams<{ id: string; studentId: string }>();
  const profile = useProfile();
  const { spacing } = useTheme();
  const history = useStudentAttendance(studentId, id);

  if (!profile) return null;
  const records = history.data ?? [];
  const summary = summarizeAttendance(records.map((r) => r.status));

  const stat = (label: string, value: string, danger = false) => (
    <View
      style={{ flex: 1, alignItems: 'center' }}
      accessible
      accessibilityLabel={`${label}: ${value}`}
    >
      <Text variant="title" color={danger ? 'danger' : 'text'}>
        {value}
      </Text>
      <Text variant="caption" color="textMuted" style={{ textAlign: 'center' }}>
        {label}
      </Text>
    </View>
  );

  const header =
    records.length > 0 ? (
      <Card tiltSeed={`${id}-${studentId}`} style={{ marginBottom: spacing.md, gap: spacing.md }}>
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          {stat(t('attendance.absences'), String(summary.absences), summary.absences > 0)}
          {stat(t('attendance.lates'), String(summary.late))}
          {stat(t('attendance.rate'), `${summary.attendedPercent ?? 0}%`)}
        </View>
        <Text variant="caption" color="textMuted">
          {`${t('attendance.lessons')}: ${summary.total} · ${t('attendance.excusedCount')}: ${summary.excused}`}
        </Text>
      </Card>
    ) : undefined;

  return (
    <Screen padded={false}>
      <QueryList
        query={history}
        data={records}
        header={header}
        keyExtractor={(r) => r.id}
        emptyTitle={t('attendance.historyEmptyTitle')}
        emptyDescription={t('attendance.historyEmptyDescription')}
        renderItem={(record) => {
          const badge = STATUS_BADGE[record.status];
          return (
            <View
              style={{
                minHeight: 48,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: spacing.md,
                paddingVertical: spacing.md,
              }}
              accessible
              accessibilityLabel={`${formatWeekdayDate(parseDate(record.date))}, ${badge.label}`}
            >
              <Text variant="date">{formatWeekdayDate(parseDate(record.date))}</Text>
              <Badge label={badge.label} tone={badge.tone} />
            </View>
          );
        }}
      />
    </Screen>
  );
}
