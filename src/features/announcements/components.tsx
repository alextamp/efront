import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Button, StickyNote, Text } from '@/components';
import { t } from '@/i18n';
import { formatDate } from '@/lib/date';
import { useTheme } from '@/theme';
import type { Announcement } from '@/types/firestore';
import { audienceLabel } from './logic';

export interface AnnouncementNoteProps {
  announcement: Announcement;
  classNames: ReadonlyMap<string, string>;
  /** Ο χρήστης μπορεί να επεξεργαστεί/διαγράψει/καρφιτσώσει. */
  manage?: { onEdit: () => void; onDelete: () => void; onTogglePin: () => void };
}

/** Μία ανακοίνωση ως κίτρινο χαρτάκι· οι καρφιτσωμένες έχουν πινέζα. */
export function AnnouncementNote({ announcement: a, classNames, manage }: AnnouncementNoteProps) {
  const { colors, spacing } = useTheme();
  return (
    <StickyNote seed={a.id}>
      <View style={{ gap: spacing.xs }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          {a.pinned ? (
            <Ionicons
              name="pin"
              size={20}
              color={colors.danger}
              accessibilityLabel={t('announcements.pinned')}
            />
          ) : null}
          <Text
            variant="subheading"
            style={{ color: colors.onSticky, flex: 1 }}
            accessibilityRole="header"
          >
            {a.title}
          </Text>
        </View>
        <Text variant="note" style={{ color: colors.onSticky }}>
          {a.body}
        </Text>
        <Text variant="caption" style={{ color: colors.onSticky, opacity: 0.8 }}>
          {[
            audienceLabel(a, classNames),
            a.authorName ? t('announcements.by', { name: a.authorName }) : null,
            formatDate(a.createdAt, 'd MMM yyyy'),
          ]
            .filter(Boolean)
            .join(' · ')}
        </Text>
        {manage ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
            <Button
              title={a.pinned ? t('announcements.unpin') : t('announcements.pin')}
              variant="ghost"
              onPress={manage.onTogglePin}
            />
            <Button title={t('common.edit')} variant="ghost" onPress={manage.onEdit} />
            <Button title={t('common.delete')} variant="ghost" onPress={manage.onDelete} />
          </View>
        ) : null}
      </View>
    </StickyNote>
  );
}
