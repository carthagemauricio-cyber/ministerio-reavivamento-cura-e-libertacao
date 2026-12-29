/**
 * Secure, idempotent Firebase Admin SDK script to configure and verify
 * the Primary Super Administrator (Root Admin) for:
 *   Project: reavivamento-cura-e-libertacao
 *
 * Usage (server / local trusted machine only — NEVER expose credentials to client):
 *   GOOGLE_APPLICATION_CREDENTIALS=/path/to/serviceAccountKey.json npm run admin:setup-root
 *   # or:
 *   FIREBASE_SERVICE_ACCOUNT_JSON='{"project_id":"reavivamento-cura-e-libertacao",...}' npm run admin:setup-root
 */
import fs from 'node:fs';
import dotenv from 'dotenv';
import { applicationDefault, cert, getApp, getApps, initializeApp, type ServiceAccount } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

dotenv.config();

const TARGET_PROJECT_ID = (process.env.FIREBASE_PROJECT_ID || 'reavivamento-cura-e-libertacao').trim();
const TARGET_EMAIL = (process.env.ROOT_ADMIN_EMAIL || 'carthagemauricio@gmail.com').trim().toLowerCase();
const DEFAULT_DISPLAY_NAME = (process.env.ROOT_ADMIN_DISPLAY_NAME || 'Primary Super Administrator').trim();

function loadAdminCredential() {
  const inlineJson = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim();
  if (inlineJson) {
    const parsed = JSON.parse(inlineJson) as ServiceAccount & { project_id?: string };
    const saProjectId = parsed.projectId || parsed.project_id;
    if (saProjectId && saProjectId !== TARGET_PROJECT_ID) {
      throw new Error(
        `Service account project_id ("${saProjectId}") does not match target project ("${TARGET_PROJECT_ID}"). Aborting.`
      );
    }
    return cert(parsed);
  }

  const credPath = (process.env.GOOGLE_APPLICATION_CREDENTIALS || '').trim();
  if (credPath) {
    if (!fs.existsSync(credPath)) {
      throw new Error(`GOOGLE_APPLICATION_CREDENTIALS file not found: ${credPath}`);
    }
    const parsed = JSON.parse(fs.readFileSync(credPath, 'utf-8')) as ServiceAccount & { project_id?: string };
    const saProjectId = parsed.projectId || parsed.project_id;
    if (saProjectId && saProjectId !== TARGET_PROJECT_ID) {
      throw new Error(
        `Service account project_id ("${saProjectId}") does not match target project ("${TARGET_PROJECT_ID}"). Aborting.`
      );
    }
    return cert(parsed);
  }

  return applicationDefault();
}

async function main() {
  if (!process.env.FIREBASE_SERVICE_ACCOUNT_JSON && !process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    console.error(
      [
        'ERROR: Missing Firebase Admin SDK credentials.',
        'Provide either:',
        '  1) GOOGLE_APPLICATION_CREDENTIALS=/secure/path/service-account.json',
        '  2) FIREBASE_SERVICE_ACCOUNT_JSON=\'{...}\'',
        'Download the service account key in Firebase Console -> Project Settings -> Service accounts.',
        'Never commit this key to Git or expose it in frontend code.',
      ].join('\n')
    );
    process.exit(1);
  }

  const app = getApps().length
    ? getApp()
    : initializeApp({
        credential: loadAdminCredential(),
        projectId: TARGET_PROJECT_ID,
      });

  const auth = getAuth(app);
  const db = getFirestore(app);

  // 1) Locate existing Firebase Auth user by exact email (never create duplicates)
  let userRecord;
  try {
    userRecord = await auth.getUserByEmail(TARGET_EMAIL);
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === 'auth/user-not-found') {
      console.error(
        `ERROR: No existing Firebase Auth user found for "${TARGET_EMAIL}" in project "${TARGET_PROJECT_ID}". No duplicate account was created.`
      );
      process.exit(1);
    }
    throw err;
  }

  const uid = userRecord.uid;
  const existingClaims = (userRecord.customClaims || {}) as Record<string, unknown>;

  // 2) Assign authoritative Firebase Custom Claims while preserving unrelated claims
  const nextClaims = {
    ...existingClaims,
    role: 'super_admin',
    superAdmin: true,
    rootAdmin: true,
  };
  await auth.setCustomUserClaims(uid, nextClaims);

  // 3) Preserve existing displayName; only populate if currently empty
  const effectiveName = (userRecord.displayName || '').trim() || DEFAULT_DISPLAY_NAME;
  if (!(userRecord.displayName || '').trim()) {
    await auth.updateUser(uid, { displayName: effectiveName });
  }

  // 4) Synchronize Firestore /admins/{uid} matching isValidAdminUser security rule schema
  const adminDocRef = db.collection('admins').doc(uid);
  const existingSnap = await adminDocRef.get();
  if (existingSnap.exists) {
    const existingData = existingSnap.data() || {};
    await adminDocRef.set(
      {
        uid,
        email: TARGET_EMAIL,
        name: String(existingData.name || effectiveName).slice(0, 120),
        role: 'super_admin',
        addedBy: String(existingData.addedBy || uid).slice(0, 128),
        createdAt: existingData.createdAt || FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
  } else {
    await adminDocRef.set({
      uid,
      email: TARGET_EMAIL,
      name: effectiveName.slice(0, 120),
      role: 'super_admin',
      addedBy: uid,
      createdAt: FieldValue.serverTimestamp(),
    });
  }

  // 5) Re-read and verify both Auth custom claims and Firestore /admins/{uid}
  const verifiedUser = await auth.getUser(uid);
  const verifiedDoc = await adminDocRef.get();

  console.log(
    JSON.stringify(
      {
        status: 'VERIFIED',
        projectId: TARGET_PROJECT_ID,
        uid: verifiedUser.uid,
        email: verifiedUser.email,
        displayName: verifiedUser.displayName || effectiveName,
        emailVerified: verifiedUser.emailVerified,
        disabled: verifiedUser.disabled,
        customClaims: verifiedUser.customClaims,
        firestoreAdminDocExists: verifiedDoc.exists,
        firestoreAdminRole: verifiedDoc.data()?.role || null,
        nextStep:
          'Sign out and sign back in (or refresh ID token) on desktop and Android so the new custom claims take effect immediately.',
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error('FAILED:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
