import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  getAuth,
  GoogleAuthProvider,
  inMemoryPersistence,
  setPersistence,
} from 'firebase/auth';
import { doc, getDocFromServer, initializeFirestore } from 'firebase/firestore';

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: 'AIzaSyB3eu7EpSB-yzQeDBprF-jRDt_zDFSKvUo',
  authDomain: 'reavivamento-cura-e-libertacao.firebaseapp.com',
  projectId: 'reavivamento-cura-e-libertacao',
  storageBucket: 'reavivamento-cura-e-libertacao.firebasestorage.app',
  messagingSenderId: '476487527061',
  appId: '1:476487527061:web:d459bcbc4c40316072899c',
};

// Initialize Firebase
export const app = initializeApp(firebaseConfig);
// Auto-detect long polling improves Firestore reliability inside iframe previews and strict proxies
export const db = initializeFirestore(app, {
  experimentalAutoDetectLongPolling: true,
});
export const auth = getAuth(app);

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

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
googleProvider.addScope('email');
googleProvider.addScope('profile');

export const BOOTSTRAPPED_ADMIN_EMAIL = 'carthagemauricio@gmail.com';
export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_AUTH_DOMAIN = firebaseConfig.authDomain;

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error) {
      const msg = error.message.toLowerCase();
      if (msg.includes('permission denied on the service') || msg.includes('the client is offline')) {
        console.warn(
          'Firestore indisponível para o projecto "reavivamento-cura-e-libertacao". Confirme na Consola Firebase que a base de dados Firestore foi criada e que a API Cloud Firestore está activa.'
        );
      }
    }
  }
}

void testConnection();
