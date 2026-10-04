import { Alert } from 'react-native';

import { t } from '@/i18n';

/** Διάλογος επιβεβαίωσης για ενέργειες που αλλάζουν δεδομένα. */
export function confirmAction(options: {
  title: string;
  message: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => void;
}): void {
  Alert.alert(options.title, options.message, [
    { text: t('common.cancel'), style: 'cancel' },
    {
      text: options.confirmLabel,
      style: options.destructive ? 'destructive' : 'default',
      onPress: options.onConfirm,
    },
  ]);
}

export function showError(message: string): void {
  Alert.alert(t('states.errorTitle'), message);
}
