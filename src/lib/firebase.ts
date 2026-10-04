import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  connectAuthEmulator,
  getAuth,
  getReactNativePersistence,
  initializeAuth,
  type Auth,
} from '@firebase/auth';
import { connectStorageEmulator, getStorage, type FirebaseStorage } from 'firebase/storage';
import {
  connectFirestoreEmulator,
  getFirestore,
  initializeFirestore,
  type Firestore,
} from 'firebase/firestore';

import { env } from './env';

const app: FirebaseApp = getApps().length
  ? getApp()
  : initializeApp({
      apiKey: env.firebaseApiKey,
      authDomain: env.firebaseAuthDomain,
      // Οι emulators τρέχουν με demo project· το id πρέπει να ταιριάζει (π.χ. στα URL των functions).
      projectId: env.emulatorHost ? 'demo-frontistirio' : env.firebaseProjectId,
      storageBucket: env.emulatorHost ? 'demo-frontistirio.appspot.com' : env.firebaseStorageBucket,
      messagingSenderId: env.firebaseMessagingSenderId,
      appId: env.firebaseAppId,
    });

// Το initializeAuth/initializeFirestore πετούν σφάλμα αν κληθούν δεύτερη φορά
// (π.χ. σε Fast Refresh), οπότε στην περίπτωση αυτή παίρνουμε το υπάρχον instance.
function createAuth(): Auth {
  try {
    return initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
  } catch {
    return getAuth(app);
  }
}

function createFirestore(): Firestore {
  try {
    // Αυτόματη ανίχνευση long-polling: αποφεύγει προβλήματα WebChannel σε κάποια δίκτυα/emulators.
    return initializeFirestore(app, {
      experimentalAutoDetectLongPolling: true,
      // Τα προαιρετικά πεδία (undefined) παραλείπονται αντί να προκαλούν σφάλμα εγγραφής.
      ignoreUndefinedProperties: true,
    });
  } catch {
    return getFirestore(app);
  }
}

export const auth: Auth = createAuth();
export const db: Firestore = createFirestore();
export const storage: FirebaseStorage = getStorage(app);

if (env.emulatorHost) {
  try {
    connectAuthEmulator(auth, `http://${env.emulatorHost}:9099`, { disableWarnings: true });
    connectFirestoreEmulator(db, env.emulatorHost, 8080);
    connectStorageEmulator(storage, env.emulatorHost, 9199);
  } catch {
    // Fast Refresh: οι emulators έχουν ήδη συνδεθεί.
  }
}
