import { Button, ErrorState, Screen } from '@/components';
import { t, type TranslationKey } from '@/i18n';
import { signOutUser } from '../api';
import { useAuthStore, type BlockedReason } from '../store';

const messages: Record<BlockedReason, TranslationKey> = {
  noProfile: 'auth.blockedNoProfile',
  inactive: 'auth.blockedInactive',
  loadFailed: 'auth.blockedLoadFailed',
  noSchool: 'auth.blockedNoSchool',
  superAdmin: 'auth.blockedSuperAdmin',
  suspended: 'auth.blockedSuspended',
};

export function BlockedScreen() {
  const reason = useAuthStore((s) => (s.status === 'blocked' ? s.reason : 'noProfile'));
  return (
    <Screen edges={['top', 'bottom', 'left', 'right']}>
      <ErrorState title={t('auth.blockedTitle')} description={t(messages[reason])} />
      <Button title={t('common.logout')} variant="secondary" onPress={() => void signOutUser()} />
    </Screen>
  );
}
