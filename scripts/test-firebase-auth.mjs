/**
 * End-to-End Verification Script for MANDISETU Firebase Auth & Firestore Security Rules
 * Runs against Firebase Auth Emulator (127.0.0.1:9099) & Firestore Emulator (127.0.0.1:8080).
 */

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { initializeApp } from 'firebase/app';
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import {
  connectFirestoreEmulator,
  doc,
  getDoc,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';

const app = initializeApp({
  apiKey: 'demo-mandisetu-api-key',
  authDomain: 'mandisetu-demo.firebaseapp.com',
  projectId: 'mandisetu-demo',
});

const auth = getAuth(app);
const db = getFirestore(app);

connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
connectFirestoreEmulator(db, '127.0.0.1', 8181);

async function expectPermissionDenied(promise, label) {
  let denied = false;
  try {
    await promise;
  } catch (err) {
    if (err && (err.code === 'permission-denied' || String(err.message).includes('PERMISSION_DENIED'))) {
      denied = true;
    } else {
      throw err;
    }
  }
  assert.equal(denied, true, `Expected permission-denied for: ${label}`);
  console.log(`PASS [Security Rule Blocked]: ${label}`);
}

async function runTests() {
  const ts = Date.now();

  // 1. Farmer Registration + Mobile-mapped Auth + Firestore Profile
  const farmerEmail = `farmer.98234510${String(ts).slice(-2)}@mandisetu.auth`;
  const farmerCred = await createUserWithEmailAndPassword(auth, farmerEmail, 'FarmPass123');
  await setDoc(doc(db, 'users', farmerCred.user.uid), {
    uid: farmerCred.user.uid,
    role: 'farmer',
    name: 'Ramesh Deshmukh',
    phone: '+91 9823451042',
    village: 'Niphad',
    district: 'Nashik',
    state: 'Maharashtra',
    preferredLanguage: 'mr',
    verificationStatus: 'active',
    kycVerified: false,
    acreage: 4.5,
    primaryCrops: ['Red Onion', 'Soybean'],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  const farmerDoc = await getDoc(doc(db, 'users', farmerCred.user.uid));
  assert.equal(farmerDoc.exists(), true);
  assert.equal(farmerDoc.data().role, 'farmer');
  assert.equal('password' in farmerDoc.data(), false, 'Plaintext password must never be stored');
  console.log('PASS [Farmer]: Registered & verified Firestore profile');

  // Security Rule Check: Farmer cannot elevate own role or self-verify
  await expectPermissionDenied(
    updateDoc(doc(db, 'users', farmerCred.user.uid), { role: 'admin' }),
    'Farmer self-escalation to admin'
  );
  await expectPermissionDenied(
    updateDoc(doc(db, 'users', farmerCred.user.uid), { password: 'leaked-password' }),
    'Storing plaintext password field in Firestore'
  );

  // Farmer can update allowed profile fields (e.g., village & preferredLanguage)
  await updateDoc(doc(db, 'users', farmerCred.user.uid), {
    village: 'Pimpalgaon',
    preferredLanguage: 'hi',
    updatedAt: serverTimestamp(),
  });
  const updatedFarmer = await getDoc(doc(db, 'users', farmerCred.user.uid));
  assert.equal(updatedFarmer.data().village, 'Pimpalgaon');
  console.log('PASS [Farmer]: Allowed profile update succeeded');
  await signOut(auth);

  // 2. Buyer Registration + Pending Verification Rule Check
  const buyerEmail = `buyer.${ts}@deccanagro.in`;
  const buyerCred = await createUserWithEmailAndPassword(auth, buyerEmail, 'BuyerPass123');
  // Must block if buyer tries to self-create with verificationStatus='verified'
  await expectPermissionDenied(
    setDoc(doc(db, 'users', buyerCred.user.uid), {
      uid: buyerCred.user.uid,
      role: 'buyer',
      businessName: 'Deccan Agro',
      preferredLanguage: 'en',
      verificationStatus: 'verified',
      createdAt: serverTimestamp(),
    }),
    'Buyer self-approving verificationStatus on create'
  );

  await setDoc(doc(db, 'users', buyerCred.user.uid), {
    uid: buyerCred.user.uid,
    role: 'buyer',
    name: 'Ananya Kulkarni',
    businessName: 'Deccan Agro Processors',
    contactName: 'Ananya Kulkarni',
    email: buyerEmail,
    phone: '+91 9819077214',
    gstNumber: '27AAACD1234F1Z5',
    apmcLicenseNumber: 'APMC-MH-88421',
    verificationDocName: 'GST_Certificate.pdf',
    district: 'Navi Mumbai',
    state: 'Maharashtra',
    preferredLanguage: 'en',
    verificationStatus: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  const buyerDoc = await getDoc(doc(db, 'users', buyerCred.user.uid));
  assert.equal(buyerDoc.data().role, 'buyer');
  assert.equal(buyerDoc.data().verificationStatus, 'pending');
  // Buyer cannot read Farmer profile
  await expectPermissionDenied(
    getDoc(doc(db, 'users', farmerCred.user.uid)),
    'Buyer reading another user profile'
  );
  console.log('PASS [Buyer]: Registered with pending KYC & cross-user read blocked');
  await signOut(auth);

  // 3. FPO Registration + Public Admin Create Rejection
  const fpoEmail = `fpo.${ts}@sahyadri.org`;
  const fpoCred = await createUserWithEmailAndPassword(auth, fpoEmail, 'FpoPass123');
  // Client attempt to self-register as admin MUST be blocked by firestore.rules
  await expectPermissionDenied(
    setDoc(doc(db, 'users', fpoCred.user.uid), {
      uid: fpoCred.user.uid,
      role: 'admin',
      name: 'Fake Admin',
      preferredLanguage: 'en',
      verificationStatus: 'active',
    }),
    'Public client self-registering as admin'
  );

  await setDoc(doc(db, 'users', fpoCred.user.uid), {
    uid: fpoCred.user.uid,
    role: 'fpo',
    name: 'Vikram Patil',
    organizationName: 'Sahyadri Krishi FPO',
    fpoRegistrationNumber: 'FPO-MH-2026-418',
    representativeName: 'Vikram Patil',
    email: fpoEmail,
    phone: '+91 9422288310',
    village: 'Lasalgaon',
    district: 'Nashik',
    state: 'Maharashtra',
    memberCount: 140,
    preferredLanguage: 'mr',
    verificationStatus: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  const fpoDoc = await getDoc(doc(db, 'users', fpoCred.user.uid));
  assert.equal(fpoDoc.data().role, 'fpo');
  console.log('PASS [FPO]: Registered & public admin creation blocked');
  await signOut(auth);

  // 4. Out-of-Band Admin Provisioning + Admin Sign-In + Cross-User Verification Read
  const adminEmail = `admin.${ts}@mandisetu.in`;
  execFileSync(
    'node',
    ['scripts/provision-admin.mjs', adminEmail, 'AdminPass#2026', 'Meera Nair'],
    {
      stdio: 'inherit',
      env: {
        ...process.env,
        FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099',
        FIRESTORE_EMULATOR_HOST: '127.0.0.1:8181',
        GCLOUD_PROJECT: 'mandisetu-demo',
      },
    }
  );

  const adminCred = await signInWithEmailAndPassword(auth, adminEmail, 'AdminPass#2026');
  const tokenRes = await adminCred.user.getIdTokenResult();
  assert.equal(tokenRes.claims.role, 'admin');

  const adminDoc = await getDoc(doc(db, 'users', adminCred.user.uid));
  assert.equal(adminDoc.data().role, 'admin');

  // Admin CAN read Buyer profile and approve verificationStatus
  const buyerFromAdmin = await getDoc(doc(db, 'users', buyerCred.user.uid));
  assert.equal(buyerFromAdmin.exists(), true);
  await updateDoc(doc(db, 'users', buyerCred.user.uid), { verificationStatus: 'verified' });
  const buyerVerified = await getDoc(doc(db, 'users', buyerCred.user.uid));
  assert.equal(buyerVerified.data().verificationStatus, 'verified');
  console.log('PASS [Admin]: Provisioned out-of-band, signed in, and verified Buyer KYC');

  await signOut(auth);
  console.log('\nALL FIREBASE AUTH & FIRESTORE SECURITY RULE CHECKS PASSED.');
}

runTests().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});
