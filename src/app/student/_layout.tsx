import { MessagesProvider, MessagingTabs } from '@/features/messages/MessagesProvider';
import { tabsByRole } from '@/features/home/tabs';

export default function StudentLayout() {
  return (
    <MessagesProvider>
      <MessagingTabs tabs={tabsByRole.student} />
    </MessagesProvider>
  );
}
