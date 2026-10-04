import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { hrefForNotification } from './routing';

const path = (href: unknown) =>
  typeof href === 'string' ? href : (href as { pathname: string }).pathname;
const params = (href: unknown) => (href as { params?: Record<string, string> }).params;

describe('hrefForNotification', () => {
  it('μήνυμα → νήμα συνομιλίας του ρόλου', () => {
    const href = hrefForNotification('student', { kind: 'message', conversationId: 'c1' });
    assert.equal(path(href), '/student/messages/[id]');
    assert.deepEqual(params(href), { id: 'c1' });
  });

  it('ανακοίνωση → λίστα ανακοινώσεων του ρόλου', () => {
    assert.equal(
      path(hrefForNotification('parent', { kind: 'announcement', id: 'a' })),
      '/parent/announcements',
    );
    assert.equal(
      path(hrefForNotification('teacher', { kind: 'announcement' })),
      '/teacher/announcements',
    );
  });

  it('homework/εργασία: μαθητής → λεπτομέρειες, γονέας → λίστα του μαθήματος', () => {
    const student = hrefForNotification('student', { kind: 'homework', classId: 'k', id: 'h' });
    assert.equal(path(student), '/student/courses/[id]/homework/[homeworkId]');
    assert.deepEqual(params(student), { id: 'k', homeworkId: 'h' });
    const parent = hrefForNotification('parent', { kind: 'homework', classId: 'k', id: 'h' });
    assert.equal(path(parent), '/parent/courses/[id]/homework');

    const task = hrefForNotification('student', { kind: 'assignment', classId: 'k', id: 'a' });
    assert.equal(path(task), '/student/courses/[id]/assignments/[assignmentId]');
    assert.equal(
      path(hrefForNotification('parent', { kind: 'assignment', classId: 'k', id: 'a' })),
      '/parent/courses/[id]/assignments',
    );
  });

  it('απουσία → ιστορικό παρουσιών του παιδιού (μόνο γονέας)', () => {
    const href = hrefForNotification('parent', {
      kind: 'attendance',
      classId: 'k',
      studentId: 's',
    });
    assert.equal(path(href), '/parent/courses/[id]/attendance');
    assert.deepEqual(params(href), { id: 'k', studentId: 's' });
    assert.equal(
      hrefForNotification('student', { kind: 'attendance', classId: 'k', studentId: 's' }),
      null,
    );
  });

  it('άγνωστα ή ελλιπή δεδομένα → null', () => {
    assert.equal(hrefForNotification('student', undefined), null);
    assert.equal(hrefForNotification('student', {}), null);
    assert.equal(hrefForNotification('student', { kind: 'nope' }), null);
    assert.equal(hrefForNotification('student', { kind: 'message' }), null);
    assert.equal(hrefForNotification('student', { kind: 'homework' }), null);
    assert.equal(hrefForNotification('student', { kind: 42 }), null);
  });
});
