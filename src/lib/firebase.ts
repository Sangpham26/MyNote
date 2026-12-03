import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  connectAuthEmulator,
  type Auth,
} from 'firebase/auth';
import {
  initializeFirestore,
  getFirestore,
  connectFirestoreEmulator,
  persistentLocalCache,
  persistentMultipleTabManager,
  terminate,
  clearIndexedDbPersistence,
  type Firestore,
} from 'firebase/firestore';

const REQUIRED_ENV_KEYS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
] as const;

export type FirebaseEnvKey = (typeof REQUIRED_ENV_KEYS)[number];

export function getMissingFirebaseEnvVars(): FirebaseEnvKey[] {
  return REQUIRED_ENV_KEYS.filter((key) => {
    const val = import.meta.env[key];
    return typeof val !== 'string' || val.trim().length === 0;
  });
}

export const missingFirebaseEnvVars = getMissingFirebaseEnvVars();
export const isFirebaseConfigured = missingFirebaseEnvVars.length === 0;
export const useFirebaseEmulators = import.meta.env.VITE_USE_EMULATORS === 'true';

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;
let authEmulatorConnected = false;
let firestoreEmulatorConnected = false;

function createFirestoreInstance(app: FirebaseApp): Firestore {
  let fs: Firestore;
  try {
    fs = initializeFirestore(app, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
  } catch {
    fs = getFirestore(app);
  }

  if (useFirebaseEmulators && !firestoreEmulatorConnected) {
    try {
      connectFirestoreEmulator(fs, '127.0.0.1', 8080);
      firestoreEmulatorConnected = true;
    } catch {
      // Emulator already connected
    }
  }
  return fs;
}

if (isFirebaseConfigured) {
  const existingApps = getApps();
  appInstance =
    existingApps.length > 0
      ? existingApps[0]
      : initializeApp({
          apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
          authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
          projectId: getSafeProjectId(),
          storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
          messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
          appId: import.meta.env.VITE_FIREBASE_APP_ID,
        });

  authInstance = getAuth(appInstance);
  if (useFirebaseEmulators && !authEmulatorConnected) {
    try {
      connectAuthEmulator(authInstance, 'http://127.0.0.1:9099', {
        disableWarnings: true,
      });
      authEmulatorConnected = true;
    } catch {
      // Emulator already connected
    }
  }

  dbInstance = createFirestoreInstance(appInstance);
}

function getSafeProjectId(): string {
  return useFirebaseEmulators
    ? 'demo-mynote'
    : import.meta.env.VITE_FIREBASE_PROJECT_ID;
}

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function getFirebaseAuth(): Auth {
  if (!authInstance) {
    throw new Error('Firebase Auth chưa được cấu hình.');
  }
  return authInstance;
}

export function getFirebaseDb(): Firestore {
  if (!dbInstance) {
    throw new Error('Cloud Firestore chưa được cấu hình.');
  }
  return dbInstance;
}

/**
 * Xóa cache offline của Firestore khi người dùng đăng xuất để tránh lộ dữ liệu
 * trên thiết bị dùng chung.
 */
export async function clearFirestoreOfflineCache(): Promise<void> {
  if (!appInstance || !dbInstance) return;
  try {
    await terminate(dbInstance);
    await clearIndexedDbPersistence(dbInstance);
  } catch {
    // Có thể bỏ qua nếu trình duyệt không hỗ trợ IndexedDB hoặc tab khác đang mở
  } finally {
    firestoreEmulatorConnected = false;
    dbInstance = createFirestoreInstance(appInstance);
  }
}
