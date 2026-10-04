import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';

import {
  Avatar,
  Badge,
  Button,
  Chip,
  ListItem,
  QueryList,
  Screen,
  SearchField,
} from '@/components';
import { t } from '@/i18n';
import { useTheme } from '@/theme';
import type { Role } from '@/types/user';
import { useUsers } from '../hooks';

const ROLE_FILTERS: (Role | 'all')[] = ['all', 'student', 'parent', 'teacher', 'admin'];

export function UsersScreen() {
  const router = useRouter();
  const { spacing } = useTheme();
  const users = useUsers();
  const [search, setSearch] = useState('');
  const [role, setRole] = useState<Role | 'all'>('all');

  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('el-GR');
    return (users.data ?? []).filter(
      (u) =>
        (role === 'all' || u.role === role) &&
        (!term || `${u.fullName} ${u.email}`.toLocaleLowerCase('el-GR').includes(term)),
    );
  }, [users.data, search, role]);

  const header = (
    <View style={{ gap: spacing.md, marginBottom: spacing.sm }}>
      <Button title={t('admin.users.new')} onPress={() => router.push('/admin/users/new')} />
      <SearchField
        value={search}
        onChangeText={setSearch}
        placeholder={t('admin.users.searchPlaceholder')}
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: spacing.sm }}
      >
        {ROLE_FILTERS.map((r) => (
          <Chip
            key={r}
            label={r === 'all' ? t('common.all') : t(`roles.${r}`)}
            selected={role === r}
            onPress={() => setRole(r)}
          />
        ))}
      </ScrollView>
    </View>
  );

  return (
    <Screen padded={false}>
      <QueryList
        query={users}
        data={filtered}
        header={header}
        keyExtractor={(u) => u.id}
        emptyTitle={t('admin.users.emptyTitle')}
        emptyDescription={t('admin.users.emptyDescription')}
        renderItem={(user) => (
          <ListItem
            title={user.fullName}
            subtitle={user.email}
            left={<Avatar name={user.fullName} uri={user.avatarUrl} />}
            right={
              <View style={{ gap: spacing.xs, alignItems: 'flex-end' }}>
                <Badge label={t(`roles.${user.role}`)} tone="primary" />
                {user.active ? null : <Badge label={t('admin.users.inactive')} tone="danger" />}
              </View>
            }
            onPress={() => router.push({ pathname: '/admin/users/[id]', params: { id: user.id } })}
          />
        )}
      />
    </Screen>
  );
}
