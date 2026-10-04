import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { SyllabusItem } from '@/types/firestore';
import { datesForStatus, nextPosition, swapPositions, syllabusProgress } from './progress';

const item = (id: string, position: number, extra: Partial<SyllabusItem> = {}): SyllabusItem => ({
  id,
  title: id,
  position,
  status: 'notStarted',
  startedAt: null,
  completedAt: null,
  ...extra,
});

describe('syllabusProgress', () => {
  it('μετρά ολοκληρωμένες και σε εξέλιξη, με ποσοστό', () => {
    const p = syllabusProgress([
      item('a', 1, { status: 'completed' }),
      item('b', 2, { status: 'completed' }),
      item('c', 3, { status: 'inProgress' }),
      item('d', 4),
    ]);
    assert.deepEqual(p, { total: 4, completed: 2, inProgress: 1, percent: 50 });
  });
  it('κενή ύλη → 0%', () => {
    assert.deepEqual(syllabusProgress([]), { total: 0, completed: 0, inProgress: 0, percent: 0 });
  });
});

describe('datesForStatus', () => {
  const now = new Date('2026-10-05T10:00:00Z');
  const earlier = new Date('2026-09-01T10:00:00Z');
  it('δεν ξεκίνησε: καθαρίζει τις ημερομηνίες', () => {
    assert.deepEqual(datesForStatus({ startedAt: earlier }, 'notStarted', now), {
      startedAt: null,
      completedAt: null,
    });
  });
  it('σε εξέλιξη: κρατά την υπάρχουσα έναρξη ή βάζει τώρα', () => {
    assert.deepEqual(datesForStatus({ startedAt: earlier }, 'inProgress', now), {
      startedAt: earlier,
      completedAt: null,
    });
    assert.deepEqual(datesForStatus({ startedAt: null }, 'inProgress', now), {
      startedAt: now,
      completedAt: null,
    });
  });
  it('ολοκληρώθηκε: έναρξη (αν λείπει) και λήξη τώρα', () => {
    assert.deepEqual(datesForStatus({ startedAt: null }, 'completed', now), {
      startedAt: now,
      completedAt: now,
    });
    assert.deepEqual(datesForStatus({ startedAt: earlier }, 'completed', now), {
      startedAt: earlier,
      completedAt: now,
    });
  });
});

describe('σειρά ενοτήτων', () => {
  const sorted = [item('a', 1), item('b', 2), item('c', 5)];
  it('ανταλλάσσει θέσεις με τη γειτονική', () => {
    assert.deepEqual(swapPositions(sorted, 1, -1), [
      { id: 'b', position: 1 },
      { id: 'a', position: 2 },
    ]);
    assert.deepEqual(swapPositions(sorted, 1, 1), [
      { id: 'b', position: 5 },
      { id: 'c', position: 2 },
    ]);
  });
  it('δεν κινείται εκτός ορίων', () => {
    assert.equal(swapPositions(sorted, 0, -1), null);
    assert.equal(swapPositions(sorted, 2, 1), null);
  });
  it('νέα ενότητα μπαίνει στο τέλος', () => {
    assert.equal(nextPosition(sorted), 6);
    assert.equal(nextPosition([]), 1);
  });
});
