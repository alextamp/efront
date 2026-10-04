import { ActivityIndicator, View } from 'react-native';
import type { ComponentProps } from 'react';
import { Ionicons } from '@expo/vector-icons';

import { t } from '@/i18n';
import { useTheme } from '@/theme';
import { Button } from './Button';
import { Text } from './Text';

type IconName = ComponentProps<typeof Ionicons>['name'];

interface StateViewProps {
  icon: IconName;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}

function StateView({ icon, title, description, actionLabel, onAction }: StateViewProps) {
  const { colors, spacing } = useTheme();
  return (
    <View
      accessible
      accessibilityRole="summary"
      style={{ alignItems: 'center', padding: spacing.xxl, gap: spacing.md }}
    >
      <Ionicons name={icon} size={48} color={colors.textMuted} />
      <Text variant="subheading" style={{ textAlign: 'center' }}>
        {title}
      </Text>
      {description ? (
        <Text color="textMuted" style={{ textAlign: 'center' }}>
          {description}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <Button title={actionLabel} onPress={onAction} variant="secondary" />
      ) : null}
    </View>
  );
}

export interface EmptyStateProps {
  title?: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({ title = t('states.emptyTitle'), ...rest }: EmptyStateProps) {
  return <StateView icon="file-tray-outline" title={title} {...rest} />;
}

export interface ErrorStateProps {
  title?: string;
  description?: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = t('states.errorTitle'),
  description = t('states.errorMessage'),
  onRetry,
}: ErrorStateProps) {
  return (
    <StateView
      icon="alert-circle-outline"
      title={title}
      description={description}
      actionLabel={onRetry ? t('common.retry') : undefined}
      onAction={onRetry}
    />
  );
}

export function LoadingState({ label = t('common.loading') }: { label?: string }) {
  const { spacing } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={label}
      accessibilityState={{ busy: true }}
      style={{ alignItems: 'center', padding: spacing.xxl }}
    >
      <ActivityIndicator size="large" />
    </View>
  );
}
