import { notebookFonts } from './notebook';

/**
 * Αρχεία γραμματοσειρών (Google Fonts, περιέχουν ελληνικά). Φορτώνονται μεμονωμένα
 * (όχι από το index του πακέτου) ώστε στο bundle να μπαίνουν μόνο τα 6 βάρη που χρησιμοποιούμε.
 */
export const notebookFontAssets = {
  [notebookFonts.serif]: require('@expo-google-fonts/alegreya/400Regular/Alegreya_400Regular.ttf'),
  [notebookFonts.serifItalic]: require('@expo-google-fonts/alegreya/400Regular_Italic/Alegreya_400Regular_Italic.ttf'),
  [notebookFonts.serifBold]: require('@expo-google-fonts/alegreya/700Bold/Alegreya_700Bold.ttf'),
  [notebookFonts.sans]: require('@expo-google-fonts/alegreya-sans/400Regular/AlegreyaSans_400Regular.ttf'),
  [notebookFonts.sansMedium]: require('@expo-google-fonts/alegreya-sans/500Medium/AlegreyaSans_500Medium.ttf'),
  [notebookFonts.sansBold]: require('@expo-google-fonts/alegreya-sans/700Bold/AlegreyaSans_700Bold.ttf'),
} as const;
