import { View } from 'react-native';

import { Text } from '@/components';
import { t } from '@/i18n';
import { formatDate } from '@/lib/date';
import { useTheme } from '@/theme';
import type { Message } from '@/types/firestore';

export interface MessageBubbleProps {
  message: Message;
  mine: boolean;
  /** Όνομα αποστολέα (εμφανίζεται στα νήματα τμήματος για μηνύματα άλλων). */
  senderName?: string;
  pending: boolean;
  /** Κείμενο κάτω από το μήνυμα μου: "Στάλθηκε", "Διαβάστηκε"… (μόνο στο τελευταίο δικό μου). */
  receipt?: string;
}

/** Μήνυμα: δικά μου σε μπλε μελάνι δεξιά, των άλλων σε "λευκό χαρτί" αριστερά. */
export function MessageBubble({ message, mine, senderName, pending, receipt }: MessageBubbleProps) {
  const { colors, spacing, radius } = useTheme();
  const time = formatDate(message.createdAt, 'HH:mm');
  const status = pending ? t('messages.sending') : receipt;

  return (
    <View
      accessible
      accessibilityLabel={`${mine ? t('messages.you') : (senderName ?? '')}, ${time}. ${message.body}${status ? `. ${status}` : ''}`}
      style={{
        alignSelf: mine ? 'flex-end' : 'flex-start',
        maxWidth: '85%',
        marginVertical: spacing.xs,
      }}
    >
      <View
        style={{
          backgroundColor: mine ? colors.primaryTint : colors.surface,
          borderColor: mine ? colors.primary : colors.border,
          borderWidth: 1,
          borderRadius: radius.md,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.sm,
          gap: 2,
        }}
      >
        {!mine && senderName ? (
          <Text variant="caption" color="danger" style={{ fontWeight: '700' }}>
            {senderName}
          </Text>
        ) : null}
        <Text selectable>{message.body}</Text>
        <Text variant="caption" color="textMuted" style={{ alignSelf: 'flex-end' }}>
          {time}
        </Text>
      </View>
      {mine && status ? (
        <Text variant="caption" color="textMuted" style={{ alignSelf: 'flex-end', marginTop: 2 }}>
          {status}
        </Text>
      ) : null}
    </View>
  );
}
