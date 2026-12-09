/**
 * End-to-End Verification for Collective Selling, FPO Management,
 * Buyer Marketplace Orders, Duplicate Prevention, and Firestore Security Rules.
 */

import assert from 'node:assert/strict';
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

async function expectDenied(promise, label) {
  let denied = false;
  try {
    await promise;
  } catch (err) {
    const msg = String(err?.code || err?.message || '');
    if (msg.includes('permission-denied') || msg.includes('PERMISSION_DENIED') || msg.includes('already-exists')) {
      denied = true;
    } else {
      throw err;
    }
  }
  assert.equal(denied, true, `Expected Firestore denial for: ${label}`);
  console.log(`PASS [Rule Enforced]: ${label}`);
}

async function run() {
  const ts = Date.now();
  const fpoEmail = `fpo.coll.${ts}@sahyadri.org`;
  const farmerEmail = `farmer.991122${String(ts).slice(-4)}@mandisetu.auth`;
  const buyerEmail = `buyer.coll.${ts}@deccan.in`;

  // Register FPO, Farmer, Buyer users
  const fpoCred = await createUserWithEmailAndPassword(auth, fpoEmail, 'FpoPass123');
  const fpoUid = fpoCred.user.uid;
  await setDoc(doc(db, 'users', fpoUid), {
    uid: fpoUid,
    role: 'fpo',
    name: 'Vikram Patil',
    preferredLanguage: 'en',
    verificationStatus: 'pending',
    createdAt: serverTimestamp(),
  });
  await signOut(auth);

  const farmerCred = await createUserWithEmailAndPassword(auth, farmerEmail, 'FarmPass123');
  const farmerUid = farmerCred.user.uid;
  await setDoc(doc(db, 'users', farmerUid), {
    uid: farmerUid,
    role: 'farmer',
    name: 'Ramesh Deshmukh',
    preferredLanguage: 'mr',
    verificationStatus: 'active',
    createdAt: serverTimestamp(),
  });

  // 1. Farmer cannot create a 'registered_fpo' group
  await expectDenied(
    setDoc(doc(db, 'collectiveGroups', `grp-forged-${ts}`), {
      id: `grp-forged-${ts}`,
      name: 'Fake FPO',
      kind: 'registered_fpo',
      isSample: false,
      managerUid: farmerUid,
    }),
    'Farmer attempting to create a registered_fpo group'
  );
  await signOut(auth);

  // 2. FPO creates real registered FPO group & selling lot
  await signInWithEmailAndPassword(auth, fpoEmail, 'FpoPass123');
  const groupId = `grp-fpo-${ts}`;
  await setDoc(doc(db, 'collectiveGroups', groupId), {
    id: groupId,
    name: 'Sahyadri Registered FPO',
    kind: 'registered_fpo',
    isSample: false,
    registrationNumber: 'FPO-MH-2026-418',
    managerUid: fpoUid,
    managerName: 'Vikram Patil',
    village: 'Lasalgaon',
    district: 'Nashik',
    state: 'Maharashtra',
    primaryCrops: ['Onion'],
    memberCount: 1,
    combinedAvailableQtl: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
  await setDoc(doc(db, 'collectiveGroups', groupId, 'members', fpoUid), {
    uid: fpoUid,
    groupId,
    name: 'Vikram Patil',
    roleInGroup: 'manager',
    status: 'approved',
    availableQtl: 0,
  });

  const lotId = `lot-${ts}`;
  await setDoc(doc(db, 'collectiveLots', lotId), {
    id: lotId,
    lotCode: 'LOT-8801',
    groupId,
    groupName: 'Sahyadri Registered FPO',
    groupKind: 'registered_fpo',
    isSample: false,
    managerUid: fpoUid,
    crop: 'Onion',
    variety: 'Red',
    grade: 'A',
    targetQtl: 200,
    collectedQtl: 0,
    participatingFarmersCount: 0,
    targetPricePerQtl: 2890,
    publishedToBuyers: true,
    status: 'published',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
  console.log('PASS [FPO]: Created Registered FPO group & published collective lot');
  await signOut(auth);

  // 3. Farmer cannot self-approve membership or contribute before approval
  await signInWithEmailAndPassword(auth, farmerEmail, 'FarmPass123');
  await expectDenied(
    setDoc(doc(db, 'collectiveGroups', groupId, 'members', farmerUid), {
      uid: farmerUid,
      groupId,
      roleInGroup: 'member',
      status: 'approved',
    }),
    'Farmer self-approving membership'
  );

  // Request membership cleanly
  await setDoc(doc(db, 'collectiveGroups', groupId, 'members', farmerUid), {
    uid: farmerUid,
    groupId,
    name: 'Ramesh Deshmukh',
    roleInGroup: 'member',
    status: 'pending',
    availableQtl: 40,
  });

  // Contribution blocked while membership is still pending
  const contribId = `${lotId}__${farmerUid}`;
  await expectDenied(
    setDoc(doc(db, 'lotContributions', contribId), {
      id: contribId,
      lotId,
      groupId,
      farmerUid,
      quantityQtl: 40,
      status: 'pending_approval',
    }),
    'Unapproved farmer submitting contribution'
  );
  await signOut(auth);

  // 4. FPO Manager approves Farmer membership
  await signInWithEmailAndPassword(auth, fpoEmail, 'FpoPass123');
  await updateDoc(doc(db, 'collectiveGroups', groupId, 'members', farmerUid), {
    status: 'approved',
  });
  console.log('PASS [Approval Workflow]: FPO Manager approved farmer membership');
  await signOut(auth);

  // 5. Approved Farmer submits contribution -> cannot self-approve -> cannot submit duplicate non-deterministic ID
  await signInWithEmailAndPassword(auth, farmerEmail, 'FarmPass123');
  await expectDenied(
    setDoc(doc(db, 'lotContributions', `dup-fake-${ts}`), {
      id: `dup-fake-${ts}`,
      lotId,
      groupId,
      farmerUid,
      quantityQtl: 40,
      status: 'pending_approval',
    }),
    'Non-deterministic duplicate contribution ID blocked'
  );

  await setDoc(doc(db, 'lotContributions', contribId), {
    id: contribId,
    lotId,
    lotCode: 'LOT-8801',
    groupId,
    groupName: 'Sahyadri Registered FPO',
    farmerUid,
    farmerName: 'Ramesh Deshmukh',
    farmerVillage: 'Niphad',
    crop: 'Onion',
    variety: 'Red',
    grade: 'A',
    quantityQtl: 40,
    expectedPricePerQtl: 2850,
    harvestDate: '2026-12-10',
    status: 'pending_approval',
    submittedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });

  await expectDenied(
    updateDoc(doc(db, 'lotContributions', contribId), { status: 'approved' }),
    'Farmer self-approving contribution'
  );
  console.log('PASS [Farmer]: Contribution submitted & duplicate/self-approval blocked');
  await signOut(auth);

  // 6. FPO Manager approves contribution and updates lot total
  await signInWithEmailAndPassword(auth, fpoEmail, 'FpoPass123');
  await updateDoc(doc(db, 'lotContributions', contribId), { status: 'approved' });
  await updateDoc(doc(db, 'collectiveLots', lotId), {
    collectedQtl: 40,
    participatingFarmersCount: 1,
  });
  await signOut(auth);

  // 7. Buyer places bid -> FPO accepts & dispatches -> Buyer confirms delivery
  const buyerCred = await createUserWithEmailAndPassword(auth, buyerEmail, 'BuyerPass123');
  const buyerUid = buyerCred.user.uid;
  await setDoc(doc(db, 'users', buyerUid), {
    uid: buyerUid,
    role: 'buyer',
    name: 'Ananya Kulkarni',
    preferredLanguage: 'en',
    verificationStatus: 'pending',
    createdAt: serverTimestamp(),
  });

  const orderId = `ord-${ts}`;
  await setDoc(doc(db, 'marketplaceOrders', orderId), {
    id: orderId,
    orderCode: 'ORD-99101',
    lotId,
    lotCode: 'LOT-8801',
    groupId,
    groupName: 'Sahyadri Registered FPO',
    groupKind: 'registered_fpo',
    isSample: false,
    managerUid: fpoUid,
    buyerUid,
    buyerName: 'Ananya Kulkarni',
    buyerBusinessName: 'Deccan Agro',
    crop: 'Onion',
    variety: 'Red',
    grade: 'A',
    quantityQtl: 40,
    bidPricePerQtl: 2910,
    totalAmount: 40 * 2910,
    status: 'bid_placed',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
  await signOut(auth);

  await signInWithEmailAndPassword(auth, fpoEmail, 'FpoPass123');
  await updateDoc(doc(db, 'marketplaceOrders', orderId), { status: 'accepted_escrow' });
  await updateDoc(doc(db, 'marketplaceOrders', orderId), { status: 'in_transit' });
  await signOut(auth);

  await signInWithEmailAndPassword(auth, buyerEmail, 'BuyerPass123');
  await updateDoc(doc(db, 'marketplaceOrders', orderId), { status: 'delivered' });
  const finalOrd = await getDoc(doc(db, 'marketplaceOrders', orderId));
  assert.equal(finalOrd.data().status, 'delivered');
  console.log('PASS [Marketplace & Order Tracking]: Bid -> Accepted -> Dispatched -> Delivered');

  await signOut(auth);
  console.log('\nALL COLLECTIVE SELLING & FIRESTORE SECURITY RULE TESTS PASSED.');
}

run().catch((err) => {
  console.error('Collective rules test failed:', err);
  process.exit(1);
});
