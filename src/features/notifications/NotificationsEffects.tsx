import { useEffect } from 'react';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';

import { useProfile } from '@/features/auth';
import { registerForPush } from './registration';
import { hrefForNotification } from './routing';

// Στο foreground οι ειδοποιήσεις εμφανίζονται ως banner και μπαίνουν στη λίστα ειδοποιήσεων.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

/** Εγγραφή token μετά τη σύνδεση και πλοήγηση όταν ο χρήστης πατήσει μια ειδοποίηση. */
export function NotificationsEffects() {
  const profile = useProfile();
  const router = useRouter();
  const last = Notifications.useLastNotificationResponse();
  const uid = profile?.id;
  const role = profile?.role;

  useEffect(() => {
    if (uid) void registerForPush(uid);
  }, [uid]);

  useEffect(() => {
    if (!role || !last || last.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const href = hrefForNotification(role, last.notification.request.content.data);
    if (href) router.push(href);
    // Ώστε το ίδιο πάτημα να μη χειριστεί ξανά (π.χ. μετά από επαναφόρτωση).
    void Notifications.clearLastNotificationResponseAsync();
  }, [last, role, router]);

  return null;
}
