import { useEffect, useState } from 'react';
import {
  addDoc,
  FieldPath,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';

import {
  conversationSchema,
  messageSchema,
  type Conversation,
  type Message,
} from '@/types/firestore';
import { sortConversations } from './logic';
import { tcollection, tdoc } from '@/lib/tenant';

// Οι εκκρεμείς εγγραφές (serverTimestamp ακόμα άγνωστο) διαβάζονται με εκτίμηση ώρας,
// ώστε το μήνυμα που μόλις έστειλες να εμφανίζεται αμέσως.
const ESTIMATE = { serverTimestamps: 'estimate' } as const;

export interface ConversationsState {
  conversations: Conversation[];
  loading: boolean;
  error: boolean;
}

/** Πραγματικός χρόνος: οι συνομιλίες του χρήστη, νεότερες πρώτα. */
export function useConversationsSubscription(uid: string | undefined): ConversationsState {
  const [state, setState] = useState<ConversationsState>({
    conversations: [],
    loading: true,
    error: false,
  });

  useEffect(() => {
    if (!uid) return undefined;
    const q = query(tcollection('conversations'), where('memberIds', 'array-contains', uid));
    return onSnapshot(
      q,
      (snapshot) => {
        const list: Conversation[] = [];
        for (const d of snapshot.docs) {
          const parsed = conversationSchema.safeParse(d.data(ESTIMATE));
          if (parsed.success) list.push({ ...parsed.data, id: d.id });
          else console.warn(`Άκυρη συνομιλία ${d.id}`, parsed.error.message);
        }
        setState({ conversations: sortConversations(list), loading: false, error: false });
      },
      () => setState((s) => ({ ...s, loading: false, error: true })),
    );
  }, [uid]);

  return state;
}

export interface ThreadMessage {
  message: Message;
  /** Η εγγραφή δεν έχει επιβεβαιωθεί ακόμα από τον server (π.χ. χωρίς σύνδεση). */
  pending: boolean;
}

export interface MessagesState {
  messages: ThreadMessage[];
  loading: boolean;
  error: boolean;
}

/** Πραγματικός χρόνος: τα τελευταία `max` μηνύματα μιας συνομιλίας (νεότερα πρώτα). */
export function useMessagesSubscription(conversationId: string, max: number): MessagesState {
  const [state, setState] = useState<MessagesState>({ messages: [], loading: true, error: false });

  useEffect(() => {
    const q = query(
      tcollection('conversations', conversationId, 'messages'),
      orderBy('createdAt', 'desc'),
      limit(max),
    );
    return onSnapshot(
      q,
      { includeMetadataChanges: true },
      (snapshot) => {
        const messages: ThreadMessage[] = [];
        for (const d of snapshot.docs) {
          const parsed = messageSchema.safeParse(d.data(ESTIMATE));
          if (parsed.success) {
            messages.push({
              message: { ...parsed.data, id: d.id },
              pending: d.metadata.hasPendingWrites,
            });
          }
        }
        setState({ messages, loading: false, error: false });
      },
      () => setState((s) => ({ ...s, loading: false, error: true })),
    );
  }, [conversationId, max]);

  return state;
}

/** Στέλνει μήνυμα σε ιδιωτική συνομιλία. Δεν περιμένουμε τον server: εμφανίζεται αμέσως ως εκκρεμές. */
export function sendMessage(
  conversationId: string,
  senderId: string,
  body: string,
): Promise<unknown> {
  return addDoc(tcollection('conversations', conversationId, 'messages'), {
    senderId,
    body: body.trim(),
    createdAt: serverTimestamp(),
  });
}

/** Ο χρήστης διάβασε τη συνομιλία: ενημερώνει την απόδειξη ανάγνωσης και μηδενίζει τα αδιάβαστά του. */
export function markRead(conversationId: string, uid: string): Promise<void> {
  return updateDoc(
    tdoc('conversations', conversationId),
    new FieldPath('lastReadAt', uid),
    serverTimestamp(),
    new FieldPath('unread', uid),
    0,
  );
}
