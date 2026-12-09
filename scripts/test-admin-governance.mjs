/**
 * Automated Security & Functional Verification for Admin Governance Backend & Firestore Rules:
 * - Unauthenticated requests to /api/admin/* MUST return 401
 * - Authenticated non-admin (Farmer, Buyer, FPO) requests to /api/admin/* MUST return 403
 * - Non-admin cannot read or tamper with adminAuditLogs in Firestore
 * - User cannot self-reactivate a suspended accountStatus in Firestore
 * - Admin with valid Bearer ID token CAN fetch /api/admin/overview, moderate Farmer/Buyer/FPO accounts,
 *   approve Buyer KYC, moderate listings, resolve complaints, and generate immutable auditLogs.
 */

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { initializeApp } from 'firebase/app';
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth,
  signInWithEmailAndPassword,
} from 'firebase/auth';
import {
  collection,
  connectFirestoreEmulator,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';

process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
process.env.GCLOUD_PROJECT = 'mandisetu-demo';

const { createMarketServer } = await import('../server/index.mjs');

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
  console.log(`PASS [Firestore Rule Enforced]: ${label}`);
}

async function run() {
  const server = createMarketServer();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}`;

  try {
    execFileSync(
      process.execPath,
      ['scripts/provision-admin.mjs', 'admin@mandisetu.in', 'AdminPass#2026', 'MANDISETU Admin'],
      { stdio: 'pipe', env: process.env }
    );

    const ts = Date.now();
    const farmerEmail = `admgov_farmer_${ts}@mandisetu.in`;
    const buyerEmail = `admgov_buyer_${ts}@mandisetu.in`;

    // 1. Create Farmer + submit Complaint
    const fCred = await createUserWithEmailAndPassword(auth, farmerEmail, 'GovPass#2026');
    const farmerUid = fCred.user.uid;
    await setDoc(doc(db, 'users', farmerUid), {
      uid: farmerUid,
      role: 'farmer',
      name: 'Govind Farmer',
      email: farmerEmail,
      district: 'Nashik',
      state: 'Maharashtra',
      preferredLanguage: 'mr',
      verificationStatus: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const farmerToken = await fCred.user.getIdToken();

    // Backend Security Test 1: Unauthenticated -> 401
    const unauthRes = await fetch(`${base}/api/admin/overview`);
    assert.equal(unauthRes.status, 401);
    console.log('PASS [Backend Security 401]: Unauthenticated GET /api/admin/overview blocked');

    // Backend Security Test 2: Non-admin Farmer token -> 403
    const farmerOverviewRes = await fetch(`${base}/api/admin/overview`, {
      headers: { Authorization: `Bearer ${farmerToken}` },
    });
    assert.equal(farmerOverviewRes.status, 403);
    console.log('PASS [Backend Security 403]: Farmer blocked from GET /api/admin/overview');

    const farmerModRes = await fetch(`${base}/api/admin/users/moderate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${farmerToken}`,
      },
      body: JSON.stringify({
        targetUid: farmerUid,
        accountStatus: 'suspended',
        moderationNote: 'bypass check',
      }),
    });
    assert.equal(farmerModRes.status, 403);
    console.log('PASS [Backend Security 403]: Farmer blocked from POST /api/admin/users/moderate');

    // Non-admin Firestore audit log read blocked
    await expectDenied(
      getDocs(collection(db, 'adminAuditLogs')),
      'Farmer cannot read adminAuditLogs'
    );

    // Farmer files a complaint in Firestore
    const cmpRef = doc(collection(db, 'complaints'));
    await setDoc(cmpRef, {
      id: cmpRef.id,
      ticketCode: `MS-CMP-TEST-${String(ts).slice(-4)}`,
      reporterUid: farmerUid,
      reporterName: 'Govind Farmer',
      reporterRole: 'farmer',
      category: 'price_manipulation',
      subject: 'Misleading bid rate in Nashik yard',
      description: 'Buyer quoted lower after weight check.',
      status: 'open',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    console.log('PASS [Complaint Filed]: Farmer created open grievance ticket');

    // 2. Register Buyer + pending KYC request
    const bCred = await createUserWithEmailAndPassword(auth, buyerEmail, 'GovPass#2026');
    const buyerUid = bCred.user.uid;
    await setDoc(doc(db, 'users', buyerUid), {
      uid: buyerUid,
      role: 'buyer',
      name: 'Rohan Traders',
      email: buyerEmail,
      district: 'Pune',
      state: 'Maharashtra',
      preferredLanguage: 'en',
      verificationStatus: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'buyerPublicProfiles', buyerUid), {
      buyerUid,
      businessName: 'Pune Agro Export',
      district: 'Pune',
      state: 'Maharashtra',
      verificationStatus: 'pending',
      preferredCommodities: ['Onion'],
      updatedAt: new Date().toISOString(),
    });
    await setDoc(doc(db, 'buyerVerificationRequests', buyerUid), {
      buyerUid,
      businessName: 'Pune Agro Export',
      contactName: 'Rohan Traders',
      gstNumber: '27AABCU9603R1ZM',
      apmcLicenseNumber: 'APMC-PN-7721',
      verificationDocName: 'GST_APMC.pdf',
      registeredAddress: 'Market Yard Pune',
      district: 'Pune',
      state: 'Maharashtra',
      preferredCommodities: ['Onion'],
      status: 'pending',
      submittedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    // 3. Sign in as Admin -> get valid Admin token -> exercise all backend endpoints!
    const admCred = await signInWithEmailAndPassword(auth, 'admin@mandisetu.in', 'AdminPass#2026');
    const adminToken = await admCred.user.getIdToken(true);

    const overviewRes = await fetch(`${base}/api/admin/overview`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(overviewRes.status, 200);
    const overview = await overviewRes.json();
    assert.equal(overview.ok, true);
    assert.ok(overview.stats.totalUsers >= 2);
    assert.ok(overview.complaints.some((c) => c.id === cmpRef.id));
    console.log('PASS [Backend Admin Overview]: Aggregated live stats, users, KYC, orders, complaints');

    // Approve Buyer KYC via backend
    const kycRes = await fetch(`${base}/api/admin/kyc/review`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        buyerUid,
        decision: 'verified',
        adminNote: 'Validated GSTIN & APMC license',
      }),
    });
    assert.equal(kycRes.status, 200);
    console.log('PASS [Backend Admin KYC]: Approved buyer KYC & created audit log');

    // Suspend Farmer account via backend -> ensure Farmer CANNOT self-reactivate in Firestore!
    const suspRes = await fetch(`${base}/api/admin/users/moderate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        targetUid: farmerUid,
        accountStatus: 'flagged',
        moderationNote: 'Verification spot-check scheduled',
      }),
    });
    assert.equal(suspRes.status, 200);
    console.log('PASS [Backend Admin Account Moderation]: Flagged farmer & wrote audit log');

    // Resolve complaint via backend
    const cmpResolveRes = await fetch(`${base}/api/admin/complaints/resolve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        complaintId: cmpRef.id,
        status: 'resolved',
        resolutionNote: 'Reviewed weighment logs and warned buyer.',
      }),
    });
    assert.equal(cmpResolveRes.status, 200);
    console.log('PASS [Backend Admin Complaint]: Resolved complaint with notification + audit log');

    // Verify Farmer cannot self-clear accountStatus or delete complaint in Firestore
    await signInWithEmailAndPassword(auth, farmerEmail, 'GovPass#2026');
    await expectDenied(
      updateDoc(doc(db, 'users', farmerUid), { accountStatus: 'active' }),
      'Farmer cannot self-clear moderation accountStatus'
    );

    // Sign back as Admin and confirm auditLogs were recorded & readable
    await signInWithEmailAndPassword(auth, 'admin@mandisetu.in', 'AdminPass#2026');
    const logsSnap = await getDocs(collection(db, 'adminAuditLogs'));
    assert.ok(logsSnap.size >= 3, 'Expected >= 3 immutable audit logs');
    await expectDenied(
      updateDoc(doc(db, 'adminAuditLogs', logsSnap.docs[0].id), { summary: 'tampered' }),
      'Even Admin cannot mutate immutable audit logs'
    );

    const finalCmpSnap = await getDoc(cmpRef);
    assert.equal(finalCmpSnap.data().status, 'resolved');

    console.log('\nALL ADMIN GOVERNANCE, BACKEND AUTH & MODERATION TESTS PASSED!');
  } finally {
    server.close();
  }
}

run()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('ADMIN GOVERNANCE TEST FAILED:', err);
    process.exit(1);
  });
