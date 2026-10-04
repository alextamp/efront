import { TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { t } from '@/i18n';
import { minTouchTarget, useTheme } from '@/theme';

export interface SearchFieldProps {
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
}

export function SearchField({
  value,
  onChangeText,
  placeholder = t('common.search'),
}: SearchFieldProps) {
  const { colors, radius, spacing, typography, fonts } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        minHeight: minTouchTarget,
        paddingHorizontal: spacing.md,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
      }}
    >
      <Ionicons name="search" size={20} color={colors.textMuted} accessible={false} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        accessibilityLabel={placeholder}
        autoCorrect={false}
        autoCapitalize="none"
        clearButtonMode="while-editing"
        returnKeyType="search"
        style={{
          flex: 1,
          color: colors.text,
          fontFamily: fonts.sans,
          fontSize: typography.body.fontSize,
        }}
      />
    </View>
  );
}
