import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { combineDueDate, completionCount, dueState, splitHomework } from './logic';

const now = new Date('2026-10-05T12:00:00');
const at = (iso: string) => new Date(iso);

describe('dueState', () => {
  it('έγινε προηγείται κάθε άλλης κατάστασης', () => {
    assert.equal(dueState(at('2026-10-01T12:00:00'), true, now), 'done');
  });
  it('εκπρόθεσμο, λήγει σύντομα (≤48h), επερχόμενο', () => {
    assert.equal(dueState(at('2026-10-05T11:59:00'), false, now), 'overdue');
    assert.equal(dueState(at('2026-10-07T12:00:00'), false, now), 'dueSoon');
    assert.equal(dueState(at('2026-10-07T12:01:00'), false, now), 'upcoming');
  });
});

describe('splitHomework', () => {
  it('χωρίζει σε επερχόμενα (αύξουσα προθεσμία) και παλαιότερα (φθίνουσα)', () => {
    const items = [
      { id: 'a', dueAt: at('2026-10-20T12:00:00') },
      { id: 'b', dueAt: at('2026-10-06T12:00:00') },
      { id: 'c', dueAt: at('2026-10-01T12:00:00') },
      { id: 'd', dueAt: at('2026-09-20T12:00:00') },
    ];
    const { upcoming, past } = splitHomework(items, now);
    assert.deepEqual(
      upcoming.map((h) => h.id),
      ['b', 'a'],
    );
    assert.deepEqual(
      past.map((h) => h.id),
      ['c', 'd'],
    );
  });
});

describe('combineDueDate', () => {
  it('συνδυάζει ημερομηνία και ώρα', () => {
    const d = combineDueDate('2026-10-05', '18:30');
    assert.equal(d?.getFullYear(), 2026);
    assert.equal(d?.getMonth(), 9);
    assert.equal(d?.getDate(), 5);
    assert.equal(d?.getHours(), 18);
    assert.equal(d?.getMinutes(), 30);
  });
  it('απορρίπτει άκυρες τιμές', () => {
    for (const time of ['24:00', '9:00', '18:60', '', 'xx']) {
      assert.equal(combineDueDate('2026-10-05', time), null, time);
    }
    assert.equal(combineDueDate('05/10/2026', '18:00'), null);
  });
});

describe('completionCount', () => {
  it('μετρά μόνο μαθητές της λίστας που το έκαναν', () => {
    assert.deepEqual(
      completionCount(
        ['s1', 's2', 's3'],
        [
          { studentId: 's1', done: true },
          { studentId: 's2', done: false },
          { studentId: 'gone', done: true },
        ],
      ),
      { done: 1, total: 3 },
    );
  });
});
