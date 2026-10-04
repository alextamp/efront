import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { audienceLabel, canManage, mergeById, sortAnnouncements } from './logic';

const at = (iso: string) => new Date(iso);

describe('sortAnnouncements', () => {
  it('καρφιτσωμένες πρώτα, μετά νεότερες πρώτα', () => {
    const sorted = sortAnnouncements([
      { id: 'old', pinned: false, createdAt: at('2026-10-01') },
      { id: 'pinnedOld', pinned: true, createdAt: at('2026-09-01') },
      { id: 'new', pinned: false, createdAt: at('2026-10-05') },
      { id: 'pinnedNew', pinned: true, createdAt: at('2026-09-20') },
    ]);
    assert.deepEqual(
      sorted.map((a) => a.id),
      ['pinnedNew', 'pinnedOld', 'new', 'old'],
    );
  });
});

describe('mergeById', () => {
  it('αφαιρεί διπλότυπα από πολλά queries', () => {
    const merged = mergeById([{ id: 'a' }, { id: 'b' }], [{ id: 'b' }, { id: 'c' }]);
    assert.deepEqual(
      merged.map((x) => x.id),
      ['a', 'b', 'c'],
    );
  });
});

describe('audienceLabel', () => {
  const names = new Map([['c1', 'Μαθηματικά']]);
  it('ετικέτες κοινού', () => {
    assert.equal(
      audienceLabel({ audience: 'all', classId: null, role: null }, names),
      'Προς όλους',
    );
    assert.equal(
      audienceLabel({ audience: 'class', classId: 'c1', role: null }, names),
      'Τμήμα: Μαθηματικά',
    );
    assert.equal(
      audienceLabel({ audience: 'role', classId: null, role: 'parent' }, names),
      'Προς: Γονείς',
    );
  });
  it('άγνωστο τμήμα δεν σπάει την ετικέτα', () => {
    assert.equal(audienceLabel({ audience: 'class', classId: 'x', role: null }, names), 'Τμήμα: …');
  });
});

describe('canManage', () => {
  it('συγγραφέας ή admin', () => {
    assert.equal(canManage({ authorId: 'u1' }, 'u1', 'teacher'), true);
    assert.equal(canManage({ authorId: 'u1' }, 'u2', 'teacher'), false);
    assert.equal(canManage({ authorId: 'u1' }, 'u2', 'admin'), true);
  });
});
