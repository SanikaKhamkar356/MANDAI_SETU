/**
 * Secure Admin Provisioning Script (Out-of-Band CLI)
 * ------------------------------------------------------------------
 * Admin accounts MUST NEVER be registered via the public web client.
 * Run this script locally using a downloaded Firebase Service Account key
 * (or against Firebase Auth + Firestore Emulators for local verification).
 *
 * Usage (Production):
 *   set GOOGLE_APPLICATION_CREDENTIALS=path\to\serviceAccountKey.json
 *   node scripts/provision-admin.mjs admin@mandisetu.in "StrongPass#2026" "Meera Nair"
 *
 * Usage (Local Emulator):
 *   set FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099
 *   set FIRESTORE_EMULATOR_HOST=127.0.0.1:8080
 *   set GCLOUD_PROJECT=mandisetu-demo
 *   node scripts/provision-admin.mjs admin@mandisetu.in "AdminPass#2026" "Meera Nair"
 */

import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

const [, , email, password, displayName = 'MANDISETU Admin'] = process.argv;

if (!email || !password || password.length < 8) {
  console.error(
    'Usage: node scripts/provision-admin.mjs <email> <password(min 8 chars)> [displayName]'
  );
  process.exit(1);
}

const projectId = process.env.GCLOUD_PROJECT || process.env.VITE_FIREBASE_PROJECT_ID;
const isEmulator = Boolean(process.env.FIREBASE_AUTH_EMULATOR_HOST);

initializeApp(
  isEmulator
    ? { projectId: projectId || 'mandisetu-demo' }
    : { credential: applicationDefault(), projectId }
);

const auth = getAuth();
const db = getFirestore();

async function run() {
  let userRecord;
  try {
    userRecord = await auth.getUserByEmail(email);
    console.log(`Found existing user ${userRecord.uid}, updating admin role...`);
  } catch {
    userRecord = await auth.createUser({
      email,
      password,
      displayName,
      emailVerified: true,
    });
    console.log(`Created Firebase Auth user ${userRecord.uid}`);
  }

  // Set authoritative custom claim checked by firestore.rules
  await auth.setCustomUserClaims(userRecord.uid, { role: 'admin' });

  // Store public-safe profile metadata (NEVER store password)
  await db.collection('users').doc(userRecord.uid).set(
    {
      uid: userRecord.uid,
      role: 'admin',
      name: displayName,
      email,
      phone: '+91 99001 44509',
      village: 'Agri Command HQ',
      district: 'Pune',
      state: 'Maharashtra',
      preferredLanguage: 'en',
      verificationStatus: 'active',
      kycVerified: true,
      fpoName: 'MANDISETU Network Operations',
      primaryCrops: ['All Commodities'],
      acreage: 0,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  console.log(`Provisioned Admin account successfully for ${email} (uid: ${userRecord.uid}).`);
}

run().catch((err) => {
  console.error('Admin provisioning failed:', err);
  process.exit(1);
});
