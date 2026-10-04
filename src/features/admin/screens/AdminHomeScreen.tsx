import { View } from 'react-native';

import { Card, ErrorState, LoadingState, Screen, Text } from '@/components';
import { t } from '@/i18n';
import { useTheme } from '@/theme';
import { useClasses, useUsers } from '../hooks';

export function AdminHomeScreen() {
  const { spacing } = useTheme();
  const users = useUsers();
  const classes = useClasses();

  const stats = [
    {
      label: t('admin.stats.students'),
      value: users.data?.filter((u) => u.role === 'student').length,
    },
    {
      label: t('admin.stats.teachers'),
      value: users.data?.filter((u) => u.role === 'teacher').length,
    },
    {
      label: t('admin.stats.parents'),
      value: users.data?.filter((u) => u.role === 'parent').length,
    },
    { label: t('admin.stats.classes'), value: classes.data?.length },
  ];

  const refresh = () => {
    void users.refetch();
    void classes.refetch();
  };

  return (
    <Screen scroll refreshing={users.isRefetching || classes.isRefetching} onRefresh={refresh}>
      <Text variant="title" accessibilityRole="header">
        {t('admin.homeTitle')}
      </Text>
      {users.isLoading || classes.isLoading ? (
        <LoadingState />
      ) : users.isError || classes.isError ? (
        <ErrorState onRetry={refresh} />
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
          {stats.map((stat) => (
            <Card
              key={stat.label}
              tiltSeed={stat.label}
              style={{ flexBasis: '47%', flexGrow: 1, gap: spacing.xs }}
            >
              <Text variant="title">{String(stat.value ?? 0)}</Text>
              <Text color="textMuted">{stat.label}</Text>
            </Card>
          ))}
        </View>
      )}
    </Screen>
  );
}
