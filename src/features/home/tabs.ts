import type { TabConfig } from '@/components';
import type { Role } from '@/types/user';

const home: TabConfig = { name: 'index', title: 'nav.home' };
const messages: TabConfig = { name: 'messages', title: 'nav.messages', headerShown: false };
const announcements: TabConfig = {
  name: 'announcements',
  title: 'nav.announcements',
  headerShown: false,
};
const classes: TabConfig = { name: 'classes', title: 'nav.classes' };
const more = (title: 'nav.more' | 'nav.profile'): TabConfig => ({ name: 'more', title });

const hiddenAnnouncements: TabConfig = { ...announcements, hidden: true };

const studentLike: readonly TabConfig[] = [
  home,
  { name: 'courses', title: 'nav.courses', headerShown: false },
  { name: 'grades', title: 'nav.grades' },
  messages,
  more('nav.more'),
  hiddenAnnouncements,
];

export const tabsByRole: Record<Role, readonly TabConfig[]> = {
  admin: [
    home,
    { name: 'users', title: 'nav.users', headerShown: false },
    { ...classes, headerShown: false },
    announcements,
    more('nav.more'),
  ],
  teacher: [home, { ...classes, headerShown: false }, messages, announcements, more('nav.profile')],
  student: studentLike,
  parent: studentLike,
};
