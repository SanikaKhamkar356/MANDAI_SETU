import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  connectAuthEmulator,
  getAuth,
  setPersistence,
  type Auth,
} from 'firebase/auth';
import {
  connectFirestoreEmulator,
  getFirestore,
  type Firestore,
} from 'firebase/firestore';

const useEmulator = import.meta.env.VITE_USE_FIREBASE_EMULATOR === 'true';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || (useEmulator ? 'demo-mandisetu-api-key' : ''),
  authDomain:
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ||
    (useEmulator ? 'mandisetu-demo.firebaseapp.com' : ''),
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || (useEmulator ? 'mandisetu-demo' : ''),
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ||
    (useEmulator ? 'mandisetu-demo.appspot.com' : ''),
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || (useEmulator ? '1234567890' : ''),
  appId:
    import.meta.env.VITE_FIREBASE_APP_ID || (useEmulator ? '1:1234567890:web:mandisetu' : ''),
};

export const isFirebaseConfigured = Boolean(
  useEmulator || (firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId)
);

export const isUsingFirebaseEmulator = useEmulator;

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;
let emulatorsConnected = false;

export function getFirebaseServices(): {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
} | null {
  if (!isFirebaseConfigured) {
    return null;
  }

  if (!appInstance) {
    appInstance = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
    authInstance = getAuth(appInstance);
    dbInstance = getFirestore(appInstance);

    if (useEmulator && !emulatorsConnected) {
      connectAuthEmulator(authInstance, 'http://127.0.0.1:9099', { disableWarnings: true });
      connectFirestoreEmulator(dbInstance, '127.0.0.1', 8181);
      emulatorsConnected = true;
    }

    setPersistence(authInstance, browserLocalPersistence).catch(() => undefined);
  }

  return {
    app: appInstance,
    auth: authInstance!,
    db: dbInstance!,
  };
}
