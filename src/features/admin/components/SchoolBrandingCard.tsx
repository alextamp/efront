import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useMutation } from '@tanstack/react-query';

import { Button, Card, SchoolLogo, SectionTitle, Text, TextField } from '@/components';
import { useSchool } from '@/features/auth';
import { t } from '@/i18n';
import { showError } from '@/lib/confirm';
import { applyAccent, darkColors, isHexColor, lightColors, useTheme } from '@/theme';
import { chooseAndUploadLogo, saveBranding } from '../branding';

const SWATCHES = [
  '#1D3E8A',
  '#1F6B3A',
  '#8A1D3E',
  '#5B2D8A',
  '#0F6B6B',
  '#A4521A',
  '#3D4A66',
  '#B3262F',
];

/** Για τον admin του σχολείου: λογότυπο και χρώμα που βλέπουν όλοι οι χρήστες. */
export function SchoolBrandingCard() {
  const school = useSchool();
  const { colors, spacing, radius, isDark, fonts } = useTheme();
  const [accent, setAccent] = useState<string | null>(null);
  const [logo, setLogo] = useState<string | null | undefined>(undefined);

  const save = useMutation({
    mutationFn: saveBranding,
    onError: () => showError(t('branding.uploadFailed')),
  });
  const upload = useMutation({
    mutationFn: chooseAndUploadLogo,
    onSuccess: (url) => url && setLogo(url),
    onError: (error) =>
      showError(
        error instanceof Error && error.message === 'logo-too-big'
          ? t('branding.logoTooBig')
          : t('branding.uploadFailed'),
      ),
  });

  if (!school) return null;

  const currentAccent = (accent ?? school.accentColor).toUpperCase();
  const currentLogo = logo === undefined ? (school.logoUrl ?? null) : logo;
  const valid = isHexColor(currentAccent);
  const dirty =
    currentAccent !== school.accentColor.toUpperCase() || currentLogo !== (school.logoUrl ?? null);

  // Προεπισκόπηση με τη διόρθωση αντίθεσης που θα εφαρμοστεί πραγματικά.
  const preview = valid
    ? applyAccent(isDark ? darkColors : lightColors, currentAccent, isDark)
    : colors;
  const adjusted =
    valid &&
    preview.primary.toUpperCase() !== currentAccent &&
    currentAccent !== lightColors.primary;

  return (
    <Card style={{ gap: spacing.md }}>
      <SectionTitle>{t('branding.title')}</SectionTitle>
      <Text variant="caption" color="textMuted">
        {t('branding.hint')}
      </Text>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <SchoolLogo name={school.name} logoUrl={currentLogo} size={64} />
        <View style={{ flex: 1, gap: spacing.xs }}>
          <Button
            title={t('branding.changeLogo')}
            variant="secondary"
            loading={upload.isPending}
            onPress={() => upload.mutate()}
          />
          {currentLogo ? (
            <Button
              title={t('branding.removeLogo')}
              variant="ghost"
              onPress={() => setLogo(null)}
            />
          ) : null}
        </View>
      </View>

      <Text variant="bodyStrong">{t('branding.accent')}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {SWATCHES.map((color) => {
          const selected = currentAccent === color;
          return (
            <Pressable
              key={color}
              onPress={() => setAccent(color)}
              accessibilityRole="button"
              accessibilityLabel={`${t('branding.accent')} ${color}`}
              accessibilityState={{ selected }}
              style={{
                width: 48,
                height: 48,
                borderRadius: radius.pill,
                backgroundColor: color,
                borderWidth: selected ? 4 : 1,
                borderColor: selected ? colors.text : colors.border,
              }}
            />
          );
        })}
      </View>
      <TextField
        label={t('branding.hex')}
        value={accent ?? school.accentColor}
        onChangeText={(value) => setAccent(value.startsWith('#') ? value : `#${value}`)}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={7}
        error={valid ? undefined : t('branding.invalidHex')}
      />

      {valid ? (
        <View style={{ gap: spacing.sm }}>
          <Text variant="bodyStrong">{t('branding.preview')}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            <View
              style={{
                backgroundColor: preview.primary,
                borderRadius: radius.md,
                paddingHorizontal: spacing.lg,
                paddingVertical: spacing.sm,
              }}
            >
              <Text variant="button" style={{ color: preview.onPrimary }}>
                {t('branding.sampleButton')}
              </Text>
            </View>
            <View
              style={{ borderTopWidth: 2, borderTopColor: preview.primary, paddingTop: spacing.xs }}
            >
              <Text variant="tab" style={{ color: preview.primary, fontFamily: fonts.sansBold }}>
                {t('branding.sampleTab')}
              </Text>
              <View style={{ height: 2, backgroundColor: colors.danger, marginTop: 3 }} />
            </View>
            <View
              style={{
                backgroundColor: preview.primaryTint,
                borderRadius: radius.pill,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.xs,
              }}
            >
              <Text
                variant="caption"
                style={{ color: preview.onPrimaryTint, fontFamily: fonts.sansBold }}
              >
                {school.name}
              </Text>
            </View>
          </View>
          {adjusted ? (
            <Text variant="caption" color="textMuted">
              {t('branding.adjusted')}
            </Text>
          ) : null}
        </View>
      ) : null}

      <Button
        title={t('branding.save')}
        loading={save.isPending}
        disabled={!valid || !dirty}
        onPress={() =>
          save.mutate(
            { accentColor: currentAccent, logoUrl: currentLogo },
            {
              onSuccess: () => {
                setAccent(null);
                setLogo(undefined);
              },
            },
          )
        }
      />
    </Card>
  );
}
