import { useState } from 'react';
import { Modal, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, NotebookBackground, Text, TextField } from '@/components';
import { t } from '@/i18n';
import { useTheme } from '@/theme';

export interface EnrollSheetProps {
  visible: boolean;
  courseName: string;
  loading: boolean;
  error: string | null;
  onCancel: () => void;
  onSubmit: (code: string) => void;
}

/** Παράθυρο εισαγωγής κωδικού εγγραφής για μαθήματα με κωδικό. */
export function EnrollSheet({
  visible,
  courseName,
  loading,
  error,
  onCancel,
  onSubmit,
}: EnrollSheetProps) {
  const { colors, spacing, layout } = useTheme();
  const [code, setCode] = useState('');

  const cancel = () => {
    setCode('');
    onCancel();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={cancel}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
        <NotebookBackground />
        <View
          style={{
            flex: 1,
            gap: spacing.lg,
            paddingVertical: spacing.xl,
            paddingLeft: layout.contentPaddingLeft,
            paddingRight: layout.contentPaddingRight,
          }}
        >
          <Text variant="heading" accessibilityRole="header">
            {t('courses.enrollTitle')}
          </Text>
          <Text variant="subheading">{courseName}</Text>
          <TextField
            label={t('courses.enterCode')}
            value={code}
            onChangeText={setCode}
            autoCapitalize="characters"
            autoCorrect={false}
            autoFocus
            returnKeyType="go"
            onSubmitEditing={() => code.trim() && onSubmit(code.trim())}
          />
          {error ? (
            <Text color="danger" accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : null}
          <Button
            title={t('courses.enroll')}
            loading={loading}
            disabled={code.trim().length === 0}
            onPress={() => onSubmit(code.trim())}
          />
          <Button title={t('common.cancel')} variant="ghost" onPress={cancel} />
        </View>
      </SafeAreaView>
    </Modal>
  );
}
