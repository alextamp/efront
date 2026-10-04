import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { canResubmit, countSubmissions, submissionState, wasLate } from './logic';

const due = new Date('2026-10-10T18:00:00');
const sub = (submittedAt: string, gradedAt: Date | null = null) => ({
  submittedAt: new Date(submittedAt),
  gradedAt,
});

describe('submissionState', () => {
  it('χωρίς παράδοση → missing', () => {
    assert.equal(submissionState(undefined, due), 'missing');
  });
  it('εμπρόθεσμη και εκπρόθεσμη παράδοση', () => {
    assert.equal(submissionState(sub('2026-10-10T17:59:00'), due), 'submitted');
    assert.equal(submissionState(sub('2026-10-10T18:00:00'), due), 'submitted');
    assert.equal(submissionState(sub('2026-10-10T18:01:00'), due), 'late');
  });
  it('η βαθμολόγηση υπερισχύει, αλλά το wasLate θυμάται την καθυστέρηση', () => {
    const graded = sub('2026-10-11T09:00:00', new Date());
    assert.equal(submissionState(graded, due), 'graded');
    assert.equal(wasLate(graded, due), true);
  });
});

describe('canResubmit', () => {
  it('επιτρέπεται μέχρι να βαθμολογηθεί', () => {
    assert.equal(canResubmit(undefined), true);
    assert.equal(canResubmit({ gradedAt: null }), true);
    assert.equal(canResubmit({ gradedAt: new Date() }), false);
  });
});

describe('countSubmissions', () => {
  it('μετρά μόνο μαθητές της λίστας του τμήματος', () => {
    const counts = countSubmissions(
      ['a', 'b', 'c', 'd'],
      [
        { studentId: 'a', gradedAt: new Date() },
        { studentId: 'b', gradedAt: null },
        { studentId: 'gone', gradedAt: null },
      ],
    );
    assert.deepEqual(counts, { total: 4, submitted: 2, graded: 1, missing: 2 });
  });
});
