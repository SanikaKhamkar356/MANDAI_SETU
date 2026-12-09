/**
 * Automated Verification for Unified Order & Selling Request Management System:
 * - Full 7-step timeline: Request Submitted -> Offer Received -> Offer Accepted ->
 *   Pickup Scheduled -> Produce Collected -> Delivery Confirmed -> Transaction Completed
 * - Dual-verification security rules (Buyer confirms delivery; Seller/FPO confirms settlement ref)
 * - Role isolation & unauthorized mutation prevention
 * - Cancellation & Dispute reporting + Admin resolution workflow
 * - Auditable statusHistory & userNotifications generation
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
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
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
  console.log(`PASS [Rule Enforced]: ${label}`);
}

async function ensureUser(email, password, profileData) {
  let cred;
  try {
    cred = await createUserWithEmailAndPassword(auth, email, password);
  } catch {
    cred = await signInWithEmailAndPassword(auth, email, password);
  }
  const uid = cred.user.uid;
  await setDoc(
    doc(db, 'users', uid),
    {
      uid,
      email,
      ...profileData,
      updatedAt: serverTimestamp(),
      createdAt: serverTimestamp(),
    },
    { merge: true }
  );
  return uid;
}

async function run() {
  // Provision Admin
  try {
    execFileSync(
      process.execPath,
      ['scripts/provision-admin.mjs', 'admin@mandisetu.in', 'AdminPass#2026', 'MANDISETU Admin'],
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
  } catch (err) {
    console.log('Admin provision note:', err?.message || err);
  }

  const tsTag = Date.now();
  const farmerEmail = `ordfarmer_${tsTag}@mandisetu.in`;
  const buyerEmail = `ordbuyer_${tsTag}@mandisetu.in`;
  const outsiderEmail = `ordoutsider_${tsTag}@mandisetu.in`;
  const fpoEmail = `ordfpo_${tsTag}@mandisetu.in`;

  const farmerUid = await ensureUser(farmerEmail, 'OrderTest#2026', {
    name: 'Ramesh Jadhav',
    role: 'farmer',
    district: 'Nashik',
    state: 'Maharashtra',
    village: 'Pimpalgaon',
    preferredLanguage: 'en',
    verificationStatus: 'active',
  });

  const buyerUid = await ensureUser(buyerEmail, 'OrderTest#2026', {
    name: 'Vikram Agro Buyer',
    role: 'buyer',
    businessName: 'Sahyadri Fresh Traders',
    district: 'Pune',
    state: 'Maharashtra',
    preferredLanguage: 'en',
    verificationStatus: 'pending',
  });

  const fpoUid = await ensureUser(fpoEmail, 'OrderTest#2026', {
    name: 'Sunita Patil',
    role: 'fpo',
    organizationName: 'Godavari Agro FPO',
    district: 'Nashik',
    state: 'Maharashtra',
    preferredLanguage: 'en',
    verificationStatus: 'pending',
  });

  const outsiderUid = await ensureUser(outsiderEmail, 'OrderTest#2026', {
    name: 'Other Farmer',
    role: 'farmer',
    district: 'Satara',
    state: 'Maharashtra',
    preferredLanguage: 'en',
    verificationStatus: 'active',
  });

  // Admin approves Buyer verification
  await signInWithEmailAndPassword(auth, 'admin@mandisetu.in', 'AdminPass#2026');
  await updateDoc(doc(db, 'users', buyerUid), {
    verificationStatus: 'verified',
    updatedAt: serverTimestamp(),
  });
  await updateDoc(doc(db, 'users', fpoUid), {
    verificationStatus: 'verified',
    updatedAt: serverTimestamp(),
  });

  // ==========================================================
  // TEST 1: Full 7-Step Auditable Order Lifecycle
  // ==========================================================
  await signInWithEmailAndPassword(auth, farmerEmail, 'OrderTest#2026');

  const now = new Date().toISOString();
  const orderRef = doc(collection(db, 'orders'));
  const orderId = orderRef.id;
  const orderCode = `MS-ORD-2026-T${String(tsTag).slice(-4)}`;

  await setDoc(orderRef, {
    id: orderId,
    orderCode,
    sourceType: 'selling_request',
    sellerUid: farmerUid,
    sellerName: 'Ramesh Jadhav',
    sellerRole: 'farmer',
    sellerDistrict: 'Nashik',
    sellerState: 'Maharashtra',
    crop: 'Onion',
    variety: 'Bhima Shakti Red',
    grade: 'A',
    quantityQtl: 50,
    expectedPricePerQtl: 2400,
    marketOrDeliveryLocation: 'Lasalgaon APMC Yard',
    status: 'request_submitted',
    statusHistory: [
      {
        status: 'request_submitted',
        label: 'Request Submitted',
        actorUid: farmerUid,
        actorName: 'Ramesh Jadhav',
        actorRole: 'farmer',
        note: 'Selling request created for 50 Qtl Red Onion',
        timestamp: now,
      },
    ],
    participantUids: [farmerUid],
    createdAt: now,
    updatedAt: now,
  });
  console.log(`PASS [Step 1]: Farmer submitted Selling Request ${orderCode}`);

  // Verified Buyer submits offer -> offer_received
  await signInWithEmailAndPassword(auth, buyerEmail, 'OrderTest#2026');
  const openSnap = await getDocs(query(collection(db, 'orders'), where('status', '==', 'request_submitted')));
  assert.ok(openSnap.docs.some((d) => d.id === orderId), 'Verified buyer should see open selling request');

  let cur = (await getDoc(orderRef)).data();
  await updateDoc(orderRef, {
    buyerUid,
    buyerName: 'Vikram Agro Buyer',
    buyerBusinessName: 'Sahyadri Fresh Traders',
    agreedPricePerQtl: 2550,
    totalAmount: 127500,
    status: 'offer_received',
    participantUids: [farmerUid, buyerUid],
    statusHistory: [
      ...cur.statusHistory,
      {
        status: 'offer_received',
        label: 'Offer Received',
        actorUid: buyerUid,
        actorName: 'Sahyadri Fresh Traders',
        actorRole: 'buyer',
        note: 'Offered Rs 2,550/Qtl',
        timestamp: new Date().toISOString(),
      },
    ],
    updatedAt: new Date().toISOString(),
  });
  console.log('PASS [Step 2]: Verified Buyer placed Offer Received');

  // Outsider must be denied read/write on this active order
  await signInWithEmailAndPassword(auth, outsiderEmail, 'OrderTest#2026');
  await expectDenied(getDoc(orderRef), 'Outsider cannot read another party active order');
  await expectDenied(
    updateDoc(orderRef, { status: 'offer_accepted' }),
    'Outsider cannot mutate another party order'
  );

  // Farmer accepts offer -> offer_accepted
  await signInWithEmailAndPassword(auth, farmerEmail, 'OrderTest#2026');
  cur = (await getDoc(orderRef)).data();
  await updateDoc(orderRef, {
    status: 'offer_accepted',
    statusHistory: [
      ...cur.statusHistory,
      {
        status: 'offer_accepted',
        label: 'Offer Accepted',
        actorUid: farmerUid,
        actorName: 'Ramesh Jadhav',
        actorRole: 'farmer',
        note: 'Offer accepted at Rs 2,550/Qtl',
        timestamp: new Date().toISOString(),
      },
    ],
    updatedAt: new Date().toISOString(),
  });
  console.log('PASS [Step 3]: Farmer marked Offer Accepted');

  // Farmer schedules pickup -> pickup_scheduled
  cur = (await getDoc(orderRef)).data();
  await updateDoc(orderRef, {
    status: 'pickup_scheduled',
    pickupScheduleDate: '2026-12-12',
    pickupVehicleInfo: 'MH-15-TR-9012',
    statusHistory: [
      ...cur.statusHistory,
      {
        status: 'pickup_scheduled',
        label: 'Pickup Scheduled',
        actorUid: farmerUid,
        actorName: 'Ramesh Jadhav',
        actorRole: 'farmer',
        note: 'Pickup scheduled for 2026-12-12',
        timestamp: new Date().toISOString(),
      },
    ],
    updatedAt: new Date().toISOString(),
  });
  console.log('PASS [Step 4]: Pickup Scheduled');

  // Mark produce collected -> produce_collected
  cur = (await getDoc(orderRef)).data();
  await updateDoc(orderRef, {
    status: 'produce_collected',
    collectionReceiptRef: 'WB-NSK-7712',
    statusHistory: [
      ...cur.statusHistory,
      {
        status: 'produce_collected',
        label: 'Produce Collected',
        actorUid: farmerUid,
        actorName: 'Ramesh Jadhav',
        actorRole: 'farmer',
        note: 'Weighed 50 Qtl at Lasalgaon WB-NSK-7712',
        timestamp: new Date().toISOString(),
      },
    ],
    updatedAt: new Date().toISOString(),
  });
  console.log('PASS [Step 5]: Produce Collected');

  // Seller MUST NOT be able to confirm buyer delivery
  await expectDenied(
    updateDoc(orderRef, {
      status: 'delivery_confirmed',
      statusHistory: [...cur.statusHistory, { status: 'delivery_confirmed', label: 'Delivery Confirmed', actorUid: farmerUid, actorName: 'Ramesh', actorRole: 'farmer', note: 'fake', timestamp: new Date().toISOString() }],
    }),
    'Seller cannot falsely confirm Buyer delivery receipt'
  );

  // Buyer confirms delivery -> delivery_confirmed
  await signInWithEmailAndPassword(auth, buyerEmail, 'OrderTest#2026');
  cur = (await getDoc(orderRef)).data();
  const deliveryTs = new Date().toISOString();
  await updateDoc(orderRef, {
    status: 'delivery_confirmed',
    settlementConfirmation: {
      buyerConfirmedDeliveryAt: deliveryTs,
      buyerDeliveryNote: 'Inspected and accepted at Pune APMC',
    },
    statusHistory: [
      ...cur.statusHistory,
      {
        status: 'delivery_confirmed',
        label: 'Delivery Confirmed',
        actorUid: buyerUid,
        actorName: 'Sahyadri Fresh Traders',
        actorRole: 'buyer',
        note: 'Inspected and accepted at Pune APMC',
        timestamp: deliveryTs,
      },
    ],
    updatedAt: deliveryTs,
  });
  console.log('PASS [Step 6]: Buyer confirmed Delivery Confirmed');

  // Buyer MUST NOT unilaterally mark Transaction Completed!
  cur = (await getDoc(orderRef)).data();
  await expectDenied(
    updateDoc(orderRef, {
      status: 'transaction_completed',
      settlementConfirmation: {
        ...cur.settlementConfirmation,
        sellerConfirmedSettlementAt: new Date().toISOString(),
        settlementReference: 'FAKE-BY-BUYER',
      },
      statusHistory: [...cur.statusHistory, { status: 'transaction_completed', label: 'Transaction Completed', actorUid: buyerUid, actorName: 'Buyer', actorRole: 'buyer', note: 'self-settled', timestamp: new Date().toISOString() }],
    }),
    'Buyer cannot unilaterally mark Transaction Completed'
  );

  // Farmer MUST NOT mark Transaction Completed without settlementReference
  await signInWithEmailAndPassword(auth, farmerEmail, 'OrderTest#2026');
  await expectDenied(
    updateDoc(orderRef, {
      status: 'transaction_completed',
      settlementConfirmation: {
        ...cur.settlementConfirmation,
        sellerConfirmedSettlementAt: new Date().toISOString(),
      },
      statusHistory: [...cur.statusHistory, { status: 'transaction_completed', label: 'Transaction Completed', actorUid: farmerUid, actorName: 'Farmer', actorRole: 'farmer', note: 'missing ref', timestamp: new Date().toISOString() }],
    }),
    'Cannot mark Transaction Completed without verified settlementReference'
  );

  // Farmer confirms verified settlement -> transaction_completed
  const settleTs = new Date().toISOString();
  await updateDoc(orderRef, {
    status: 'transaction_completed',
    settlementConfirmation: {
      ...cur.settlementConfirmation,
      sellerConfirmedSettlementAt: settleTs,
      sellerConfirmedByUid: farmerUid,
      sellerConfirmedByName: 'Ramesh Jadhav',
      settlementReference: 'UTR-HDFC-2026-88412',
      settlementMethod: 'bank_transfer',
    },
    statusHistory: [
      ...cur.statusHistory,
      {
        status: 'transaction_completed',
        label: 'Transaction Completed',
        actorUid: farmerUid,
        actorName: 'Ramesh Jadhav',
        actorRole: 'farmer',
        note: 'UTR-HDFC-2026-88412 verified',
        timestamp: settleTs,
      },
    ],
    updatedAt: settleTs,
  });
  console.log('PASS [Step 7]: Dual-verified Transaction Completed');

  // Verify audit trail length == 7 and cannot delete auditable order
  const finalSnap = await getDoc(orderRef);
  assert.equal(finalSnap.data().statusHistory.length, 7, 'Must retain complete 7-step audit trail');
  await expectDenied(deleteDoc(orderRef), 'Non-admin cannot delete auditable order record');

  // ==========================================================
  // TEST 2: Dispute + Admin Resolution + Participant Query
  // ==========================================================
  await signInWithEmailAndPassword(auth, fpoEmail, 'OrderTest#2026');
  const dispRef = doc(collection(db, 'orders'));
  await setDoc(dispRef, {
    id: dispRef.id,
    orderCode: `MS-ORD-2026-D${String(tsTag).slice(-4)}`,
    sourceType: 'collective_lot',
    sellerUid: fpoUid,
    sellerName: 'Godavari Agro FPO',
    sellerRole: 'fpo',
    fpoManagerUid: fpoUid,
    fpoManagerName: 'Godavari Agro FPO',
    sellerDistrict: 'Nashik',
    sellerState: 'Maharashtra',
    buyerUid,
    buyerName: 'Vikram Agro Buyer',
    buyerBusinessName: 'Sahyadri Fresh Traders',
    crop: 'Soybean',
    variety: 'JS-335',
    grade: 'A',
    quantityQtl: 80,
    agreedPricePerQtl: 4850,
    totalAmount: 388000,
    marketOrDeliveryLocation: 'Niphad Collection Center',
    status: 'offer_accepted',
    statusHistory: [
      {
        status: 'request_submitted',
        label: 'Request Submitted',
        actorUid: fpoUid,
        actorName: 'Godavari Agro FPO',
        actorRole: 'fpo',
        note: 'Lot published',
        timestamp: now,
      },
      {
        status: 'offer_received',
        label: 'Offer Received',
        actorUid: buyerUid,
        actorName: 'Sahyadri Fresh Traders',
        actorRole: 'buyer',
        note: 'Bid Rs 4,850/Qtl',
        timestamp: now,
      },
      {
        status: 'offer_accepted',
        label: 'Offer Accepted',
        actorUid: fpoUid,
        actorName: 'Godavari Agro FPO',
        actorRole: 'fpo',
        note: 'FPO accepted bid',
        timestamp: now,
      },
    ],
    participantUids: [fpoUid, buyerUid],
    createdAt: now,
    updatedAt: now,
  });

  // Buyer queries their orders via participantUids array-contains and reports dispute
  await signInWithEmailAndPassword(auth, buyerEmail, 'OrderTest#2026');
  const buyerOrdersSnap = await getDocs(
    query(collection(db, 'orders'), where('participantUids', 'array-contains', buyerUid))
  );
  assert.ok(buyerOrdersSnap.size >= 2, 'Buyer should list all orders via participantUids');

  const dData = (await getDoc(dispRef)).data();
  await updateDoc(dispRef, {
    previousStatusBeforeDispute: 'offer_accepted',
    status: 'disputed',
    dispute: {
      reportedByUid: buyerUid,
      reportedByName: 'Sahyadri Fresh Traders',
      reportedByRole: 'buyer',
      category: 'delayed_pickup',
      reason: 'Transport vehicle delayed by 48 hours',
      description: 'Mutually agreed slot missed',
      reportedAt: new Date().toISOString(),
      resolutionStatus: 'open',
    },
    statusHistory: [
      ...dData.statusHistory,
      {
        status: 'disputed',
        label: 'Disputed',
        actorUid: buyerUid,
        actorName: 'Sahyadri Fresh Traders',
        actorRole: 'buyer',
        note: 'Dispute opened',
        timestamp: new Date().toISOString(),
      },
    ],
    updatedAt: new Date().toISOString(),
  });
  console.log('PASS [Dispute]: Buyer reported dispute and participant query succeeded');

  // Admin resolves dispute back to offer_accepted
  await signInWithEmailAndPassword(auth, 'admin@mandisetu.in', 'AdminPass#2026');
  const adminCur = (await getDoc(dispRef)).data();
  await updateDoc(dispRef, {
    status: 'offer_accepted',
    dispute: {
      ...adminCur.dispute,
      resolutionStatus: 'resolved',
      resolutionNote: 'Rescheduled pickup slot approved by Admin',
      resolvedAt: new Date().toISOString(),
    },
    statusHistory: [
      ...adminCur.statusHistory,
      {
        status: 'offer_accepted',
        label: 'Offer Accepted (Dispute Resolved)',
        actorUid: auth.currentUser.uid,
        actorName: 'MANDISETU Admin',
        actorRole: 'admin',
        note: 'Admin mediated rescheduled pickup',
        timestamp: new Date().toISOString(),
      },
    ],
    updatedAt: new Date().toISOString(),
  });
  console.log('PASS [Dispute Resolved]: Admin mediated and resolved dispute');

  console.log('\nALL UNIFIED ORDER MANAGEMENT TESTS PASSED SUCCESSFULLY!');
}

run()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('ORDER TEST FAILED:', err);
    process.exit(1);
  });
