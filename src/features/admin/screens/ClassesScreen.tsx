import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';

import { Button, ListItem, QueryList, Screen, SearchField } from '@/components';
import { t } from '@/i18n';
import { useTheme } from '@/theme';
import { useClasses, useSubjects, useUsers } from '../hooks';

export function ClassesScreen() {
  const router = useRouter();
  const { spacing } = useTheme();
  const classes = useClasses();
  const subjects = useSubjects();
  const users = useUsers();
  const [search, setSearch] = useState('');

  const subjectName = useMemo(
    () => new Map((subjects.data ?? []).map((s) => [s.id, s.name])),
    [subjects.data],
  );
  const userName = useMemo(
    () => new Map((users.data ?? []).map((u) => [u.id, u.fullName])),
    [users.data],
  );

  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('el-GR');
    return (classes.data ?? []).filter(
      (c) => !term || c.name.toLocaleLowerCase('el-GR').includes(term),
    );
  }, [classes.data, search]);

  const header = (
    <View style={{ gap: spacing.md, marginBottom: spacing.sm }}>
      <Button title={t('admin.classes.new')} onPress={() => router.push('/admin/classes/new')} />
      <SearchField
        value={search}
        onChangeText={setSearch}
        placeholder={t('admin.classes.searchPlaceholder')}
      />
    </View>
  );

  return (
    <Screen padded={false}>
      <QueryList
        query={classes}
        data={filtered}
        header={header}
        keyExtractor={(c) => c.id}
        emptyTitle={t('admin.classes.emptyTitle')}
        emptyDescription={t('admin.classes.emptyDescription')}
        renderItem={(c) => {
          const teachers = c.teacherIds.map((id) => userName.get(id) ?? '…').join(', ');
          return (
            <ListItem
              title={c.name}
              subtitle={[
                subjectName.get(c.subjectId),
                teachers,
                t('admin.classes.studentsCount', { count: c.studentIds.length }),
              ]
                .filter(Boolean)
                .join(' · ')}
              onPress={() => router.push({ pathname: '/admin/classes/[id]', params: { id: c.id } })}
            />
          );
        }}
      />
    </Screen>
  );
}
