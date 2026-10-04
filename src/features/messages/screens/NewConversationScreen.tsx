import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation } from '@tanstack/react-query';

import { Avatar, ListItem, QueryList, Screen, SearchField } from '@/components';
import { useProfile } from '@/features/auth';
import { t } from '@/i18n';
import { showError } from '@/lib/confirm';
import { startConversation } from '@/lib/functions';
import { messageThreadHref } from '@/lib/routes';
import { useTheme } from '@/theme';
import { useContacts } from '../useContacts';

/** Επιλογή παραλήπτη για νέα ιδιωτική συνομιλία. Η συνομιλία δημιουργείται από Cloud Function. */
export function NewConversationScreen() {
  const profile = useProfile();
  const router = useRouter();
  const { spacing } = useTheme();
  const { contacts, loading, error, refetch } = useContacts();
  const [search, setSearch] = useState('');

  const start = useMutation({
    mutationFn: async (otherUserId: string) => (await startConversation({ otherUserId })).data,
    onSuccess: ({ conversationId }) => {
      if (profile) router.replace(messageThreadHref(profile.role, conversationId));
    },
    onError: () => showError(t('messages.startFailed')),
  });

  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('el-GR');
    return contacts.filter(
      (c) => !term || `${c.name} ${c.subtitle}`.toLocaleLowerCase('el-GR').includes(term),
    );
  }, [contacts, search]);

  if (!profile) return null;

  return (
    <Screen padded={false}>
      <QueryList
        query={{ isLoading: loading, isError: error, isRefetching: false, refetch }}
        data={filtered}
        header={
          <View style={{ marginBottom: spacing.md }}>
            <SearchField
              value={search}
              onChangeText={setSearch}
              placeholder={t('messages.searchContacts')}
            />
          </View>
        }
        keyExtractor={(c) => c.id}
        emptyTitle={t('messages.contactsEmptyTitle')}
        emptyDescription={
          profile.role === 'teacher'
            ? t('messages.contactsEmptyTeacher')
            : t('messages.contactsEmptyOther')
        }
        renderItem={(contact) => (
          <ListItem
            title={contact.name}
            subtitle={contact.subtitle}
            left={<Avatar name={contact.name} size={40} />}
            onPress={() => !start.isPending && start.mutate(contact.id)}
          />
        )}
      />
    </Screen>
  );
}
