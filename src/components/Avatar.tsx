import { Image, View } from 'react-native';

import { useTheme } from '@/theme';
import { Text } from './Text';

export interface AvatarProps {
  name: string;
  uri?: string | null;
  size?: number;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.charAt(0) ?? '';
  const last = parts.length > 1 ? (parts[parts.length - 1]?.charAt(0) ?? '') : '';
  return (first + last).toLocaleUpperCase('el-GR');
}

export function Avatar({ name, uri, size = 44 }: AvatarProps) {
  const { colors } = useTheme();
  const box = { width: size, height: size, borderRadius: size / 2 };

  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={[box, { backgroundColor: colors.surfaceAlt }]}
        accessibilityLabel={name}
      />
    );
  }

  return (
    <View
      accessible
      accessibilityLabel={name}
      style={[
        box,
        { backgroundColor: colors.primaryTint, alignItems: 'center', justifyContent: 'center' },
      ]}
    >
      <Text variant="bodyStrong" style={{ color: colors.onPrimaryTint, fontSize: size * 0.38 }}>
        {initials(name)}
      </Text>
    </View>
  );
}
