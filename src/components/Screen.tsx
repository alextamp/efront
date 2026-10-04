import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';
import { NotebookBackground } from './NotebookBackground';

export interface ScreenProps {
  children: ReactNode;
  /** Αν είναι true, το περιεχόμενο γίνεται scrollable. */
  scroll?: boolean;
  /** Pull-to-refresh: ενεργοποιείται όταν δοθεί onRefresh (απαιτεί scroll). */
  refreshing?: boolean;
  onRefresh?: () => void;
  /** Ποιες άκρες προστατεύονται από το safe area (τα tabs/headers καλύπτουν ήδη κάποιες). */
  edges?: readonly Edge[];
  /**
   * Αν είναι false, το περιεχόμενο δεν παίρνει περιθώρια (π.χ. όταν η οθόνη περιέχει λίστα
   * που βάζει μόνη της τα δικά της). Το φόντο τετραδίου εμφανίζεται πάντα.
   */
  padded?: boolean;
}

/** Βασική οθόνη: χαρτί με γραμμές, κόκκινο περιθώριο και περιεχόμενο από τα 60px. */
export function Screen({
  children,
  scroll = false,
  refreshing = false,
  onRefresh,
  edges = ['left', 'right'],
  padded = true,
}: ScreenProps) {
  const { colors, spacing, layout } = useTheme();
  const padding = padded
    ? {
        paddingTop: spacing.lg,
        paddingBottom: spacing.lg,
        paddingLeft: layout.contentPaddingLeft,
        paddingRight: layout.contentPaddingRight,
      }
    : {};

  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: colors.background }}>
      <NotebookBackground />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {scroll ? (
          <ScrollView
            contentContainerStyle={{ ...padding, gap: spacing.lg, flexGrow: 1 }}
            keyboardShouldPersistTaps="handled"
            refreshControl={
              onRefresh ? (
                <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
              ) : undefined
            }
          >
            {children}
          </ScrollView>
        ) : (
          <View style={{ flex: 1, ...padding, gap: spacing.lg }}>{children}</View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
