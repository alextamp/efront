import { createContext, useContext, useMemo, type ReactNode } from 'react';

import { useProfile } from '@/features/auth';
import { RoleTabs, type TabConfig } from '@/components';
import type { Conversation } from '@/types/firestore';
import { totalUnread } from './logic';
import { useConversationsSubscription } from './realtime';

interface MessagesContextValue {
  conversations: Conversation[];
  loading: boolean;
  error: boolean;
  unreadTotal: number;
}

const MessagesContext = createContext<MessagesContextValue | null>(null);

/** Μία συνδρομή πραγματικού χρόνου για όλες τις οθόνες μηνυμάτων και το badge του tab. */
export function MessagesProvider({ children }: { children: ReactNode }) {
  const profile = useProfile();
  const state = useConversationsSubscription(profile?.id);
  const value = useMemo<MessagesContextValue>(
    () => ({ ...state, unreadTotal: profile ? totalUnread(state.conversations, profile.id) : 0 }),
    [state, profile],
  );
  return <MessagesContext.Provider value={value}>{children}</MessagesContext.Provider>;
}

export function useMessages(): MessagesContextValue {
  const value = useContext(MessagesContext);
  if (!value) throw new Error('useMessages πρέπει να χρησιμοποιείται μέσα σε MessagesProvider');
  return value;
}

/** Tabs ρόλου με badge αδιάβαστων στο tab «Μηνύματα». */
export function MessagingTabs({ tabs }: { tabs: readonly TabConfig[] }) {
  const { unreadTotal } = useMessages();
  return <RoleTabs tabs={tabs} badges={{ messages: unreadTotal }} />;
}
