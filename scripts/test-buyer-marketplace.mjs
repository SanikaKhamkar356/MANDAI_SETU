/**
 * Automated Verification for Buyer Marketplace:
 * - Backend validation endpoints (/api/marketplace/validate-requirement & validate-offer)
 * - Firestore security rules & PII privacy protection
 * - Admin verification gate, offer negotiation & secure 1-to-1 inquiry workflow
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
import { createMarketServer } from '../server/index.mjs';

const app = initializeApp({
  apiKey: 'demo-mandisetu-api-key',
  authDomain: 'mandisetu-demo.firebaseapp.com',
  projectId: 'mandisetu-demo',
});

const auth = getAuth(app);
const db = getFirestore(app);
connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
connectFirestoreEmulator(db, '127.0.0.1', 8181);

async function expectDenied(promise, label) {
  let denied = false;
  try {
    await promise;
  } catch (err) {
    const msg = String(err?.code || err?.message || '');
    if (msg.includes('permission-denied') || msg.includes('PERMISSION_DENIED')) {
      denied = true;
    } else {
      throw err;
    }
  }
  assert.equal(denied, true, `Expected permission-denied for: ${label}`);
  console.log(`PASS [Privacy/Rule Blocked]: ${label}`);
}

async function run() {
  // 1. Backend Validation Endpoints
  const server = createMarketServer();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}`;

  try {
    const unverifiedReq = await fetch(`${base}/api/marketplace/validate-requirement`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        buyerVerified: false,
        commodity: 'Onion',
        variety: 'Red',
        grade: 'A',
        requiredQuantityQtl: 100,
        targetPricePerQtl: 2800,
        deliveryLocation: 'Pune APMC',
        deadline: '2026-12-25',
      }),
    });
    assert.equal(unverifiedReq.status, 400);

    const validReq = await fetch(`${base}/api/marketplace/validate-requirement`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        buyerVerified: true,
        commodity: 'Onion',
        variety: 'Red',
        grade: 'A',
        requiredQuantityQtl: 100,
        targetPricePerQtl: 2800,
        deliveryLocation: 'Pune APMC',
        deadline: '2026-12-25',
      }),
    });
    assert.equal(validReq.status, 200);

    const badOffer = await fetch(`${base}/api/marketplace/validate-offer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        commodity: 'Onion',
        variety: 'Red',
        grade: 'A',
        offeredQuantityQtl: -5,
        offeredPricePerQtl: 2700,
      }),
    });
    assert.equal(badOffer.status, 400);
    console.log('PASS [Backend Validation]: Verified requirement & offer validation endpoints');
  } finally {
    server.close();
  }

  // 2. Firestore Privacy, Admin Verification Gate & Negotiation Workflow
  const ts = Date.now();
  const buyerEmail = `buyer.mkt.${ts}@deccan.in`;
  const farmerEmail = `farmer.980011${String(ts).slice(-4)}@mandisetu.auth`;
  const outsiderEmail = `outsider.${ts}@other.in`;
  const adminEmail = `admin.mkt.${ts}@mandisetu.in`;

  // Provision Admin
  execFileSync(
    'node',
    ['scripts/provision-admin.mjs', adminEmail, 'AdminPass#2026', 'Meera Admin'],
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

  // Register Buyer (pending)
  const bCred = await createUserWithEmailAndPassword(auth, buyerEmail, 'BuyerPass123');
  const buyerUid = bCred.user.uid;
  await setDoc(doc(db, 'users', buyerUid), {
    uid: buyerUid,
    role: 'buyer',
    name: 'Ananya',
    email: buyerEmail,
    phone: '+91 9819077214',
    preferredLanguage: 'en',
    verificationStatus: 'pending',
    createdAt: serverTimestamp(),
  });
  await setDoc(doc(db, 'buyerPublicProfiles', buyerUid), {
    buyerUid,
    businessName: 'Deccan Agro',
    district: 'Navi Mumbai',
    state: 'Maharashtra',
    verificationStatus: 'pending',
    preferredCommodities: ['Onion'],
    updatedAt: new Date().toISOString(),
  });
  await setDoc(doc(db, 'buyerVerificationRequests', buyerUid), {
    buyerUid,
    businessName: 'Deccan Agro',
    gstNumber: '27AAACD1234F1Z5',
    apmcLicenseNumber: 'APMC-9911',
    status: 'pending',
    submittedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });

  // Unverified Buyer CANNOT self-approve or publish requirement
  await expectDenied(
    updateDoc(doc(db, 'buyerPublicProfiles', buyerUid), { verificationStatus: 'verified' }),
    'Buyer self-approving public verified badge'
  );
  await expectDenied(
    setDoc(doc(db, 'purchaseRequirements', `req-unver-${ts}`), {
      id: `req-unver-${ts}`,
      buyerUid,
      buyerVerified: true,
      commodity: 'Onion',
      requiredQuantityQtl: 100,
      targetPricePerQtl: 2800,
    }),
    'Unverified Buyer publishing purchase requirement'
  );
  await signOut(auth);

  // Admin verifies Buyer
  await signInWithEmailAndPassword(auth, adminEmail, 'AdminPass#2026');
  await updateDoc(doc(db, 'users', buyerUid), { verificationStatus: 'verified', kycVerified: true });
  await updateDoc(doc(db, 'buyerVerificationRequests', buyerUid), { status: 'verified' });
  await updateDoc(doc(db, 'buyerPublicProfiles', buyerUid), { verificationStatus: 'verified' });
  await signOut(auth);
  console.log('PASS [Admin KYC]: Admin verified Buyer and unlocked publishing');

  // Verified Buyer publishes requirement
  await signInWithEmailAndPassword(auth, buyerEmail, 'BuyerPass123');
  const reqId = `req-${ts}`;
  await setDoc(doc(db, 'purchaseRequirements', reqId), {
    id: reqId,
    reqCode: 'REQ-5501',
    buyerUid,
    buyerBusinessName: 'Deccan Agro',
    buyerDistrict: 'Navi Mumbai',
    buyerState: 'Maharashtra',
    buyerVerified: true,
    commodity: 'Onion',
    variety: 'Red',
    grade: 'A',
    requiredQuantityQtl: 100,
    agreedQuantityQtl: 0,
    targetPricePerQtl: 2800,
    deliveryLocation: 'Vashi APMC',
    deadline: '2026-12-25',
    status: 'open',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
  await signOut(auth);

  // Farmer registers, CANNOT read Buyer's private users/KYC docs, CAN read public profile & requirement
  const fCred = await createUserWithEmailAndPassword(auth, farmerEmail, 'FarmPass123');
  const farmerUid = fCred.user.uid;
  await setDoc(doc(db, 'users', farmerUid), {
    uid: farmerUid,
    role: 'farmer',
    name: 'Ramesh',
    preferredLanguage: 'en',
    verificationStatus: 'active',
    createdAt: serverTimestamp(),
  });
  await expectDenied(
    getDoc(doc(db, 'users', buyerUid)),
    'Farmer reading Buyer private user record (email/phone)'
  );
  await expectDenied(
    getDoc(doc(db, 'buyerVerificationRequests', buyerUid)),
    'Farmer reading Buyer private GST/KYC verification docs'
  );
  const pubSnap = await getDoc(doc(db, 'buyerPublicProfiles', buyerUid));
  assert.equal(pubSnap.data().verificationStatus, 'verified');
  assert.equal('email' in pubSnap.data(), false, 'Public profile must never include email');
  assert.equal('phone' in pubSnap.data(), false, 'Public profile must never include phone');

  // Farmer submits offer & opens inquiry
  const offerId = `off-${ts}`;
  await setDoc(doc(db, 'sellingOffers', offerId), {
    id: offerId,
    offerCode: 'OFF-1122',
    requirementId: reqId,
    reqCode: 'REQ-5501',
    buyerUid,
    buyerBusinessName: 'Deccan Agro',
    sellerUid: farmerUid,
    sellerName: 'Ramesh',
    sellerRole: 'farmer',
    sellerLocation: 'Nashik, Maharashtra',
    commodity: 'Onion',
    variety: 'Red',
    grade: 'A',
    offeredQuantityQtl: 40,
    offeredPricePerQtl: 2750,
    lastUpdatedByRole: 'farmer',
    status: 'submitted',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });

  const inqId = `inq__${reqId}__${farmerUid}`;
  await setDoc(doc(db, 'marketplaceInquiries', inqId), {
    id: inqId,
    requirementId: reqId,
    reqCode: 'REQ-5501',
    buyerUid,
    sellerUid: farmerUid,
    commodity: 'Onion',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
  await setDoc(doc(db, 'marketplaceInquiries', inqId, 'messages', `msg-${ts}`), {
    id: `msg-${ts}`,
    inquiryId: inqId,
    senderUid: farmerUid,
    senderLabel: 'Ramesh',
    senderRole: 'farmer',
    text: 'Can deliver 40 Qtl Grade A Red Onion by Dec 15.',
    createdAt: new Date().toISOString(),
  });
  await signOut(auth);

  // Outsider user CANNOT read private offer or inquiry messages
  const oCred = await createUserWithEmailAndPassword(auth, outsiderEmail, 'OtherPass123');
  await setDoc(doc(db, 'users', oCred.user.uid), {
    uid: oCred.user.uid,
    role: 'farmer',
    name: 'Outsider',
    preferredLanguage: 'en',
    verificationStatus: 'active',
    createdAt: serverTimestamp(),
  });
  await expectDenied(
    getDoc(doc(db, 'sellingOffers', offerId)),
    'Third party reading private selling offer'
  );
  await expectDenied(
    getDoc(doc(db, 'marketplaceInquiries', inqId, 'messages', `msg-${ts}`)),
    'Third party reading private inquiry messages'
  );
  await signOut(auth);

  // Buyer counters -> Farmer accepts -> status accepted_pending_settlement
  await signInWithEmailAndPassword(auth, buyerEmail, 'BuyerPass123');
  await updateDoc(doc(db, 'sellingOffers', offerId), {
    status: 'negotiating',
    counterPricePerQtl: 2720,
    counterQuantityQtl: 40,
    lastUpdatedByRole: 'buyer',
  });
  await signOut(auth);

  await signInWithEmailAndPassword(auth, farmerEmail, 'FarmPass123');
  await updateDoc(doc(db, 'sellingOffers', offerId), {
    status: 'accepted_pending_settlement',
    offeredPricePerQtl: 2720,
    lastUpdatedByRole: 'farmer',
  });
  // Farmer accepting counter also updates agreedQuantityQtl cleanly without modifying Buyer terms
  await updateDoc(doc(db, 'purchaseRequirements', reqId), {
    agreedQuantityQtl: 40,
    status: 'open',
    updatedAt: new Date().toISOString(),
  });
  await expectDenied(
    updateDoc(doc(db, 'purchaseRequirements', reqId), { targetPricePerQtl: 9999 }),
    'Farmer attempting to tamper with Buyer targetPricePerQtl'
  );
  const finalOffer = await getDoc(doc(db, 'sellingOffers', offerId));
  assert.equal(finalOffer.data().status, 'accepted_pending_settlement');
  const finalReq = await getDoc(doc(db, 'purchaseRequirements', reqId));
  assert.equal(finalReq.data().agreedQuantityQtl, 40);
  await signOut(auth);

  console.log('\nALL BUYER MARKETPLACE, PRIVACY & VALIDATION TESTS PASSED.');
}

run().catch((err) => {
  console.error('Marketplace test failed:', err);
  process.exit(1);
});
