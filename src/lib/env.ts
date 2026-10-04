// Το Expo ενσωματώνει τα EXPO_PUBLIC_* μόνο όταν γράφονται ως στατική πρόσβαση
// `process.env.EXPO_PUBLIC_X`, γι' αυτό δεν γίνεται δυναμική ανάγνωση με loop.
const raw = {
  EXPO_PUBLIC_FIREBASE_API_KEY: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  EXPO_PUBLIC_FIREBASE_PROJECT_ID: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  EXPO_PUBLIC_FIREBASE_APP_ID: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

const missing = Object.entries(raw)
  .filter(([, value]) => !value)
  .map(([name]) => name);

if (missing.length > 0) {
  throw new Error(
    `Λείπουν μεταβλητές περιβάλλοντος: ${missing.join(', ')}. ` +
      'Αντίγραψε το .env.example σε .env, συμπλήρωσέ το και ξαναξεκίνα το Metro με: npx expo start --clear',
  );
}

/**
 * Προαιρετικό: IP του υπολογιστή όπου τρέχουν οι Firebase emulators (π.χ. 192.168.1.10).
 * Όταν οριστεί, η εφαρμογή μιλά με τους emulators αντί για το πραγματικό project.
 */
const emulatorHost = process.env.EXPO_PUBLIC_EMULATOR_HOST?.trim() || null;

export const env = {
  emulatorHost,
  firebaseApiKey: raw.EXPO_PUBLIC_FIREBASE_API_KEY as string,
  firebaseAuthDomain: raw.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN as string,
  firebaseProjectId: raw.EXPO_PUBLIC_FIREBASE_PROJECT_ID as string,
  firebaseStorageBucket: raw.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET as string,
  firebaseMessagingSenderId: raw.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID as string,
  firebaseAppId: raw.EXPO_PUBLIC_FIREBASE_APP_ID as string,
};
