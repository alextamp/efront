import { useState } from 'react';
import { Image, View } from 'react-native';

import { useTheme } from '@/theme';
import { Text } from './Text';

export interface SchoolLogoProps {
  name: string;
  logoUrl?: string | null;
  size?: number;
}

/** Αρχικά του σχολείου, π.χ. «Φροντιστήριο Δοκιμής» → «ΦΔ». */
export function schoolInitials(name: string): string {
  const letters = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word.charAt(0));
  return letters.join('').toLocaleUpperCase('el-GR');
}

/** Λογότυπο σχολείου· αν λείπει ή δεν φορτώνει, εμφανίζονται τα αρχικά σε κύκλο του χρώματος του σχολείου. */
export function SchoolLogo({ name, logoUrl, size = 44 }: SchoolLogoProps) {
  const { colors, radius } = useTheme();
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  if (logoUrl && failedUrl !== logoUrl) {
    return (
      <Image
        source={{ uri: logoUrl }}
        accessibilityLabel={`Λογότυπο: ${name}`}
        onError={() => setFailedUrl(logoUrl)}
        style={{
          width: size,
          height: size,
          borderRadius: radius.md,
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: colors.border,
        }}
      />
    );
  }

  return (
    <View
      accessible
      accessibilityLabel={name}
      style={{
        width: size,
        height: size,
        borderRadius: radius.md,
        backgroundColor: colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text
        variant="subheading"
        style={{ color: colors.onPrimary, fontSize: size * 0.38, lineHeight: size * 0.5 }}
      >
        {schoolInitials(name)}
      </Text>
    </View>
  );
}
