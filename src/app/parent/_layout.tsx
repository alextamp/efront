import { MessagesProvider, MessagingTabs } from '@/features/messages/MessagesProvider';
import { tabsByRole } from '@/features/home/tabs';

export default function ParentLayout() {
  return (
    <MessagesProvider>
      <MessagingTabs tabs={tabsByRole.parent} />
    </MessagesProvider>
  );
}
