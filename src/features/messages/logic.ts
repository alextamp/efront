import type { Conversation, Message } from '@/types/firestore';

/** Ο άλλος συμμετέχων σε ιδιωτική συνομιλία. */
export function otherMemberId(conversation: Pick<Conversation, 'memberIds'>, uid: string) {
  return conversation.memberIds.find((id) => id !== uid);
}

/** Τίτλος στη λίστα: το όνομα του άλλου (direct) ή το όνομα του τμήματος (broadcast). */
export function conversationTitle(
  conversation: Pick<Conversation, 'type' | 'memberIds' | 'participants' | 'title'>,
  uid: string,
  fallback: string,
): string {
  if (conversation.type === 'broadcast') return conversation.title || fallback;
  const other = otherMemberId(conversation, uid);
  return (other && conversation.participants[other]?.name) || fallback;
}

export const unreadCount = (conversation: Pick<Conversation, 'unread'>, uid: string) =>
  conversation.unread[uid] ?? 0;

export const totalUnread = (conversations: readonly Pick<Conversation, 'unread'>[], uid: string) =>
  conversations.reduce((sum, c) => sum + unreadCount(c, uid), 0);

/** Νεότερη δραστηριότητα πρώτα· συνομιλίες χωρίς μηνύματα στο τέλος. */
export function sortConversations<T extends Pick<Conversation, 'lastMessage'>>(
  list: readonly T[],
): T[] {
  return [...list].sort(
    (a, b) => (b.lastMessage?.at.getTime() ?? 0) - (a.lastMessage?.at.getTime() ?? 0),
  );
}

/**
 * Πόσοι άλλοι έχουν διαβάσει το μήνυμα (lastReadAt ≥ ώρα μηνύματος). Στο direct είναι 0 ή 1.
 * Το μήνυμα στο οποίο η ώρα δεν είναι ακόμα γνωστή (εκκρεμής εγγραφή) θεωρείται αδιάβαστο.
 */
export function readersOf(
  conversation: Pick<Conversation, 'memberIds' | 'lastReadAt'>,
  message: Pick<Message, 'senderId' | 'createdAt'>,
): number {
  return conversation.memberIds.filter((id) => {
    if (id === message.senderId) return false;
    const read = conversation.lastReadAt[id];
    return read !== undefined && read.getTime() >= message.createdAt.getTime();
  }).length;
}

export type ThreadItem =
  { kind: 'message'; message: Message } | { kind: 'day'; key: string; date: Date };

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/**
 * Προετοιμάζει τη λίστα του νήματος για ανεστραμμένο FlatList (νεότερα πρώτα): μετά από κάθε
 * μήνυμα που είναι το παλαιότερο της ημέρας του μπαίνει επικεφαλίδα ημέρας (εμφανίζεται από πάνω).
 */
export function threadItems(messagesNewestFirst: readonly Message[]): ThreadItem[] {
  const items: ThreadItem[] = [];
  messagesNewestFirst.forEach((message, index) => {
    items.push({ kind: 'message', message });
    const older = messagesNewestFirst[index + 1];
    if (!older || dayKey(older.createdAt) !== dayKey(message.createdAt)) {
      items.push({ kind: 'day', key: dayKey(message.createdAt), date: message.createdAt });
    }
  });
  return items;
}

export interface Contact {
  id: string;
  name: string;
  /** Πού σχετίζεται (π.χ. όνομα τμήματος / "Γονέας του …"). */
  subtitle: string;
}

/**
 * Παραλήπτες ενός καθηγητή: μαθητές και γονείς από τα roster των τμημάτων του, χωρίς διπλότυπα
 * (το subtitle συγκεντρώνει τα τμήματα στα οποία συναντιέται κάθε πρόσωπο).
 */
export function teacherContacts(
  rosters: readonly {
    className: string;
    students: readonly {
      id: string;
      fullName: string;
      parents: readonly { id: string; fullName: string }[];
    }[];
  }[],
  selfId: string,
): Contact[] {
  const map = new Map<string, { name: string; notes: Set<string> }>();
  const add = (id: string, name: string, note: string) => {
    if (id === selfId) return;
    const entry = map.get(id) ?? { name, notes: new Set<string>() };
    entry.notes.add(note);
    map.set(id, entry);
  };
  for (const { className, students } of rosters) {
    for (const student of students) {
      add(student.id, student.fullName, className);
      for (const parent of student.parents) {
        add(parent.id, parent.fullName, `${student.fullName} · ${className}`);
      }
    }
  }
  return [...map.entries()]
    .map(([id, { name, notes }]) => ({ id, name, subtitle: [...notes].join(', ') }))
    .sort((a, b) => a.name.localeCompare(b.name, 'el'));
}

/** Παραλήπτες μαθητή/γονέα: οι καθηγητές των μαθημάτων (του μαθητή ή των παιδιών). */
export function learnerContacts(
  classes: readonly { name: string; teacherIds: readonly string[] }[],
  teacherNames: ReadonlyMap<string, string>,
): Contact[] {
  const map = new Map<string, Set<string>>();
  for (const cls of classes) {
    for (const id of cls.teacherIds) {
      if (!teacherNames.has(id)) continue;
      map.set(id, (map.get(id) ?? new Set<string>()).add(cls.name));
    }
  }
  return [...map.entries()]
    .map(([id, names]) => ({
      id,
      name: teacherNames.get(id) ?? id,
      subtitle: [...names].join(', '),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'el'));
}
