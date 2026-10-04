import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  TextInput,
  View,
} from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { isToday, isYesterday } from 'date-fns';
import { useMutation } from '@tanstack/react-query';

import {
  EmptyState,
  ErrorState,
  LoadingState,
  NotebookBackground,
  Screen,
  Text,
} from '@/components';
import { useProfile } from '@/features/auth';
import { t } from '@/i18n';
import { showError } from '@/lib/confirm';
import { formatDate } from '@/lib/date';
import { sendClassBroadcast } from '@/lib/functions';
import { minTouchTarget, useTheme } from '@/theme';
import { MessageBubble } from '../components/MessageBubble';
import { conversationTitle, readersOf, threadItems, unreadCount } from '../logic';
import { useMessages } from '../MessagesProvider';
import { markRead, sendMessage, useMessagesSubscription } from '../realtime';

const PAGE = 30;

function dayLabel(date: Date): string {
  if (isToday(date)) return t('messages.today');
  if (isYesterday(date)) return t('messages.yesterday');
  return formatDate(date, 'EEEE d MMMM');
}

/** Νήμα συνομιλίας σε πραγματικό χρόνο: φούσκες, ώρες, ημέρες, αποδείξεις ανάγνωσης, αποστολή. */
export function ThreadScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const profile = useProfile();
  const { colors, spacing, radius, layout, fonts, typography } = useTheme();
  const { conversations, loading: conversationsLoading } = useMessages();
  const conversation = conversations.find((c) => c.id === id);
  const [max, setMax] = useState(PAGE);
  const thread = useMessagesSubscription(id, max);
  const [text, setText] = useState('');

  const uid = profile?.id ?? '';
  const unread = conversation ? unreadCount(conversation, uid) : 0;
  const newestId = thread.messages[0]?.message.id;

  // Όσο η οθόνη είναι ανοιχτή, τα νέα μηνύματα θεωρούνται διαβασμένα.
  useEffect(() => {
    if (uid && unread > 0) markRead(id, uid).catch(() => undefined);
  }, [id, uid, unread, newestId]);

  const broadcast = useMutation({
    mutationFn: (input: { classId: string; body: string }) => sendClassBroadcast(input),
    onError: () => showError(t('messages.sendFailed')),
  });

  const items = useMemo(
    () => threadItems(thread.messages.map((m) => m.message)),
    [thread.messages],
  );
  const pendingIds = useMemo(
    () => new Set(thread.messages.filter((m) => m.pending).map((m) => m.message.id)),
    [thread.messages],
  );

  if (!profile) return null;
  if (conversationsLoading || thread.loading)
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );
  if (!conversation || thread.error) {
    return (
      <Screen>
        <ErrorState title={t('messages.notFound')} description="" />
      </Screen>
    );
  }

  const isBroadcast = conversation.type === 'broadcast';
  const canWrite = !isBroadcast || profile.role === 'teacher';
  const title = conversationTitle(conversation, uid, t('messages.title'));
  const lastMine = thread.messages.find((m) => m.message.senderId === uid)?.message;

  const receiptFor = (messageId: string, message: (typeof items)[number] & { kind: 'message' }) => {
    if (messageId !== lastMine?.id) return undefined;
    const readers = readersOf(conversation, message.message);
    if (readers === 0) return t('messages.sent');
    return isBroadcast ? t('messages.readBy', { count: readers }) : t('messages.read');
  };

  const send = () => {
    const body = text.trim();
    if (!body) return;
    setText('');
    if (isBroadcast) {
      if (conversation.classId) broadcast.mutate({ classId: conversation.classId, body });
      return;
    }
    sendMessage(id, uid, body).catch(() => {
      setText(body);
      Alert.alert(t('states.errorTitle'), t('messages.sendFailed'));
    });
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen options={{ title }} />
      <NotebookBackground />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}
      >
        {items.length === 0 ? (
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <EmptyState title={t('messages.emptyThread')} />
          </View>
        ) : (
          <FlatList
            inverted
            data={items}
            keyExtractor={(item) => (item.kind === 'message' ? item.message.id : `day-${item.key}`)}
            onEndReached={() => thread.messages.length >= max && setMax((m) => m + PAGE)}
            onEndReachedThreshold={0.4}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              paddingVertical: spacing.md,
              paddingLeft: layout.contentPaddingLeft,
              paddingRight: layout.contentPaddingRight,
            }}
            renderItem={({ item }) =>
              item.kind === 'day' ? (
                <View style={{ alignItems: 'center', marginVertical: spacing.md }}>
                  <Text variant="date" color="textMuted">
                    {dayLabel(item.date)}
                  </Text>
                </View>
              ) : (
                <MessageBubble
                  message={item.message}
                  mine={item.message.senderId === uid}
                  senderName={
                    isBroadcast ? conversation.participants[item.message.senderId]?.name : undefined
                  }
                  pending={pendingIds.has(item.message.id)}
                  receipt={receiptFor(item.message.id, item)}
                />
              )
            }
          />
        )}

        {canWrite ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'flex-end',
              gap: spacing.sm,
              paddingVertical: spacing.sm,
              paddingLeft: layout.contentPaddingLeft,
              paddingRight: layout.contentPaddingRight,
              backgroundColor: colors.background,
              borderTopWidth: 1,
              borderTopColor: colors.border,
            }}
          >
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder={t('messages.placeholder')}
              placeholderTextColor={colors.textMuted}
              accessibilityLabel={t('messages.placeholder')}
              multiline
              maxLength={2000}
              style={{
                flex: 1,
                maxHeight: 120,
                minHeight: minTouchTarget,
                color: colors.text,
                fontFamily: fonts.sans,
                fontSize: typography.body.fontSize,
                backgroundColor: colors.surface,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: radius.md,
                paddingHorizontal: spacing.md,
                paddingTop: spacing.md,
                paddingBottom: spacing.md,
              }}
            />
            <Pressable
              onPress={send}
              disabled={text.trim().length === 0 || broadcast.isPending}
              accessibilityRole="button"
              accessibilityLabel={t('messages.send')}
              style={{
                width: minTouchTarget,
                height: minTouchTarget,
                borderRadius: radius.md,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: colors.primary,
                opacity: text.trim().length === 0 ? 0.4 : 1,
              }}
            >
              <Ionicons name="send" size={22} color={colors.onPrimary} />
            </Pressable>
          </View>
        ) : (
          <View style={{ padding: spacing.md, paddingLeft: layout.contentPaddingLeft }}>
            <Text variant="note" color="textMuted">
              {t('messages.broadcastReadOnly')}
            </Text>
          </View>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}
