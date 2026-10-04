import { MessagesProvider, MessagingTabs } from '@/features/messages/MessagesProvider';
import { tabsByRole } from '@/features/home/tabs';

export default function TeacherLayout() {
  return (
    <MessagesProvider>
      <MessagingTabs tabs={tabsByRole.teacher} />
    </MessagesProvider>
  );
}
