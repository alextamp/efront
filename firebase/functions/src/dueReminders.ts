import { onSchedule } from 'firebase-functions/scheduler';

import { adminDb } from './admin';
import { sendPush } from './push';
import { classAudience, parentsOfStudents } from './recipients';
import { tenant, type Tenant } from './tenant';

const TIME_ZONE = 'Europe/Athens';

/** Διαφορά (ms) της ζώνης ώρας από το UTC τη δεδομένη στιγμή. */
function offsetMs(timestamp: number): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TIME_ZONE,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(new Date(timestamp));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return (
    Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second')) -
    timestamp
  );
}

/** Το διάστημα [00:00, 24:00) της αυριανής ημέρας στην Ελλάδα, ως UTC στιγμές. */
export function tomorrowRange(now: Date): { start: Date; end: Date } {
  const local = new Date(now.getTime() + offsetMs(now.getTime()));
  const midnight = (dayShift: number) => {
    const guess = Date.UTC(
      local.getUTCFullYear(),
      local.getUTCMonth(),
      local.getUTCDate() + dayShift,
    );
    return new Date(guess - offsetMs(guess));
  };
  return { start: midnight(1), end: midnight(2) };
}

/**
 * Υπενθύμιση "λήγει αύριο" για ΕΝΑ σχολείο: σε μαθητές που δεν έχουν σημειώσει το homework ως
 * "έγινε" ή δεν έχουν παραδώσει την εργασία, και στους γονείς τους. Μία ειδοποίηση ανά
 * αποδέκτη και ανά θέμα. Επιστρέφει πόσα θέματα λήγουν αύριο.
 */
export async function runSchoolDueReminders(school: Tenant, now: Date): Promise<number> {
  const { start, end } = tomorrowRange(now);
  let items = 0;

  for (const kind of ['homework', 'assignment'] as const) {
    const collection = kind === 'homework' ? 'homework' : 'assignments';
    const due = await school
      .collection(collection)
      .where('dueAt', '>=', start)
      .where('dueAt', '<', end)
      .get();

    for (const item of due.docs) {
      items += 1;
      const classId = item.get('classId') as string;
      const audience = await classAudience(school, classId);
      if (!audience) continue;

      const finished = new Set<string>();
      if (kind === 'homework') {
        const statuses = await school
          .collection('homeworkStatus')
          .where('homeworkId', '==', item.id)
          .get();
        statuses.docs
          .filter((s) => s.get('done') === true)
          .forEach((s) => finished.add(s.get('studentId') as string));
      } else {
        const subs = await school
          .collection('submissions')
          .where('assignmentId', '==', item.id)
          .get();
        subs.docs.forEach((s) => finished.add(s.get('studentId') as string));
      }

      const pending = audience.students.filter((id) => !finished.has(id));
      const parents = await parentsOfStudents(school, pending);
      const recipients = new Set<string>(pending);
      for (const list of parents.values()) list.forEach((id) => recipients.add(id));

      const dueAt = (item.get('dueAt') as FirebaseFirestore.Timestamp).toDate();
      const time = new Intl.DateTimeFormat('el-GR', {
        timeZone: TIME_ZONE,
        hour: '2-digit',
        minute: '2-digit',
      }).format(dueAt);
      await sendPush(school, recipients, {
        title: `Λήγει αύριο — ${audience.className}`,
        body: `${item.get('title')} (έως ${time})`,
        data: { kind, classId, id: item.id },
      });
    }
  }
  return items;
}

/** Τρέχει τις υπενθυμίσεις για όλα τα ΕΝΕΡΓΑ σχολεία. Επιστρέφει το συνολικό πλήθος θεμάτων. */
export async function runDueReminders(now: Date = new Date()): Promise<number> {
  const schools = await adminDb.collection('schools').where('status', '==', 'active').get();
  let total = 0;
  for (const school of schools.docs) total += await runSchoolDueReminders(tenant(school.id), now);
  return total;
}

/** Κάθε μέρα στις 17:00 (ώρα Ελλάδας). */
export const dueReminders = onSchedule(
  { schedule: '0 17 * * *', timeZone: TIME_ZONE },
  async () => {
    await runDueReminders(new Date());
  },
);
