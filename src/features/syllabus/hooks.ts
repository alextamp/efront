import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { SyllabusItem, SyllabusStatus } from '@/types/firestore';
import { addItem, deleteItem, fetchSyllabus, moveItem, renameItem, setItemStatus } from './api';

const key = (classId: string) => ['syllabus', classId] as const;

export const useSyllabus = (classId: string) =>
  useQuery({ queryKey: key(classId), queryFn: () => fetchSyllabus(classId) });

/** Όλες οι αλλαγές της ύλης ανανεώνουν τη λίστα μετά την επιτυχία. */
export function useSyllabusActions(classId: string, sorted: readonly SyllabusItem[]) {
  const client = useQueryClient();
  const onSuccess = () => client.invalidateQueries({ queryKey: key(classId) });
  return {
    add: useMutation({ mutationFn: (title: string) => addItem(classId, title, sorted), onSuccess }),
    rename: useMutation({
      mutationFn: (v: { id: string; title: string }) => renameItem(classId, v.id, v.title),
      onSuccess,
    }),
    setStatus: useMutation({
      mutationFn: (v: { item: SyllabusItem; status: SyllabusStatus }) =>
        setItemStatus(classId, v.item, v.status),
      onSuccess,
    }),
    move: useMutation({
      mutationFn: (v: { index: number; direction: -1 | 1 }) =>
        moveItem(classId, sorted, v.index, v.direction),
      onSuccess,
    }),
    remove: useMutation({ mutationFn: (id: string) => deleteItem(classId, id), onSuccess }),
  };
}
