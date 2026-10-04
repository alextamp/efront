import { t } from '@/i18n';
import { Screen } from './Screen';
import { StickyNote } from './StickyNote';

/** Προσωρινό περιεχόμενο οθονών που υλοποιούνται σε επόμενες φάσεις. */
export function PlaceholderScreen() {
  return (
    <Screen>
      <StickyNote title={t('common.soon')} seed="placeholder">
        {t('home.comingSoon')}
      </StickyNote>
    </Screen>
  );
}
