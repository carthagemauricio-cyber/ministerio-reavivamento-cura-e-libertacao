import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  getAuth,
  inMemoryPersistence,
  setPersistence,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore, initializeFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: 'AIzaSyB3eu7EpSB-yzQeDBprF-jRDt_zDFSKvUo',
  authDomain: 'reavivamento-cura-e-libertacao.firebaseapp.com',
  projectId: 'reavivamento-cura-e-libertacao',
  storageBucket: 'reavivamento-cura-e-libertacao.firebasestorage.app',
  messagingSenderId: '476487527061',
  appId: '1:476487527061:web:d459bcbc4c40316072899c',
};

// Reuse existing Firebase app to avoid duplicate app initialization during reloads
const existingApps = getApps();
export const app = existingApps.length > 0 ? getApp() : initializeApp(firebaseConfig);
// Auto-detect long polling improves Firestore reliability inside iframe previews and strict proxies
export const db =
  existingApps.length > 0
    ? getFirestore(app)
    : initializeFirestore(app, {
        experimentalAutoDetectLongPolling: true,
      });
export const auth = getAuth(app);
const configuredBucket = (firebaseConfig.storageBucket || '').trim();
export const storage = configuredBucket
  ? getStorage(app, `gs://${configuredBucket.replace(/^gs:\/\//i, '')}`)
  : getStorage(app);

// Keep upload retries responsive on mobile networks and surface unprovisioned-bucket errors promptly
storage.maxUploadRetryTime = 20_000;
storage.maxOperationRetryTime = 15_000;

// Explicitly persist sessions locally with safe fallbacks for restricted Android WebViews
export const authPersistenceReady: Promise<void> = (async () => {
  try {
    await setPersistence(auth, browserLocalPersistence);
  } catch {
    try {
      await setPersistence(auth, browserSessionPersistence);
    } catch {
      try {
        await setPersistence(auth, inMemoryPersistence);
      } catch {
        // Keep Firebase default persistence
      }
    }
  }
})();

export const BOOTSTRAPPED_ADMIN_EMAIL = 'carthagemauricio@gmail.com';
export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_AUTH_DOMAIN = firebaseConfig.authDomain;
export const FIREBASE_STORAGE_BUCKET = configuredBucket;

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error) {
      const msg = error.message.toLowerCase();
      if (
        msg.includes('permission denied on the service') ||
        msg.includes('the client is offline') ||
        msg.includes('does not exist') ||
        msg.includes('not-found')
      ) {
        console.warn(
          'Firestore indisponível para o projecto "reavivamento-cura-e-libertacao". Confirme na Consola Firebase que a base de dados Firestore (default) foi criada e que a API Cloud Firestore está activa.'
        );
      }
    }
  }
}

void testConnection();
