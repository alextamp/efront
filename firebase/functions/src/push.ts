import { logger } from 'firebase-functions';

import type { Tenant } from './tenant';

export interface PushMessage {
  title: string;
  body: string;
  /** Μπαίνει στο payload και χρησιμοποιείται από την εφαρμογή για πλοήγηση όταν πατηθεί η ειδοποίηση. */
  data: Record<string, string>;
}

const DEFAULT_URL = 'https://exp.host/--/api/v2/push/send';
const CHUNK = 100;

interface Ticket {
  status: 'ok' | 'error';
  message?: string;
  details?: { error?: string };
}

/** Στον emulator δεν στέλνουμε πραγματικά push, εκτός αν οριστεί ρητά EXPO_PUSH_URL (π.χ. σε tests). */
const pushUrl = () =>
  process.env['EXPO_PUSH_URL'] ??
  (process.env['FUNCTIONS_EMULATOR'] === 'true' ? null : DEFAULT_URL);

export const preview = (text: string, max = 140) =>
  text.length > max ? `${text.slice(0, max - 1)}…` : text;

/**
 * Στέλνει την ίδια ειδοποίηση σε χρήστες ΕΝΟΣ σχολείου (όλες τις συσκευές τους) μέσω Expo Push
 * Service. Tokens που ο Expo δηλώνει ανενεργά (DeviceNotRegistered) διαγράφονται. Δεν πετά ποτέ
 * σφάλμα: μια αποτυχία push δεν πρέπει να χαλά την ενέργεια που την προκάλεσε.
 * Επιστρέφει πόσα tokens στάλθηκαν.
 */
export async function sendPush(
  school: Tenant,
  userIds: Iterable<string>,
  message: PushMessage,
): Promise<number> {
  const url = pushUrl();
  const unique = [...new Set(userIds)];
  if (!url || unique.length === 0) return 0;

  try {
    const snapshots = await Promise.all(
      unique.map((uid) => school.collection(`users/${uid}/pushTokens`).get()),
    );
    const targets = snapshots.flatMap((snap) =>
      snap.docs.map((d) => ({ ref: d.ref, token: d.get('token') as string })),
    );
    let sent = 0;

    for (let i = 0; i < targets.length; i += CHUNK) {
      const batch = targets.slice(i, i + CHUNK);
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(
          batch.map((t) => ({
            to: t.token,
            title: message.title,
            body: message.body,
            data: message.data,
            sound: 'default',
            channelId: 'default',
            priority: 'high',
          })),
        ),
      });
      const payload = (await response.json()) as { data?: Ticket[] };
      const tickets = payload.data ?? [];
      await Promise.all(
        batch.map(async (target, index) => {
          const ticket = tickets[index];
          if (ticket?.status === 'ok') sent += 1;
          else if (ticket?.details?.error === 'DeviceNotRegistered') await target.ref.delete();
          else if (ticket) logger.warn('Αποτυχία push', { message: ticket.message });
        }),
      );
    }
    return sent;
  } catch (error) {
    logger.error('Σφάλμα αποστολής push', error);
    return 0;
  }
}
