import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { fromStoredStatus, summarizeAttendance, toStoredStatus } from './summary';

describe('summarizeAttendance', () => {
  it('μετρά καταστάσεις, απουσίες και ποσοστό', () => {
    const r = summarizeAttendance(['present', 'present', 'late', 'absent', 'excused']);
    assert.deepEqual(r, {
      total: 5,
      present: 2,
      late: 1,
      absent: 1,
      excused: 1,
      absences: 2,
      attendedPercent: 60,
    });
  });
  it('χωρίς μαθήματα δεν υπάρχει ποσοστό', () => {
    assert.equal(summarizeAttendance([]).attendedPercent, null);
    assert.equal(summarizeAttendance([]).absences, 0);
  });
  it('όλοι παρόντες → 100%', () => {
    assert.equal(summarizeAttendance(['present', 'present']).attendedPercent, 100);
  });
});

describe('draft marks', () => {
  it('απουσία + σημαία δικαιολόγησης αποθηκεύεται ως excused και επανέρχεται', () => {
    assert.equal(toStoredStatus({ status: 'absent', excused: true }), 'excused');
    assert.deepEqual(fromStoredStatus('excused'), { status: 'absent', excused: true });
  });
  it('η σημαία αγνοείται όταν ο μαθητής δεν είναι απών', () => {
    assert.equal(toStoredStatus({ status: 'late', excused: true }), 'late');
    assert.equal(toStoredStatus({ status: 'present', excused: false }), 'present');
  });
});
