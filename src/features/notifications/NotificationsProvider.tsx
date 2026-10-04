import type { ComponentType } from 'react';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Το remote push δεν υποστηρίζεται στο Expo Go του Android (SDK 53+)· το μόνο που κάνει εκεί η
 * φόρτωση του expo-notifications είναι να εμφανίσει σφάλμα. Γι' αυτό η υλοποίηση φορτώνεται
 * μόνο όπου υποστηρίζεται (development build, παραγωγή, iOS).
 */
const supported = !(
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient && Platform.OS === 'android'
);

const Effects: ComponentType | null = supported
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports
    (require('./NotificationsEffects') as { NotificationsEffects: ComponentType })
      .NotificationsEffects
  : null;

export function NotificationsProvider() {
  return Effects ? <Effects /> : null;
}
