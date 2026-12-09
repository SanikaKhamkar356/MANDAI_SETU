/**
 * MANDISETU Backend Admin Authorization & Governance Service
 * ------------------------------------------------------------------
 * Enforces Firebase ID token verification and Admin role checks strictly
 * on the backend before returning privileged platform data or performing
 * moderation mutations (accounts, KYC, listings, orders, complaints, reports).
 */

import { getApps, initializeApp, applicationDefault, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

export class HttpAuthError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

let cachedAdminServices = null;

function ensureEmulatorEnv() {
  // When running locally with VITE_USE_FIREBASE_EMULATOR=true, point firebase-admin to local emulators
  if (
    process.env.VITE_USE_FIREBASE_EMULATOR === 'true' &&
    !process.env.FIREBASE_AUTH_EMULATOR_HOST
  ) {
    process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
  }
  if (
    process.env.VITE_USE_FIREBASE_EMULATOR === 'true' &&
    !process.env.FIRESTORE_EMULATOR_HOST
  ) {
    process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181';
  }
}

export function getAdminBackendServices() {
  if (cachedAdminServices) return cachedAdminServices;

  ensureEmulatorEnv();

  const isEmulator = Boolean(
    process.env.FIREBASE_AUTH_EMULATOR_HOST || process.env.FIRESTORE_EMULATOR_HOST
  );
  const projectId =
    process.env.GCLOUD_PROJECT ||
    process.env.VITE_FIREBASE_PROJECT_ID ||
    (isEmulator ? 'mandisetu-demo' : '');

  if (!projectId && !isEmulator) {
    throw new HttpAuthError(
      503,
      'Firebase Admin backend credentials are not configured on the server.'
    );
  }

  let app;
  if (getApps().length > 0) {
    app = getApps()[0];
  } else if (isEmulator) {
    app = initializeApp({ projectId: projectId || 'mandisetu-demo' });
  } else if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    const parsedCred = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
    app = initializeApp({
      credential: cert(parsedCred),
      projectId: parsedCred.project_id || projectId,
    });
  } else {
    app = initializeApp({
      credential: applicationDefault(),
      projectId,
    });
  }

  cachedAdminServices = {
    app,
    auth: getAuth(app),
    db: getFirestore(app),
  };
  return cachedAdminServices;
}

/**
 * Verifies the Bearer Firebase ID token AND confirms authoritative Admin role.
 * Never trusts client headers or role flags in request bodies.
 */
export async function requireBackendAdmin(req) {
  const authHeader = String(req.headers.authorization || '');
  if (!authHeader.startsWith('Bearer ')) {
    throw new HttpAuthError(401, 'Missing Authorization Bearer token.');
  }

  const idToken = authHeader.slice(7).trim();
  if (!idToken) {
    throw new HttpAuthError(401, 'Empty Bearer token.');
  }

  const { auth, db } = getAdminBackendServices();

  let decoded;
  try {
    decoded = await auth.verifyIdToken(idToken);
  } catch (err) {
    throw new HttpAuthError(
      401,
      `Invalid or expired Firebase ID token (${err?.message || 'unauthorized'}).`
    );
  }

  const userSnap = await db.collection('users').doc(decoded.uid).get();
  const userData = userSnap.exists ? userSnap.data() : null;

  if (userData?.accountStatus === 'suspended') {
    throw new HttpAuthError(403, 'This administrator account has been suspended.');
  }

  const hasAdminClaim = decoded.role === 'admin';
  const hasAdminDoc = userData?.role === 'admin';

  if (!hasAdminClaim && !hasAdminDoc) {
    throw new HttpAuthError(
      403,
      'Forbidden: Admin authorization is enforced on the backend.'
    );
  }

  return {
    uid: decoded.uid,
    email: decoded.email || userData?.email || '',
    name: userData?.name || decoded.name || 'MANDISETU Admin',
  };
}

function normalizeDoc(docSnap) {
  const data = docSnap.data() || {};
  const convert = (val) => {
    if (val && typeof val === 'object' && typeof val.toDate === 'function') {
      return val.toDate().toISOString();
    }
    return val;
  };

  return {
    ...data,
    id: data.id || docSnap.id,
    createdAt: convert(data.createdAt) || '',
    updatedAt: convert(data.updatedAt) || '',
    reviewedAt: convert(data.reviewedAt),
    submittedAt: convert(data.submittedAt),
    timestamp: convert(data.timestamp),
  };
}

async function writeAdminAuditLog(db, adminActor, entry) {
  const ref = db.collection('adminAuditLogs').doc();
  const ts = new Date().toISOString();
  const payload = {
    id: ref.id,
    actorUid: adminActor.uid,
    actorName: adminActor.name,
    actorEmail: adminActor.email,
    actionType: entry.actionType,
    targetCollection: entry.targetCollection,
    targetId: entry.targetId,
    summary: entry.summary,
    ...(entry.reason ? { reason: entry.reason } : {}),
    ...(entry.metadata ? { metadata: entry.metadata } : {}),
    timestamp: ts,
  };
  await ref.set(payload);
  return payload;
}

async function pushUserNotice(db, { recipientUid, actorUid, title, body, targetScreen }) {
  if (!recipientUid || recipientUid === actorUid) return;
  const ref = db.collection('userNotifications').doc();
  await ref.set({
    id: ref.id,
    recipientUid,
    actorUid,
    category: 'system',
    title,
    body,
    read: false,
    targetScreen: targetScreen || 'notifications',
    createdAt: new Date().toISOString(),
  });
}

export async function getAdminOverviewData() {
  const { db } = getAdminBackendServices();

  const [
    usersSnap,
    kycSnap,
    groupsSnap,
    lotsSnap,
    reqsSnap,
    ordersSnap,
    complaintsSnap,
    auditSnap,
  ] = await Promise.all([
    db.collection('users').get(),
    db.collection('buyerVerificationRequests').get(),
    db.collection('collectiveGroups').get(),
    db.collection('collectiveLots').get(),
    db.collection('purchaseRequirements').get(),
    db.collection('orders').get(),
    db.collection('complaints').get(),
    db.collection('adminAuditLogs').orderBy('timestamp', 'desc').limit(150).get(),
  ]);

  const users = usersSnap.docs.map((d) => {
    const raw = normalizeDoc(d);
    // Strip any unforeseen sensitive keys defensively before sending to console
    const { password, passwordHash, secret, ...safe } = raw;
    return {
      ...safe,
      uid: safe.uid || d.id,
      accountStatus: safe.accountStatus || 'active',
    };
  });

  const buyerVerifications = kycSnap.docs.map((d) => ({
    ...normalizeDoc(d),
    buyerUid: d.data()?.buyerUid || d.id,
  }));

  const groups = groupsSnap.docs.map((d) => normalizeDoc(d));
  const lots = lotsSnap.docs.map((d) => normalizeDoc(d));
  const purchaseRequirements = reqsSnap.docs.map((d) => normalizeDoc(d));
  const orders = ordersSnap.docs
    .map((d) => normalizeDoc(d))
    .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  const complaints = complaintsSnap.docs
    .map((d) => normalizeDoc(d))
    .sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')));
  const auditLogs = auditSnap.docs.map((d) => normalizeDoc(d));

  const stats = {
    totalUsers: users.length,
    farmersCount: users.filter((u) => u.role === 'farmer').length,
    buyersCount: users.filter((u) => u.role === 'buyer').length,
    verifiedBuyersCount: users.filter(
      (u) => u.role === 'buyer' && u.verificationStatus === 'verified'
    ).length,
    fposCount: users.filter((u) => u.role === 'fpo').length,
    suspendedUsersCount: users.filter((u) => u.accountStatus === 'suspended').length,
    pendingKycCount: buyerVerifications.filter((k) => k.status === 'pending').length,
    collectiveGroupsCount: groups.length,
    collectiveLotsCount: lots.length,
    openRequirementsCount: purchaseRequirements.filter(
      (r) => r.status === 'open' || r.status === 'in_negotiation'
    ).length,
    totalOrdersCount: orders.length,
    activeOrdersCount: orders.filter(
      (o) =>
        o.status !== 'transaction_completed' &&
        o.status !== 'cancelled' &&
        o.status !== 'disputed'
    ).length,
    completedOrdersCount: orders.filter((o) => o.status === 'transaction_completed').length,
    disputedOrdersCount: orders.filter((o) => o.status === 'disputed').length,
    openComplaintsCount: complaints.filter(
      (c) => c.status === 'open' || c.status === 'under_review'
    ).length,
    totalCompletedTradeValue: orders
      .filter((o) => o.status === 'transaction_completed')
      .reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0),
  };

  return {
    stats,
    users,
    buyerVerifications,
    groups,
    lots,
    purchaseRequirements,
    orders,
    complaints,
    auditLogs,
  };
}

export async function moderateUserAccountBackend(adminActor, body) {
  const targetUid = String(body?.targetUid || '').trim();
  const accountStatus = String(body?.accountStatus || '').trim();
  const moderationNote = String(body?.moderationNote || '').trim();

  if (!targetUid) throw new HttpAuthError(400, 'targetUid is required.');
  if (!['active', 'suspended', 'flagged'].includes(accountStatus)) {
    throw new HttpAuthError(400, 'accountStatus must be active, suspended, or flagged.');
  }
  if (!moderationNote || moderationNote.length < 3) {
    throw new HttpAuthError(400, 'Provide a moderation note (min 3 characters).');
  }
  if (targetUid === adminActor.uid && accountStatus === 'suspended') {
    throw new HttpAuthError(400, 'You cannot suspend your own Admin account.');
  }

  const { db } = getAdminBackendServices();
  const ref = db.collection('users').doc(targetUid);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpAuthError(404, 'Target user account not found.');

  const existing = snap.data();
  const ts = new Date().toISOString();

  await ref.update({
    accountStatus,
    moderationNote,
    moderatedByUid: adminActor.uid,
    moderatedAt: ts,
    updatedAt: ts,
  });

  if (existing?.role === 'buyer' && accountStatus === 'suspended') {
    await db
      .collection('buyerPublicProfiles')
      .doc(targetUid)
      .update({ verificationStatus: 'rejected', updatedAt: ts })
      .catch(() => undefined);
  }

  const auditEntry = await writeAdminAuditLog(db, adminActor, {
    actionType: 'user_moderation',
    targetCollection: 'users',
    targetId: targetUid,
    summary: `Set ${existing?.role || 'user'} account (${existing?.name || targetUid}) status to ${accountStatus}.`,
    reason: moderationNote,
    metadata: { role: existing?.role || 'unknown', accountStatus },
  });

  await pushUserNotice(db, {
    recipientUid: targetUid,
    actorUid: adminActor.uid,
    title: `Account Status: ${accountStatus.toUpperCase()}`,
    body: `Admin review updated your account status to ${accountStatus}. Note: ${moderationNote}`,
    targetScreen: 'profile',
  });

  return { ok: true, auditEntry };
}

export async function reviewBuyerKycBackend(adminActor, body) {
  const buyerUid = String(body?.buyerUid || '').trim();
  const decision = String(body?.decision || '').trim();
  const adminNote = String(body?.adminNote || '').trim();

  if (!buyerUid) throw new HttpAuthError(400, 'buyerUid is required.');
  if (!['verified', 'rejected'].includes(decision)) {
    throw new HttpAuthError(400, 'decision must be verified or rejected.');
  }

  const { db } = getAdminBackendServices();
  const ts = new Date().toISOString();
  const kycRef = db.collection('buyerVerificationRequests').doc(buyerUid);
  const kycSnap = await kycRef.get();
  if (!kycSnap.exists) throw new HttpAuthError(404, 'Buyer KYC request not found.');
  const kyc = kycSnap.data();

  await kycRef.update({
    status: decision,
    adminNote:
      adminNote ||
      (decision === 'verified'
        ? 'Verified by MANDISETU Admin (GST & APMC validated)'
        : 'Verification declined by Admin'),
    reviewedBy: adminActor.name,
    reviewedByUid: adminActor.uid,
    reviewedAt: ts,
    updatedAt: ts,
  });

  await db
    .collection('buyerPublicProfiles')
    .doc(buyerUid)
    .update({
      verificationStatus: decision,
      ...(decision === 'verified' ? { verifiedAt: ts } : {}),
      updatedAt: ts,
    })
    .catch(() => undefined);

  await db
    .collection('users')
    .doc(buyerUid)
    .update({
      verificationStatus: decision,
      kycVerified: decision === 'verified',
      updatedAt: ts,
    })
    .catch(() => undefined);

  const auditEntry = await writeAdminAuditLog(db, adminActor, {
    actionType: 'buyer_kyc_review',
    targetCollection: 'buyerVerificationRequests',
    targetId: buyerUid,
    summary: `Buyer KYC (${kyc?.businessName || buyerUid}) marked ${decision}.`,
    reason: adminNote || decision,
    metadata: { decision },
  });

  await pushUserNotice(db, {
    recipientUid: buyerUid,
    actorUid: adminActor.uid,
    title:
      decision === 'verified'
        ? 'Buyer Verification Approved'
        : 'Buyer Verification Needs Attention',
    body:
      decision === 'verified'
        ? 'Your buyer business badge is active. You may now publish crop purchase requirements.'
        : `Verification declined: ${adminNote || 'Check GSTIN & APMC documents.'}`,
    targetScreen: 'buyer',
  });

  return { ok: true, auditEntry };
}

export async function moderateListingBackend(adminActor, body) {
  const targetType = String(body?.targetType || '').trim();
  const targetId = String(body?.targetId || '').trim();
  const action = String(body?.action || '').trim();
  const reason = String(body?.reason || '').trim();

  if (!['purchaseRequirement', 'collectiveLot', 'collectiveGroup'].includes(targetType)) {
    throw new HttpAuthError(400, 'Invalid listing targetType.');
  }
  if (!targetId || !action) {
    throw new HttpAuthError(400, 'targetId and action are required.');
  }

  const { db } = getAdminBackendServices();
  const collectionMap = {
    purchaseRequirement: 'purchaseRequirements',
    collectiveLot: 'collectiveLots',
    collectiveGroup: 'collectiveGroups',
  };
  const col = collectionMap[targetType];
  const ref = db.collection(col).doc(targetId);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpAuthError(404, 'Target listing not found.');

  const existing = snap.data();
  const ts = new Date().toISOString();

  if (targetType === 'purchaseRequirement') {
    const nextStatus = action === 'close' ? 'closed' : 'open';
    await ref.update({
      status: nextStatus,
      moderationFlagReason: action === 'flag' || action === 'close' ? reason : '',
      updatedAt: ts,
    });
  } else if (targetType === 'collectiveLot') {
    const nextStatus = action === 'close' ? 'locked' : action === 'reopen' ? 'published' : existing.status;
    await ref.update({
      status: nextStatus,
      moderationFlagReason: reason || '',
      updatedAt: ts,
    });
  } else if (targetType === 'collectiveGroup') {
    const verified = action === 'verify' ? true : action === 'flag' ? false : existing.isVerified;
    await ref.update({
      isVerified: Boolean(verified),
      moderationNote: reason || '',
      updatedAt: ts,
    });
  }

  const auditEntry = await writeAdminAuditLog(db, adminActor, {
    actionType: 'listing_moderation',
    targetCollection: col,
    targetId,
    summary: `Moderated ${targetType} (${existing?.reqCode || existing?.lotCode || existing?.name || targetId}): ${action}.`,
    reason: reason || action,
    metadata: { targetType, action },
  });

  const ownerUid = existing?.buyerUid || existing?.managerUid;
  await pushUserNotice(db, {
    recipientUid: ownerUid,
    actorUid: adminActor.uid,
    title: `Listing Moderation: ${action.toUpperCase()}`,
    body: `Admin applied "${action}" on ${existing?.reqCode || existing?.lotCode || existing?.name || targetId}. ${reason}`,
    targetScreen: targetType === 'purchaseRequirement' ? 'marketplace' : 'collective',
  });

  return { ok: true, auditEntry };
}

export async function resolveComplaintBackend(adminActor, body) {
  const complaintId = String(body?.complaintId || '').trim();
  const status = String(body?.status || '').trim();
  const resolutionNote = String(body?.resolutionNote || '').trim();

  if (!complaintId) throw new HttpAuthError(400, 'complaintId is required.');
  if (!['under_review', 'resolved', 'dismissed'].includes(status)) {
    throw new HttpAuthError(400, 'status must be under_review, resolved, or dismissed.');
  }
  if (!resolutionNote || resolutionNote.length < 4) {
    throw new HttpAuthError(400, 'resolutionNote is required (min 4 characters).');
  }

  const { db } = getAdminBackendServices();
  const ref = db.collection('complaints').doc(complaintId);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpAuthError(404, 'Complaint ticket not found.');

  const existing = snap.data();
  const ts = new Date().toISOString();

  await ref.update({
    status,
    resolutionNote,
    reviewedByUid: adminActor.uid,
    reviewedByName: adminActor.name,
    updatedAt: ts,
  });

  const auditEntry = await writeAdminAuditLog(db, adminActor, {
    actionType: 'complaint_resolution',
    targetCollection: 'complaints',
    targetId: complaintId,
    summary: `Updated complaint ${existing?.ticketCode || complaintId} to ${status}.`,
    reason: resolutionNote,
    metadata: { category: existing?.category || 'other', status },
  });

  await pushUserNotice(db, {
    recipientUid: existing?.reporterUid,
    actorUid: adminActor.uid,
    title: `Complaint ${existing?.ticketCode || ''}: ${status.replace('_', ' ').toUpperCase()}`,
    body: `Admin update: ${resolutionNote}`,
    targetScreen: 'notifications',
  });

  return { ok: true, auditEntry };
}

export async function moderateOrderDisputeBackend(adminActor, body) {
  const orderId = String(body?.orderId || '').trim();
  const nextStatus = String(body?.nextStatus || '').trim();
  const resolutionNote = String(body?.resolutionNote || '').trim();

  if (!orderId || !nextStatus || !resolutionNote) {
    throw new HttpAuthError(400, 'orderId, nextStatus, and resolutionNote are required.');
  }

  const { db } = getAdminBackendServices();
  const ref = db.collection('orders').doc(orderId);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpAuthError(404, 'Order not found.');

  const existing = snap.data();
  const ts = new Date().toISOString();
  const history = Array.isArray(existing.statusHistory) ? existing.statusHistory : [];

  const updatePayload = {
    status: nextStatus,
    statusHistory: [
      ...history,
      {
        status: nextStatus,
        label: `${nextStatus.replace(/_/g, ' ')} (Admin Review)`,
        actorUid: adminActor.uid,
        actorName: adminActor.name,
        actorRole: 'admin',
        note: `Admin resolution: ${resolutionNote}`,
        timestamp: ts,
      },
    ],
    updatedAt: ts,
  };

  if (existing.dispute) {
    updatePayload.dispute = {
      ...existing.dispute,
      resolutionStatus: 'resolved',
      resolutionNote,
      resolvedByUid: adminActor.uid,
      resolvedAt: ts,
    };
  }

  await ref.update(updatePayload);

  const auditEntry = await writeAdminAuditLog(db, adminActor, {
    actionType: 'order_dispute_moderation',
    targetCollection: 'orders',
    targetId: orderId,
    summary: `Order ${existing.orderCode || orderId} moved to ${nextStatus} via Admin moderation.`,
    reason: resolutionNote,
    metadata: { nextStatus },
  });

  for (const uid of [existing.sellerUid, existing.buyerUid, existing.fpoManagerUid]) {
    await pushUserNotice(db, {
      recipientUid: uid,
      actorUid: adminActor.uid,
      title: `Order ${existing.orderCode} Admin Update`,
      body: `Status set to ${nextStatus.replace(/_/g, ' ')}. Note: ${resolutionNote}`,
      targetScreen: 'orders',
    });
  }

  return { ok: true, auditEntry };
}
