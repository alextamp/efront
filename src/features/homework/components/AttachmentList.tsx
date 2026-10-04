import { View } from 'react-native';

import { Button, Divider, ListItem } from '@/components';
import { t } from '@/i18n';
import { showError } from '@/lib/confirm';
import { openAttachment } from '@/lib/upload';
import type { Attachment } from '@/types/firestore';

const kb = (bytes: number) =>
  bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;

/** Λίστα συνημμένων· πατώντας ανοίγει το αρχείο. Με onRemove εμφανίζεται κουμπί αφαίρεσης. */
export function AttachmentList({
  attachments,
  onRemove,
}: {
  attachments: readonly Pick<Attachment, 'path' | 'name' | 'size'>[];
  onRemove?: (path: string) => void;
}) {
  return (
    <View>
      {attachments.map((a, index) => (
        <View key={a.path}>
          {index > 0 ? <Divider /> : null}
          <ListItem
            title={a.name}
            subtitle={kb(a.size)}
            right={
              onRemove ? (
                <Button
                  title={t('homework.removeFile')}
                  variant="ghost"
                  onPress={() => onRemove(a.path)}
                />
              ) : undefined
            }
            onPress={
              onRemove
                ? undefined
                : () => void openAttachment(a).catch(() => showError(t('homework.openFileFailed')))
            }
          />
        </View>
      ))}
    </View>
  );
}
