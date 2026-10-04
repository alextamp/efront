import { doc, getDocs, writeBatch } from 'firebase/firestore';

import { db } from '@/lib/firebase';
import { syllabusCol, validDocs } from '@/lib/firestore';
import type { SyllabusItem, SyllabusStatus } from '@/types/firestore';
import { byPosition, datesForStatus, nextPosition, swapPositions } from './progress';
import { tcollection } from '@/lib/tenant';

const itemsPath = (classId: string) => tcollection('classes', classId, 'syllabusItems');

export async function fetchSyllabus(classId: string): Promise<SyllabusItem[]> {
  return validDocs(await getDocs(syllabusCol(classId))).sort(byPosition);
}

export async function addItem(
  classId: string,
  title: string,
  existing: readonly SyllabusItem[],
): Promise<void> {
  const batch = writeBatch(db);
  batch.set(doc(itemsPath(classId)), {
    title: title.trim(),
    position: nextPosition(existing),
    status: 'notStarted',
    startedAt: null,
    completedAt: null,
  });
  await batch.commit();
}

export async function renameItem(classId: string, itemId: string, title: string): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(itemsPath(classId), itemId), { title: title.trim() });
  await batch.commit();
}

export async function setItemStatus(
  classId: string,
  item: SyllabusItem,
  status: SyllabusStatus,
): Promise<void> {
  const { startedAt, completedAt } = datesForStatus(item, status, new Date());
  const batch = writeBatch(db);
  batch.update(doc(itemsPath(classId), item.id), { status, startedAt, completedAt });
  await batch.commit();
}

export async function moveItem(
  classId: string,
  sorted: readonly SyllabusItem[],
  index: number,
  direction: -1 | 1,
): Promise<void> {
  const swap = swapPositions(sorted, index, direction);
  if (!swap) return;
  const batch = writeBatch(db);
  for (const { id, position } of swap) batch.update(doc(itemsPath(classId), id), { position });
  await batch.commit();
}

export async function deleteItem(classId: string, itemId: string): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(itemsPath(classId), itemId));
  await batch.commit();
}
