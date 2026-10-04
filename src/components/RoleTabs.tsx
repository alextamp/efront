import { View } from 'react-native';
import { Tabs } from 'expo-router';

import { t, type TranslationKey } from '@/i18n';
import { useTheme } from '@/theme';
import { Text } from './Text';

export interface TabConfig {
  /** Όνομα αρχείου route μέσα στον φάκελο του ρόλου (π.χ. 'index', 'users'). */
  name: string;
  title: TranslationKey;
  /** false όταν η οθόνη έχει δικό της Stack με header (nested navigator). */
  headerShown?: boolean;
  /** Η οθόνη υπάρχει στη διαδρομή αλλά δεν εμφανίζεται ως tab (ανοίγει από αλλού). */
  hidden?: boolean;
}

/**
 * Tab bar του Notebook: μόνο κείμενο, ενεργό tab σε μπλε μελάνι με κόκκινη υπογράμμιση,
 * πάνω περίγραμμα 2px μπλε μελάνι.
 */
export function RoleTabs({
  tabs,
  badges = {},
}: {
  tabs: readonly TabConfig[];
  /** Αριθμός σε κόκκινο badge ανά όνομα tab (π.χ. αδιάβαστα μηνύματα). */
  badges?: Readonly<Record<string, number>>;
}) {
  const { colors, layout, fonts } = useTheme();
  return (
    <Tabs
      screenOptions={{
        tabBarStyle: {
          backgroundColor: colors.background,
          borderTopWidth: layout.tabBarBorderWidth,
          borderTopColor: colors.primary,
          elevation: 0,
        },
        tabBarIconStyle: { display: 'none' },
        tabBarItemStyle: { justifyContent: 'center', minHeight: layout.tabBarHeight },
        headerStyle: { backgroundColor: colors.background },
        headerTitleStyle: { color: colors.text, fontFamily: fonts.serifBold, fontSize: 22 },
        headerShadowVisible: false,
      }}
    >
      {tabs.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: t(tab.title),
            ...(tab.hidden ? { href: null } : {}),
            headerShown: tab.headerShown ?? true,
            tabBarBadge: (badges[tab.name] ?? 0) > 0 ? badges[tab.name] : undefined,
            tabBarBadgeStyle: {
              backgroundColor: colors.danger,
              color: colors.onDanger,
              fontFamily: fonts.sansBold,
            },
            tabBarLabel: ({ focused }) => (
              <View style={{ alignItems: 'center', alignSelf: 'stretch', paddingHorizontal: 2 }}>
                <Text
                  variant="tab"
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={{ color: focused ? colors.primary : colors.textMuted }}
                >
                  {t(tab.title)}
                </Text>
                <View
                  style={{
                    height: 2,
                    alignSelf: 'stretch',
                    marginTop: 3,
                    backgroundColor: focused ? colors.danger : 'transparent',
                  }}
                />
              </View>
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
