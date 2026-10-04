import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Conversation, Message } from '@/types/firestore';
import {
  conversationTitle,
  learnerContacts,
  readersOf,
  sortConversations,
  teacherContacts,
  threadItems,
  totalUnread,
  unreadCount,
} from './logic';

const at = (iso: string) => new Date(iso);
const direct: Pick<Conversation, 'type' | 'memberIds' | 'participants' | 'title' | 'unread'> = {
  type: 'direct',
  memberIds: ['a', 'b'],
  participants: { a: { name: 'Άννα', role: 'teacher' }, b: { name: 'Βασίλης', role: 'student' } },
  title: null,
  unread: { a: 0, b: 3 },
};

describe('τίτλος και αδιάβαστα', () => {
  it('direct: το όνομα του άλλου· broadcast: ο τίτλος τμήματος', () => {
    assert.equal(conversationTitle(direct, 'a', '?'), 'Βασίλης');
    assert.equal(conversationTitle(direct, 'b', '?'), 'Άννα');
    assert.equal(
      conversationTitle({ ...direct, type: 'broadcast', title: 'Μαθηματικά Β΄' }, 'b', '?'),
      'Μαθηματικά Β΄',
    );
    assert.equal(conversationTitle({ ...direct, participants: {} }, 'a', 'Άγνωστος'), 'Άγνωστος');
  });
  it('μετρά αδιάβαστα ανά χρήστη και συνολικά', () => {
    assert.equal(unreadCount(direct, 'b'), 3);
    assert.equal(unreadCount(direct, 'zzz'), 0);
    assert.equal(totalUnread([direct, { unread: { b: 2 } }], 'b'), 5);
  });
});

describe('sortConversations', () => {
  it('νεότερα πρώτα, χωρίς μηνύματα τελευταία', () => {
    const mk = (id: string, iso?: string) => ({
      id,
      lastMessage: iso ? { text: '', senderId: 'a', at: at(iso) } : null,
    });
    const sorted = sortConversations([
      mk('old', '2026-10-01T10:00:00'),
      mk('none'),
      mk('new', '2026-10-02T10:00:00'),
    ]);
    assert.deepEqual(
      sorted.map((c) => c.id),
      ['new', 'old', 'none'],
    );
  });
});

describe('readersOf (αποδείξεις ανάγνωσης)', () => {
  const message = { senderId: 'a', createdAt: at('2026-10-02T10:00:00') };
  it('μετρά όσους διάβασαν μετά την αποστολή, όχι τον αποστολέα', () => {
    const conv = {
      memberIds: ['a', 'b', 'c', 'd'],
      lastReadAt: {
        a: at('2026-10-02T11:00:00'),
        b: at('2026-10-02T10:00:00'),
        c: at('2026-10-02T09:59:59'),
      },
    };
    assert.equal(readersOf(conv, message), 1);
  });
  it('χωρίς lastReadAt κανείς δεν το έχει διαβάσει', () => {
    assert.equal(readersOf({ memberIds: ['a', 'b'], lastReadAt: {} }, message), 0);
  });
});

describe('threadItems', () => {
  const msg = (id: string, iso: string): Message => ({
    id,
    senderId: 'a',
    body: id,
    createdAt: at(iso),
  });
  it('βάζει επικεφαλίδα ημέρας πάνω από το παλαιότερο μήνυμα κάθε ημέρας', () => {
    const items = threadItems([
      msg('m3', '2026-10-02T12:00:00'),
      msg('m2', '2026-10-02T09:00:00'),
      msg('m1', '2026-10-01T22:00:00'),
    ]);
    assert.deepEqual(
      items.map((i) => (i.kind === 'message' ? i.message.id : 'day')),
      ['m3', 'm2', 'day', 'm1', 'day'],
    );
  });
  it('κενή λίστα → κενά στοιχεία', () => {
    assert.deepEqual(threadItems([]), []);
  });
});

describe('παραλήπτες', () => {
  it('καθηγητής: μαθητές και γονείς, χωρίς διπλότυπα ή τον εαυτό του', () => {
    const contacts = teacherContacts(
      [
        {
          className: 'Μαθηματικά',
          students: [
            { id: 's1', fullName: 'Μαρία', parents: [{ id: 'p1', fullName: 'Νίκος' }] },
            { id: 's2', fullName: 'Γιάννης', parents: [] },
          ],
        },
        {
          className: 'Φυσική',
          students: [{ id: 's1', fullName: 'Μαρία', parents: [{ id: 'p1', fullName: 'Νίκος' }] }],
        },
      ],
      'me',
    );
    assert.deepEqual(
      contacts.map((c) => c.id),
      ['s2', 's1', 'p1'],
    );
    assert.equal(contacts.find((c) => c.id === 's1')?.subtitle, 'Μαθηματικά, Φυσική');
    assert.equal(
      contacts.find((c) => c.id === 'p1')?.subtitle,
      'Μαρία · Μαθηματικά, Μαρία · Φυσική',
    );
  });
  it('μαθητής/γονέας: οι καθηγητές των μαθημάτων, με τα μαθήματα ως υπότιτλο', () => {
    const contacts = learnerContacts(
      [
        { name: 'Μαθηματικά', teacherIds: ['t1'] },
        { name: 'Χημεία', teacherIds: ['t2', 't1', 'unknown'] },
      ],
      new Map([
        ['t1', 'Ιωάννα'],
        ['t2', 'Μιχάλης'],
      ]),
    );
    assert.deepEqual(
      contacts.map((c) => [c.id, c.subtitle]),
      [
        ['t1', 'Μαθηματικά, Χημεία'],
        ['t2', 'Χημεία'],
      ],
    );
  });
});
