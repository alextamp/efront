import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Grade } from '@/types/firestore';
import {
  averagesBySubject,
  formatGreekDate,
  groupByTest,
  mean,
  overallAverage,
  parseGreekDate,
  parseScore,
} from './stats';

const grade = (extra: Partial<Grade>): Grade => ({
  id: 'x',
  classId: 'c1',
  subjectId: 'math',
  studentId: 's1',
  testId: 't1',
  title: 'Τεστ',
  score: 10,
  date: '2026-10-01',
  teacherId: 't',
  createdAt: new Date(),
  ...extra,
});

describe('μέσοι όροι', () => {
  it('mean στρογγυλοποιεί σε 1 δεκαδικό', () => {
    assert.equal(mean([17, 18, 18]), 17.7);
    assert.equal(mean([10, 15]), 12.5);
    assert.equal(mean([]), null);
  });

  it('μέσος όρος ανά μάθημα και γενικός', () => {
    const subjects = averagesBySubject([
      grade({ subjectId: 'math', score: 20 }),
      grade({ subjectId: 'math', score: 16 }),
      grade({ subjectId: 'physics', score: 12 }),
    ]);
    assert.deepEqual(subjects, [
      { subjectId: 'math', average: 18, count: 2 },
      { subjectId: 'physics', average: 12, count: 1 },
    ]);
    // Ο γενικός είναι ο μέσος των μαθημάτων (15), όχι των βαθμών (16): κάθε μάθημα μετρά το ίδιο.
    assert.equal(overallAverage(subjects), 15);
    assert.equal(overallAverage([]), null);
  });
});

describe('groupByTest', () => {
  it('ομαδοποιεί ανά testId, νεότερα πρώτα, με μέσο όρο τεστ', () => {
    const groups = groupByTest([
      grade({ testId: 'a', date: '2026-09-01', title: 'Α', score: 10 }),
      grade({ testId: 'a', date: '2026-09-01', title: 'Α', score: 20, studentId: 's2' }),
      grade({ testId: 'b', date: '2026-10-01', title: 'Β', score: 14 }),
    ]);
    assert.deepEqual(
      groups.map((g) => [g.testId, g.average, g.grades.length]),
      [
        ['b', 14, 1],
        ['a', 15, 2],
      ],
    );
  });

  it('παλιά δεδομένα χωρίς testId ομαδοποιούνται ανά τίτλο και ημερομηνία', () => {
    const groups = groupByTest([grade({ testId: '' }), grade({ testId: '', studentId: 's2' })]);
    assert.equal(groups.length, 1);
    assert.equal(groups[0]?.grades.length, 2);
  });
});

describe('parseScore', () => {
  it('δέχεται κόμμα και τελεία', () => {
    assert.deepEqual(parseScore('17,5'), { kind: 'ok', value: 17.5 });
    assert.deepEqual(parseScore(' 18.5 '), { kind: 'ok', value: 18.5 });
    assert.deepEqual(parseScore('0'), { kind: 'ok', value: 0 });
    assert.deepEqual(parseScore('20'), { kind: 'ok', value: 20 });
  });
  it('κενό = δεν βαθμολογήθηκε', () => {
    assert.deepEqual(parseScore('   '), { kind: 'empty' });
  });
  it('απορρίπτει εκτός 0–20 και μη αριθμούς', () => {
    for (const bad of ['21', '-1', '20,5', 'abc', '1e1', '12,', ',5', '100']) {
      assert.deepEqual(parseScore(bad), { kind: 'invalid' }, bad);
    }
  });
});

describe('ημερομηνίες', () => {
  it('μετατρέπει ΗΗ/ΜΜ/ΕΕΕΕ σε ISO και πίσω', () => {
    assert.equal(parseGreekDate('05/10/2026'), '2026-10-05');
    assert.equal(parseGreekDate('5.1.2026'), '2026-01-05');
    assert.equal(formatGreekDate('2026-10-05'), '05/10/2026');
  });
  it('απορρίπτει ανύπαρκτες ημερομηνίες', () => {
    for (const bad of ['31/02/2026', '32/01/2026', '00/01/2026', '2026-10-05', '', 'xx']) {
      assert.equal(parseGreekDate(bad), null, bad);
    }
  });
});
