import { View } from 'react-native';
import { useRouter } from 'expo-router';

import { Button, SectionTitle } from '@/components';
import { useProfile } from '@/features/auth';
import { t } from '@/i18n';
import { announcementsHref } from '@/lib/routes';
import { useTheme } from '@/theme';
import { AnnouncementNote } from './components';
import { useAnnouncementClassNames, useAnnouncements } from './hooks';

/** Οι τελευταίες (καρφιτσωμένες πρώτα) ανακοινώσεις στην αρχική οθόνη, με σύνδεσμο προς όλες. */
export function LatestAnnouncements({ count = 3 }: { count?: number }) {
  const profile = useProfile();
  const router = useRouter();
  const { spacing } = useTheme();
  const announcements = useAnnouncements();
  const classNames = useAnnouncementClassNames();
  const items = (announcements.data ?? []).slice(0, count);

  if (!profile || items.length === 0) return null;

  return (
    <View style={{ gap: spacing.md }}>
      <SectionTitle>{t('announcements.latest')}</SectionTitle>
      {items.map((a) => (
        <AnnouncementNote key={a.id} announcement={a} classNames={classNames} />
      ))}
      <Button
        title={t('announcements.seeAll')}
        variant="ghost"
        onPress={() => router.push(announcementsHref(profile.role))}
      />
    </View>
  );
}
