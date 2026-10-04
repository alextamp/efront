import type { Grade } from '@/types/firestore';

export const MAX_SCORE = 20;

/** Στρογγυλοποίηση σε 1 δεκαδικό (όπως εμφανίζονται οι βαθμοί: 17,5). */
export const round1 = (value: number) => Math.round(value * 10) / 10;

export function mean(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  return round1(values.reduce((sum, v) => sum + v, 0) / values.length);
}

export interface SubjectAverage {
  subjectId: string;
  average: number;
  count: number;
}

/** Μέσος όρος βαθμών ανά μάθημα (σχολικός τρόπος: απλός μέσος όρος των βαθμών 0–20). */
export function averagesBySubject(
  grades: readonly Pick<Grade, 'subjectId' | 'score'>[],
): SubjectAverage[] {
  const bySubject = new Map<string, number[]>();
  for (const grade of grades) {
    bySubject.set(grade.subjectId, [...(bySubject.get(grade.subjectId) ?? []), grade.score]);
  }
  return [...bySubject.entries()].map(([subjectId, scores]) => ({
    subjectId,
    average: mean(scores) ?? 0,
    count: scores.length,
  }));
}

/** Γενικός μέσος όρος = μέσος όρος των μέσων όρων των μαθημάτων. */
export function overallAverage(subjects: readonly SubjectAverage[]): number | null {
  return mean(subjects.map((s) => s.average));
}

export interface TestGroup {
  testId: string;
  title: string;
  date: string;
  grades: Grade[];
  average: number;
}

/** Ομαδοποιεί βαθμούς σε τεστ (νεότερα πρώτα). Παλιά δεδομένα χωρίς testId ομαδοποιούνται ανά τίτλο+ημερομηνία. */
export function groupByTest(grades: readonly Grade[]): TestGroup[] {
  const groups = new Map<string, Grade[]>();
  for (const grade of grades) {
    const key = grade.testId || `${grade.title}|${grade.date}`;
    groups.set(key, [...(groups.get(key) ?? []), grade]);
  }
  return [...groups.entries()]
    .map(([testId, list]) => ({
      testId,
      title: list[0]?.title ?? '',
      date: list[0]?.date ?? '',
      grades: list,
      average: mean(list.map((g) => g.score)) ?? 0,
    }))
    .sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title, 'el'));
}

export type ScoreInput = { kind: 'empty' } | { kind: 'ok'; value: number } | { kind: 'invalid' };

/** Διαβάζει βαθμό από κείμενο: δέχεται κόμμα ή τελεία, κενό = δεν βαθμολογήθηκε, επιτρέπεται 0–20. */
export function parseScore(input: string): ScoreInput {
  const text = input.trim().replace(',', '.');
  if (text === '') return { kind: 'empty' };
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(text)) return { kind: 'invalid' };
  const value = Number(text);
  if (!Number.isFinite(value) || value < 0 || value > MAX_SCORE) return { kind: 'invalid' };
  return { kind: 'ok', value: round1(value) };
}

/** 'ΗΗ/ΜΜ/ΕΕΕΕ' (ή με - ή .) → 'YYYY-MM-DD'· null αν δεν είναι υπαρκτή ημερομηνία. */
export function parseGreekDate(input: string): string | null {
  const match = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(input.trim());
  if (!match) return null;
  const [day, month, year] = [Number(match[1]), Number(match[2]), Number(match[3])] as [
    number,
    number,
    number,
  ];
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null;
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${year}-${pad(month)}-${pad(day)}`;
}

/** 'YYYY-MM-DD' → 'ΗΗ/ΜΜ/ΕΕΕΕ'. */
export function formatGreekDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}
