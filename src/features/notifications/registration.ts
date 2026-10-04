import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { serverTimestamp, setDoc } from 'firebase/firestore';
import { Platform } from 'react-native';

import { setRegisteredToken } from './pushToken';
import { tdoc } from '@/lib/tenant';

export type RegistrationResult = 'registered' | 'denied' | 'unavailable';

/** Ο Expo χρειάζεται το project id του EAS (app.json → extra.eas.projectId, ορίζεται με `eas init`). */
const projectId = (): string | undefined =>
  (Constants.expoConfig?.extra?.['eas'] as { projectId?: string } | undefined)?.projectId ??
  Constants.easConfig?.projectId;

/**
 * Ζητά άδεια ειδοποιήσεων και αποθηκεύει το Expo push token της συσκευής στο προφίλ του χρήστη
 * (users/{uid}/pushTokens/{token}). Επιστρέφει 'unavailable' όπου δεν υποστηρίζονται remote push
 * (web, Expo Go στο Android, project χωρίς EAS id) αντί να πετά σφάλμα.
 */
export async function registerForPush(uid: string): Promise<RegistrationResult> {
  if (Platform.OS === 'web') return 'unavailable';
  const id = projectId();
  if (!id) {
    console.info(
      'Push: λείπει το EAS projectId (τρέξε `eas init`)· οι ειδοποιήσεις είναι ανενεργές.',
    );
    return 'unavailable';
  }

  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Γενικές ειδοποιήσεις',
        importance: Notifications.AndroidImportance.HIGH,
        lightColor: '#1D3E8A',
      });
    }

    let permission = await Notifications.getPermissionsAsync();
    if (!permission.granted && permission.canAskAgain) {
      permission = await Notifications.requestPermissionsAsync();
    }
    if (!permission.granted) return 'denied';

    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId: id });
    await setDoc(tdoc('users', uid, 'pushTokens', token), {
      token,
      platform: Platform.OS === 'ios' ? 'ios' : 'android',
      updatedAt: serverTimestamp(),
    });
    setRegisteredToken(token);
    return 'registered';
  } catch (error) {
    console.warn('Push: αποτυχία εγγραφής ειδοποιήσεων', error);
    return 'unavailable';
  }
}
