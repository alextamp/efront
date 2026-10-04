/**
 * Όλα τα tokens του οπτικού στυλ "Notebook": τετράδιο με γραμμές και κόκκινο περιθώριο,
 * μπλε μελάνι, κόκκινο στυλό, κίτρινα χαρτάκια. Κάθε χρώμα/διάσταση/γραμματοσειρά του
 * στυλ ζει εδώ· τα components διαβάζουν από το θέμα (useTheme), όχι από hardcoded τιμές.
 */

/** Φωτεινή παλέτα — ακριβώς όπως ορίζεται στο στυλ. */
export const notebookLight = {
  paper: '#FDFCF7',
  paperWhite: '#FFFFFF',
  ruleLine: '#D6E2F2',
  marginLine: '#E8A0A0',
  ink: '#1D3E8A',
  redPen: '#A3341F',
  text: '#1F2433',
  muted: '#4A4F60',
  cardBorder: '#D9D3C1',
  highlighter: '#FFF08A',
  sticky: '#FFF6B8',
  success: '#2F6B3A',
  dashed: '#C9C2AE',
  /** Απαλές αποχρώσεις για badges/φόντα καταστάσεων. */
  inkTint: '#E3EAFF',
  redTint: '#FBE3DD',
  successTint: '#DDEFE0',
  paperShade: '#F3EFE0',
  white: '#FFFFFF',
  shadow: '#000000',
} as const;

export type NotebookPalette = { [K in keyof typeof notebookLight]: string };

/**
 * Σκοτεινή παραλλαγή ("νυχτερινό τετράδιο"): το στυλ ορίζει μόνο φωτεινά χρώματα,
 * οπότε οι τιμές εδώ είναι παράγωγες, με αναλογίες αντίθεσης ≥ 4.5:1.
 */
export const notebookDark: NotebookPalette = {
  paper: '#171A24',
  paperWhite: '#1F2331',
  ruleLine: '#242A3B',
  marginLine: '#7A4545',
  ink: '#9DB4FF',
  redPen: '#FF9C88',
  text: '#F1F0EA',
  muted: '#B4B8C6',
  cardBorder: '#3A3F52',
  highlighter: '#F2DF5C',
  sticky: '#EADD8E',
  success: '#6FD08A',
  dashed: '#4A4F63',
  inkTint: '#233063',
  redTint: '#4A2620',
  successTint: '#1B3A25',
  paperShade: '#222637',
  white: '#FFFFFF',
  shadow: '#000000',
};

/** Το κείμενο πάνω σε highlighter / sticky είναι πάντα σκούρο, σε φωτεινό και σκοτεινό θέμα. */
export const onHighlighter = '#1F2433';
export const onSticky = '#1F2433';

export const notebookLayout = {
  /** Απόσταση οριζόντιων γραμμών του τετραδίου. */
  ruleSpacing: 32,
  ruleWidth: 1,
  /** Κόκκινο περιθώριο: θέση x και πάχος. */
  marginLineX: 44,
  marginLineWidth: 2,
  /** Το περιεχόμενο ξεκινά δεξιά από το περιθώριο. */
  contentPaddingLeft: 60,
  contentPaddingRight: 16,
  tabBarBorderWidth: 2,
  tabBarHeight: 56,
  /** Ελάχιστο μέγεθος στόχου αφής. */
  minTouchTarget: 48,
  cardBorderWidth: 1,
  /** Πάχος υπογράμμισης τίτλων ενότητας (χρώμα περιθωρίου). */
  sectionUnderline: 2,
} as const;

/** Ονόματα γραμματοσειρών όπως τα φορτώνει το expo-font (βλ. src/theme/fonts.ts). */
export const notebookFonts = {
  /** Alegreya (σερίφ): τίτλοι, ημερομηνίες, "χειρόγραφες" σημειώσεις. */
  serif: 'Alegreya_400Regular',
  serifItalic: 'Alegreya_400Regular_Italic',
  serifBold: 'Alegreya_700Bold',
  /** Alegreya Sans: κείμενο και UI. */
  sans: 'AlegreyaSans_400Regular',
  sansMedium: 'AlegreyaSans_500Medium',
  sansBold: 'AlegreyaSans_700Bold',
} as const;

export const notebookTypography = {
  title: { fontFamily: notebookFonts.serifBold, fontSize: 30, lineHeight: 36 },
  heading: { fontFamily: notebookFonts.serifBold, fontSize: 24, lineHeight: 30 },
  subheading: { fontFamily: notebookFonts.serifBold, fontSize: 20, lineHeight: 26 },
  body: { fontFamily: notebookFonts.sans, fontSize: 17, lineHeight: 24 },
  bodyStrong: { fontFamily: notebookFonts.sansBold, fontSize: 17, lineHeight: 24 },
  caption: { fontFamily: notebookFonts.sans, fontSize: 14, lineHeight: 20 },
  button: { fontFamily: notebookFonts.sansBold, fontSize: 17, lineHeight: 22 },
  /** Ημερομηνίες (Alegreya). */
  date: { fontFamily: notebookFonts.serif, fontSize: 17, lineHeight: 24 },
  /** "Χειρόγραφες" σημειώσεις (Alegreya πλάγια). */
  note: { fontFamily: notebookFonts.serifItalic, fontSize: 18, lineHeight: 25 },
  tab: { fontFamily: notebookFonts.sansBold, fontSize: 14, lineHeight: 18 },
} as const;

/** Μικρή κλίση σε κάρτες/χαρτάκια: −1° … +1° (sticky notes λίγο παραπάνω). */
export const notebookTilt = { cardMax: 1, stickyMax: 1.5 } as const;

/**
 * Ντετερμινιστική κλίση από ένα string (id), ώστε μια κάρτα να έχει πάντα την ίδια κλίση
 * και να μην "χορεύει" σε κάθε render. Επιστρέφει μοίρες στο [−max, +max].
 */
export function tiltFor(seed: string, max: number = notebookTilt.cardMax): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  const unit = ((Math.abs(hash) % 2001) - 1000) / 1000; // −1 … +1
  return Math.round(unit * max * 10) / 10;
}

export const notebookRadius = { sm: 3, md: 6, lg: 8, pill: 999 } as const;

export const notebookShadow = {
  sticky: {
    shadowOffset: { width: 2, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    elevation: 3,
  },
  card: {
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 1,
  },
} as const;
