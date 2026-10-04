import { View } from 'react-native';

import { Button } from '@/components';
import { t } from '@/i18n';
import { useTheme } from '@/theme';
import type { FileSource } from './useFileDraft';

/** Κουμπιά επιλογής πηγής αρχείου: αρχείο, φωτογραφία από τη συλλογή, κάμερα. */
export function FileSourceButtons({
  onPick,
  cameraEnabled = true,
}: {
  onPick: (source: FileSource) => void;
  cameraEnabled?: boolean;
}) {
  const { spacing } = useTheme();
  return (
    <View style={{ gap: spacing.sm }}>
      <Button
        title={t('homework.addFile')}
        variant="secondary"
        onPress={() => onPick('document')}
      />
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <View style={{ flex: 1 }}>
          <Button
            title={t('homework.addPhoto')}
            variant="secondary"
            onPress={() => onPick('photo')}
          />
        </View>
        {cameraEnabled ? (
          <View style={{ flex: 1 }}>
            <Button
              title={t('homework.takePhoto')}
              variant="secondary"
              onPress={() => onPick('camera')}
            />
          </View>
        ) : null}
      </View>
    </View>
  );
}
