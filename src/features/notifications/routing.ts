import type { Href } from 'expo-router';

import {
  assignmentDetailHref,
  attendanceHistoryHref,
  courseSectionHref,
  homeworkDetailHref,
  messageThreadHref,
} from '@/lib/routes';
import type { Role } from '@/types/user';

/** Ό,τι στέλνει ο server στο `data` της ειδοποίησης (βλ. firebase/functions/src/notifications.ts). */
export type NotificationData = Record<string, unknown>;

const str = (value: unknown): string | null => (typeof value === 'string' && value ? value : null);

/**
 * Πού πηγαίνει η εφαρμογή όταν πατηθεί μια ειδοποίηση. Επιστρέφει null για άγνωστο περιεχόμενο
 * (π.χ. ειδοποίηση από νεότερη έκδοση του server) ώστε η εφαρμογή απλώς να ανοίξει κανονικά.
 */
export function hrefForNotification(role: Role, data: NotificationData | undefined): Href | null {
  if (!data) return null;
  const kind = str(data['kind']);
  const classId = str(data['classId']);
  const id = str(data['id']);

  switch (kind) {
    case 'message': {
      const conversationId = str(data['conversationId']);
      return conversationId ? messageThreadHref(role, conversationId) : null;
    }
    case 'announcement':
      return `/${role}/announcements` as Href;
    case 'homework':
      if (!classId) return null;
      // Ο γονέας δεν ξέρει σε ποιο παιδί αναφέρεται → πάει στη λίστα του μαθήματος.
      return id && role !== 'parent'
        ? homeworkDetailHref(role, classId, id)
        : courseSectionHref(role, classId, 'homework');
    case 'assignment':
      if (!classId) return null;
      return id && role !== 'parent'
        ? assignmentDetailHref(role, classId, id)
        : courseSectionHref(role, classId, 'assignments');
    case 'attendance': {
      const studentId = str(data['studentId']);
      return classId && studentId && role === 'parent'
        ? attendanceHistoryHref(role, classId, studentId)
        : null;
    }
    default:
      return null;
  }
}
