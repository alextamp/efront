import { useState } from 'react';
import { Share, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';

import { Button, Card, Text } from '@/components';
import { t } from '@/i18n';
import { useTheme } from '@/theme';

/** Εμφανίζει τα στοιχεία σύνδεσης με αντιγραφή/κοινοποίηση. Ο κωδικός δεν αποθηκεύεται πουθενά. */
export function CredentialsCard({ email, tempPassword }: { email?: string; tempPassword: string }) {
  const { spacing } = useTheme();
  const [copied, setCopied] = useState(false);

  const message = [
    email ? `${t('common.email')}: ${email}` : null,
    `${t('admin.users.tempPassword')}: ${tempPassword}`,
  ]
    .filter(Boolean)
    .join('\n');

  const copy = async () => {
    await Clipboard.setStringAsync(tempPassword);
    setCopied(true);
  };

  return (
    <Card style={{ gap: spacing.md }}>
      <Text color="textMuted">{t('admin.users.credentialsHint')}</Text>
      {email ? <Text variant="bodyStrong">{email}</Text> : null}
      <Text variant="caption" color="textMuted">
        {t('admin.users.tempPassword')}
      </Text>
      <Text
        variant="title"
        selectable
        accessibilityLabel={`${t('admin.users.tempPassword')}: ${tempPassword.split('').join(' ')}`}
        style={{ fontFamily: 'Courier', letterSpacing: 2 }}
      >
        {tempPassword}
      </Text>
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <View style={{ flex: 1 }}>
          <Button
            title={copied ? t('common.copied') : t('common.copy')}
            variant="secondary"
            onPress={() => void copy()}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            title={t('common.share')}
            variant="secondary"
            onPress={() => void Share.share({ message })}
          />
        </View>
      </View>
    </Card>
  );
}
