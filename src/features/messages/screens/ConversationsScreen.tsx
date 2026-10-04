import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { isToday, isYesterday } from 'date-fns';

import { Badge, Button, Divider, QueryList, Screen, Text } from '@/components';
import { useProfile } from '@/features/auth';
import { t } from '@/i18n';
import { formatDate } from '@/lib/date';
import { messageThreadHref, newMessageHref } from '@/lib/routes';
import { minTouchTarget, useTheme } from '@/theme';
import type { Conversation } from '@/types/firestore';
import { conversationTitle, unreadCount } from '../logic';
import { useMessages } from '../MessagesProvider';

function shortTime(date: Date): string {
  if (isToday(date)) return formatDate(date, 'HH:mm');
  if (isYesterday(date)) return t('messages.yesterday');
  return formatDate(date, 'd/M');
}

/** Λίστα συνομιλιών σε πραγματικό χρόνο, με badge αδιάβαστων ανά συνομιλία. */
export function ConversationsScreen() {
  const profile = useProfile();
  const router = useRouter();
  const { spacing } = useTheme();
  const { conversations, loading, error } = useMessages();

  if (!profile) return null;
  const role = profile.role;

  const header = (
    <View style={{ gap: spacing.sm, marginBottom: spacing.md }}>
      <Button title={t('messages.new')} onPress={() => router.push(newMessageHref(role))} />
      {role === 'teacher' ? (
        <Button
          title={t('messages.toClass')}
          variant="secondary"
          onPress={() => router.push('/teacher/messages/broadcast')}
        />
      ) : null}
    </View>
  );

  const row = (c: Conversation) => {
    const unread = unreadCount(c, profile.id);
    const title = conversationTitle(c, profile.id, t('common.none'));
    const last = c.lastMessage;
    const mine = last?.senderId === profile.id;
    const sender =
      last && !mine && c.type === 'broadcast' ? c.participants[last.senderId]?.name : undefined;
    return (
      <Pressable
        onPress={() => router.push(messageThreadHref(role, c.id))}
        accessibilityRole="button"
        accessibilityLabel={`${title}${unread ? `, ${t('messages.unreadTotal', { count: unread })}` : ''}${last ? `. ${last.text}` : ''}`}
        style={{
          minHeight: minTouchTarget + 12,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.md,
          paddingVertical: spacing.md,
        }}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <Text
              variant={unread ? 'subheading' : 'bodyStrong'}
              numberOfLines={1}
              style={{ flexShrink: 1 }}
            >
              {title}
            </Text>
            {c.type === 'broadcast' ? <Badge label={t('messages.classNote')} /> : null}
          </View>
          {last ? (
            <Text variant="caption" color={unread ? 'text' : 'textMuted'} numberOfLines={2}>
              {mine ? `${t('messages.you')}: ` : sender ? `${sender}: ` : ''}
              {last.text}
            </Text>
          ) : null}
        </View>
        <View style={{ alignItems: 'flex-end', gap: spacing.xs }}>
          {last ? (
            <Text variant="date" color="textMuted">
              {shortTime(last.at)}
            </Text>
          ) : null}
          {unread > 0 ? <Badge label={String(unread)} tone="danger" /> : null}
        </View>
      </Pressable>
    );
  };

  return (
    <Screen padded={false}>
      <QueryList
        // Η λίστα ενημερώνεται μόνη της σε πραγματικό χρόνο· το pull-to-refresh δεν χρειάζεται δεδομένα.
        query={{
          isLoading: loading,
          isError: error,
          isRefetching: false,
          refetch: () => undefined,
        }}
        data={conversations}
        header={header}
        keyExtractor={(c) => c.id}
        emptyTitle={t('messages.emptyTitle')}
        emptyDescription={t('messages.emptyDescription')}
        renderItem={(c) => (
          <View>
            {row(c)}
            <Divider />
          </View>
        )}
      />
    </Screen>
  );
}
