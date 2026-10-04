import type { ColorPalette } from './colors';
import { notebookDark, notebookLight } from './notebook';

/** Το προεπιλεγμένο μελάνι του Notebook· για αυτό το χρώμα το θέμα μένει ακριβώς όπως ορίζει το στυλ. */
export const DEFAULT_ACCENT = notebookLight.ink;

/** Ελάχιστη αναλογία αντίθεσης κειμένου (WCAG AA). */
export const MIN_CONTRAST = 4.5;

// ------------------------------------------------------------------ χρώματα

const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n));

export function parseHex(hex: string): [number, number, number] {
  const m = /^#([0-9A-Fa-f]{6})$/.exec(hex);
  if (!m) throw new Error(`Μη έγκυρο χρώμα: ${hex}`);
  const n = parseInt(m[1] as string, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export const isHexColor = (value: string) => /^#[0-9A-Fa-f]{6}$/.test(value);

export function toHex([r, g, b]: readonly [number, number, number]): string {
  const h = (v: number) =>
    Math.round(clamp(v, 0, 255))
      .toString(16)
      .padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`.toUpperCase();
}

/** Σχετική φωτεινότητα (WCAG). */
export function luminance(hex: string): number {
  const [r, g, b] = parseHex(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Αναλογία αντίθεσης WCAG μεταξύ δύο χρωμάτων (1–21). */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

export function toHsl(hex: string): [number, number, number] {
  const [r, g, b] = parseHex(hex).map((v) => v / 255) as [number, number, number];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h =
    max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

export function fromHsl([h, s, l]: readonly [number, number, number]): string {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] =
    h < 60
      ? [c, x, 0]
      : h < 120
        ? [x, c, 0]
        : h < 180
          ? [0, c, x]
          : h < 240
            ? [0, x, c]
            : h < 300
              ? [x, 0, c]
              : [c, 0, x];
  return toHex([(r + m) * 255, (g + m) * 255, (b + m) * 255]);
}

/** Ανάμειξη δύο χρωμάτων: amount = ποσοστό του πρώτου (0–1). */
export function mix(a: string, b: string, amount: number): string {
  const [ar, ag, ab] = parseHex(a);
  const [br, bg, bb] = parseHex(b);
  return toHex([
    ar * amount + br * (1 - amount),
    ag * amount + bg * (1 - amount),
    ab * amount + bb * (1 - amount),
  ]);
}

/**
 * Μετακινεί τη φωτεινότητα του `color` (διατηρώντας απόχρωση και κορεσμό) προς σκοτεινότερο ή
 * φωτεινότερο μέχρι να έχει αντίθεση ≥ minRatio με το `against`. Αν ήδη την έχει, επιστρέφεται όπως είναι.
 */
export function ensureContrast(
  color: string,
  against: string,
  direction: 'darker' | 'lighter',
  minRatio: number = MIN_CONTRAST,
): string {
  if (contrastRatio(color, against) >= minRatio) return color.toUpperCase();
  const [h, s, l] = toHsl(color);
  const step = direction === 'darker' ? -0.01 : 0.01;
  for (let lightness = l; lightness >= 0 && lightness <= 1; lightness += step) {
    const candidate = fromHsl([h, s, clamp(lightness)]);
    if (contrastRatio(candidate, against) >= minRatio) return candidate;
  }
  return direction === 'darker' ? '#000000' : '#FFFFFF';
}

// ------------------------------------------------------------------- θέμα

/**
 * Εφαρμόζει το χρώμα (accent) ενός σχολείου στο θέμα. Το Notebook παραμένει· αλλάζουν μόνο τα
 * «μελάνι» χρώματα (primary, onPrimary, primaryTint, onPrimaryTint), και πάντα με αντίθεση ≥ 4.5:1:
 *  • primary πάνω στο χαρτί και onPrimary πάνω στο primary,
 *  • onPrimaryTint πάνω στο primaryTint.
 * Στο προεπιλεγμένο χρώμα το θέμα επιστρέφεται αμετάβλητο.
 */
export function applyAccent(
  base: ColorPalette,
  accent: string | null | undefined,
  isDark: boolean,
): ColorPalette {
  if (!accent || !isHexColor(accent) || accent.toUpperCase() === DEFAULT_ACCENT) return base;

  const paper = isDark ? notebookDark.paper : notebookLight.paper;
  const surface = isDark ? notebookDark.paperWhite : notebookLight.paperWhite;

  // Πρέπει να διαβάζεται και πάνω στο χαρτί και πάνω στη λευκή κάρτα.
  let primary = ensureContrast(accent, paper, isDark ? 'lighter' : 'darker');
  primary = ensureContrast(primary, surface, isDark ? 'lighter' : 'darker');

  const onPrimary = isDark ? notebookDark.paper : notebookLight.white;
  const primaryTint = mix(primary, surface, isDark ? 0.22 : 0.12);
  const onPrimaryTint = ensureContrast(primary, primaryTint, isDark ? 'lighter' : 'darker');

  return { ...base, primary, onPrimary, primaryTint, onPrimaryTint };
}
