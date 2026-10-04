import { el } from './el';

type Leaves<T> = {
  [K in keyof T & string]: T[K] extends string
    ? K
    : T[K] extends readonly string[]
      ? never
      : `${K}.${Leaves<T[K]>}`;
}[keyof T & string];

export type TranslationKey = Leaves<typeof el>;

type Params = Record<string, string | number>;

/**
 * Επιστρέφει το ελληνικό κείμενο για ένα κλειδί, π.χ. t('auth.loginTitle').
 * Υποστηρίζει παραμέτρους: t('greeting.morning', { name: 'Μαρία' }).
 * Για προσθήκη αγγλικών αρκεί ένα δεύτερο λεξικό και επιλογή εδώ.
 */
export function t(key: TranslationKey, params?: Params): string {
  let value: unknown = el;
  for (const part of key.split('.')) {
    value = (value as Record<string, unknown>)[part];
  }
  if (typeof value !== 'string') return key;
  if (!params) return value;
  return value.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`));
}

/** Όνομα ημέρας για ISO ημέρα εβδομάδας (1 = Δευτέρα … 7 = Κυριακή). */
export function weekdayLabel(isoDay: number, style: 'short' | 'long' = 'long'): string {
  return el.days[style][isoDay - 1] ?? String(isoDay);
}
