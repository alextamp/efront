import {
  notebookDark,
  notebookLight,
  onHighlighter,
  onSticky,
  type NotebookPalette,
} from './notebook';

/** Σημασιολογικά χρώματα που χρησιμοποιούν τα components, χτισμένα πάνω στα tokens του Notebook. */
export interface ColorPalette {
  /** Χαρτί (φόντο οθόνης). */
  background: string;
  /** Λευκή "κάρτα χαρτιού". */
  surface: string;
  surfaceAlt: string;
  /** Περίγραμμα καρτών. */
  border: string;
  /** Διακεκομμένοι διαχωριστές. */
  dashed: string;
  text: string;
  textMuted: string;
  /** Μπλε μελάνι: κύριο χρώμα, ενεργές καταστάσεις. */
  primary: string;
  onPrimary: string;
  primaryTint: string;
  onPrimaryTint: string;
  /** Κόκκινο στυλό: επείγοντα, βαθμοί, απουσίες. */
  danger: string;
  onDanger: string;
  dangerTint: string;
  onDangerTint: string;
  success: string;
  successTint: string;
  onSuccessTint: string;
  warningTint: string;
  onWarningTint: string;
  highlighter: string;
  onHighlighter: string;
  sticky: string;
  onSticky: string;
  ruleLine: string;
  marginLine: string;
  overlay: string;
}

function fromNotebook(p: NotebookPalette, isDark: boolean): ColorPalette {
  return {
    background: p.paper,
    surface: p.paperWhite,
    surfaceAlt: p.paperShade,
    border: p.cardBorder,
    dashed: p.dashed,
    text: p.text,
    textMuted: p.muted,
    primary: p.ink,
    // Λευκό πάνω στο μπλε μελάνι (φωτεινό)· σκούρο πάνω στο ανοιχτό μελάνι (σκοτεινό).
    onPrimary: isDark ? p.paper : p.white,
    primaryTint: p.inkTint,
    onPrimaryTint: p.ink,
    danger: p.redPen,
    onDanger: isDark ? p.paper : p.white,
    dangerTint: p.redTint,
    onDangerTint: p.redPen,
    success: p.success,
    successTint: p.successTint,
    onSuccessTint: p.success,
    warningTint: p.highlighter,
    onWarningTint: onHighlighter,
    highlighter: p.highlighter,
    onHighlighter,
    sticky: p.sticky,
    onSticky,
    ruleLine: p.ruleLine,
    marginLine: p.marginLine,
    overlay: isDark ? 'rgba(0, 0, 0, 0.6)' : 'rgba(31, 36, 51, 0.5)',
  };
}

export const lightColors = fromNotebook(notebookLight, false);
export const darkColors = fromNotebook(notebookDark, true);
