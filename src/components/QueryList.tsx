import type { ReactElement } from 'react';
import { FlatList, RefreshControl } from 'react-native';

import { useTheme } from '@/theme';
import { Divider } from './Divider';
import { EmptyState, ErrorState, LoadingState } from './StateView';

export interface QueryListProps<T> {
  /** Τα πεδία του TanStack Query αποτελέσματος που χρειάζονται οι καταστάσεις. */
  query: {
    isLoading: boolean;
    isError: boolean;
    isRefetching: boolean;
    refetch: () => unknown;
  };
  data: readonly T[];
  keyExtractor: (item: T) => string;
  renderItem: (item: T) => ReactElement;
  header?: ReactElement;
  emptyTitle?: string;
  emptyDescription?: string;
}

/**
 * Λίστα με όλες τις υποχρεωτικές καταστάσεις: φόρτωση, κενό, σφάλμα και pull-to-refresh.
 * Οι γραμμές χωρίζονται με διακεκομμένους διαχωριστές. Αν υπάρχουν ήδη δεδομένα (stale)
 * και αποτύχει μια ανανέωση, συνεχίζουν να εμφανίζονται.
 */
export function QueryList<T>({
  query,
  data,
  keyExtractor,
  renderItem,
  header,
  emptyTitle,
  emptyDescription,
}: QueryListProps<T>) {
  const { spacing, layout } = useTheme();

  return (
    <FlatList
      data={data}
      keyExtractor={keyExtractor}
      renderItem={({ item }) => renderItem(item)}
      ItemSeparatorComponent={Divider}
      ListHeaderComponent={header}
      ListEmptyComponent={
        query.isLoading ? (
          <LoadingState />
        ) : query.isError ? (
          <ErrorState onRetry={() => void query.refetch()} />
        ) : (
          <EmptyState title={emptyTitle} description={emptyDescription} />
        )
      }
      refreshControl={
        <RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} />
      }
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{
        paddingTop: spacing.lg,
        paddingBottom: spacing.xl,
        paddingLeft: layout.contentPaddingLeft,
        paddingRight: layout.contentPaddingRight,
        flexGrow: 1,
      }}
    />
  );
}
