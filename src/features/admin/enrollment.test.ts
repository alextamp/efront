import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { UserProfile } from '@/types/user';
import { buildRosterData, diffEnrollment } from './enrollment';

const user = (id: string, extra: Partial<UserProfile> = {}): UserProfile => ({
  id,
  role: 'student',
  fullName: `Όνομα ${id}`,
  email: `${id}@t.test`,
  childIds: [],
  parentIds: [],
  active: true,
  mustChangePassword: false,
  ...extra,
});

describe('diffEnrollment', () => {
  it('βρίσκει προσθήκες και αφαιρέσεις', () => {
    assert.deepEqual(diffEnrollment(['a', 'b', 'c'], ['b', 'c', 'd']), {
      added: ['d'],
      removed: ['a'],
    });
  });
  it('δεν αλλάζει τίποτα όταν οι λίστες ταυτίζονται', () => {
    assert.deepEqual(diffEnrollment(['a'], ['a']), { added: [], removed: [] });
  });
  it('νέο τμήμα: όλοι προστίθενται', () => {
    assert.deepEqual(diffEnrollment([], ['a', 'b']), { added: ['a', 'b'], removed: [] });
  });
});

describe('buildRosterData', () => {
  it('αντιγράφει όνομα και γονείς που υπάρχουν', () => {
    const parent = user('p1', { role: 'parent', fullName: 'Γονέας Α' });
    const student = user('s1', { parentIds: ['p1', 'ghost'] });
    const map = new Map([parent, student].map((u) => [u.id, u]));
    assert.deepEqual(buildRosterData(student, map), {
      fullName: 'Όνομα s1',
      avatarUrl: null,
      parents: [{ id: 'p1', fullName: 'Γονέας Α' }],
    });
  });
});
