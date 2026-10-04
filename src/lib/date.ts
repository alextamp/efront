import { format, formatDistanceToNow } from 'date-fns';
import { el } from 'date-fns/locale';

export function formatDate(date: Date, pattern = 'd MMMM yyyy'): string {
  return format(date, pattern, { locale: el });
}

export function formatWeekdayDate(date: Date): string {
  const text = format(date, 'EEEE d MMMM', { locale: el });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function formatRelative(date: Date): string {
  return formatDistanceToNow(date, { locale: el, addSuffix: true });
}
