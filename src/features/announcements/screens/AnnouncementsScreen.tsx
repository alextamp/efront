import { View } from 'react-native';
import { useRouter } from 'expo-router';

import { Button, QueryList, Screen } from '@/components';
import { useProfile } from '@/features/auth';
import { t } from '@/i18n';
import { confirmAction, showError } from '@/lib/confirm';
import { announcementFormHref } from '@/lib/routes';
import { useTheme } from '@/theme';
import type { Announcement } from '@/types/firestore';
import { AnnouncementNote } from '../components';
import { useAnnouncementActions, useAnnouncementClassNames, useAnnouncements } from '../hooks';
import { canManage } from '../logic';

/** Ανακοινώσεις του χρήστη. Admin/καθηγητές δημοσιεύουν· συγγραφέας και admin διαχειρίζονται. */
export function AnnouncementsScreen() {
  const profile = useProfile();
  const router = useRouter();
  const { spacing } = useTheme();
  const announcements = useAnnouncements();
  const actions = useAnnouncementActions();

  const classNames = useAnnouncementClassNames();

  if (!profile) return null;
  const canPublish = profile.role === 'admin' || profile.role === 'teacher';
  const fail = () => showError(t('authErrors.unknown'));

  const manageFor = (a: Announcement) =>
    canManage(a, profile.id, profile.role)
      ? {
          onEdit: () => router.push(announcementFormHref(profile.role, a.id)),
          onTogglePin: () =>
            actions.update.mutate(
              { id: a.id, title: a.title, body: a.body, pinned: !a.pinned },
              { onError: fail },
            ),
          onDelete: () =>
            confirmAction({
              title: t('announcements.deleteConfirmTitle'),
              message: t('announcements.deleteConfirmMessage', { name: a.title }),
              confirmLabel: t('common.delete'),
              destructive: true,
              onConfirm: () => actions.remove.mutate(a.id, { onError: fail }),
            }),
        }
      : undefined;

  const header = canPublish ? (
    <View style={{ marginBottom: spacing.md }}>
      <Button
        title={t('announcements.new')}
        onPress={() => router.push(announcementFormHref(profile.role))}
      />
    </View>
  ) : undefined;

  return (
    <Screen padded={false}>
      <QueryList
        query={announcements}
        data={announcements.data ?? []}
        header={header}
        keyExtractor={(a) => a.id}
        emptyTitle={t('announcements.emptyTitle')}
        emptyDescription={
          canPublish ? t('announcements.emptyTeacher') : t('announcements.emptyDescription')
        }
        renderItem={(a) => (
          <View style={{ marginBottom: spacing.lg }}>
            <AnnouncementNote announcement={a} classNames={classNames} manage={manageFor(a)} />
          </View>
        )}
      />
    </Screen>
  );
}
