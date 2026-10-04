import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export interface Branding {
  name: string;
  accentColor: string;
  logoUrl: string | null;
}

interface BrandingState {
  /** Το τελευταίο σχολείο που συνδέθηκε σε αυτή τη συσκευή (για να έχει branding και η οθόνη σύνδεσης). */
  last: Branding | null;
  remember: (branding: Branding) => void;
}

export const useBrandingStore = create<BrandingState>()(
  persist(
    (set) => ({
      last: null,
      remember: (branding) => set({ last: branding }),
    }),
    { name: 'school-branding', storage: createJSONStorage(() => AsyncStorage) },
  ),
);
