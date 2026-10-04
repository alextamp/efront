import { notebookLayout, notebookRadius, notebookTypography } from './notebook';

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = notebookRadius;
export const layout = notebookLayout;
export const typography = notebookTypography;

/** Ελάχιστο μέγεθος στόχου αφής (WCAG / Apple HIG / Material). */
export const minTouchTarget = notebookLayout.minTouchTarget;

export type TypographyVariant = keyof typeof typography;
