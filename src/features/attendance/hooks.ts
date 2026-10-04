import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  fetchRoster,
  fetchSessionAttendance,
  fetchSessionsOn,
  fetchStudentAttendance,
  saveAttendance,
  type SaveAttendanceInput,
} from './api';

export const attendanceKeys = {
  roster: (classId: string) => ['attendance', 'roster', classId] as const,
  sessions: (classId: string, date: string) => ['attendance', 'sessions', classId, date] as const,
  session: (classId: string, sessionId: string) =>
    ['attendance', 'session', classId, sessionId] as const,
  student: (studentId: string, classId: string) =>
    ['attendance', 'student', studentId, classId] as const,
};

export const useRoster = (classId: string) =>
  useQuery({ queryKey: attendanceKeys.roster(classId), queryFn: () => fetchRoster(classId) });

export const useSessionsOn = (classId: string, date: string) =>
  useQuery({
    queryKey: attendanceKeys.sessions(classId, date),
    queryFn: () => fetchSessionsOn(classId, date),
  });

export const useSessionAttendance = (classId: string, sessionId: string | null) =>
  useQuery({
    queryKey: attendanceKeys.session(classId, sessionId ?? ''),
    queryFn: () => fetchSessionAttendance(classId, sessionId as string),
    enabled: sessionId !== null,
    // Πάντα φρέσκα δεδομένα όταν ανοίγει η οθόνη, ώστε να μην χαθούν διορθώσεις άλλου καθηγητή.
    staleTime: 0,
  });

export const useStudentAttendance = (studentId: string, classId: string) =>
  useQuery({
    queryKey: attendanceKeys.student(studentId, classId),
    queryFn: () => fetchStudentAttendance(studentId, classId),
  });

export function useSaveAttendance() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveAttendanceInput) => saveAttendance(input),
    onSuccess: (_sessionId, input) =>
      Promise.all([
        client.invalidateQueries({ queryKey: ['attendance', 'session', input.classId] }),
        client.invalidateQueries({ queryKey: attendanceKeys.sessions(input.classId, input.date) }),
      ]),
  });
}
