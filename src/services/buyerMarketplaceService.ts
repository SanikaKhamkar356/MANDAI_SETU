import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { getFirebaseServices } from '../lib/firebase';
import { syncOrderFromSellingOffer } from './orderManagementService';
import type {
  BuyerPublicProfile,
  BuyerVerificationRequest,
  InquiryMessage,
  MarketplaceInquiry,
  PurchaseRequirement,
  PurchaseRequirementStatus,
  SellingOffer,
  UserProfile,
} from '../types/mandisetu';

const API_BASE = (import.meta.env.VITE_MARKET_API_BASE_URL || '').replace(/\/$/, '');

function requireDb() {
  const services = getFirebaseServices();
  if (!services) throw new Error('Firebase Firestore is not configured.');
  return services.db;
}

function nowIso(): string {
  return new Date().toISOString();
}

async function sendMarketplaceNotification(params: {
  recipientUid: string;
  actorUid: string;
  category: 'buyer' | 'pool' | 'system';
  title: string;
  body: string;
  targetScreen: 'buyer' | 'marketplace' | 'admin';
}) {
  if (!params.recipientUid || params.recipientUid === params.actorUid) return;
  const db = requireDb();
  const id = `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  await setDoc(doc(db, 'userNotifications', id), {
    ...params,
    id,
    read: false,
    createdAt: nowIso(),
  });
}

async function callBackendValidator(path: string, payload: Record<string, unknown>) {
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(body?.error || body?.message || 'Validation failed.');
    }
    return body;
  } catch (err) {
    // Re-throw real validation 400 errors; only allow fallback if network itself is offline
    if (err instanceof TypeError) {
      return null;
    }
    throw err;
  }
}

export async function submitBuyerVerificationDetails(
  payload: {
    businessName: string;
    contactName: string;
    gstNumber: string;
    apmcLicenseNumber: string;
    verificationDocName: string;
    registeredAddress: string;
    district: string;
    state: string;
    preferredCommodities: string[];
  },
  buyer: UserProfile
): Promise<BuyerVerificationRequest> {
  if (!buyer.uid || buyer.role !== 'buyer') {
    throw new Error('Only signed-in Buyer accounts can submit verification details.');
  }
  const db = requireDb();
  const ts = nowIso();

  const existingSnap = await getDoc(doc(db, 'buyerVerificationRequests', buyer.uid));
  const submittedAt = existingSnap.exists()
    ? (existingSnap.data() as BuyerVerificationRequest).submittedAt
    : ts;

  const reqDoc: BuyerVerificationRequest = {
    buyerUid: buyer.uid,
    businessName: payload.businessName.trim(),
    contactName: payload.contactName.trim(),
    gstNumber: payload.gstNumber.trim().toUpperCase(),
    apmcLicenseNumber: payload.apmcLicenseNumber.trim().toUpperCase(),
    verificationDocName: payload.verificationDocName.trim() || 'Business_KYC.pdf',
    registeredAddress: payload.registeredAddress.trim(),
    district: payload.district.trim(),
    state: payload.state.trim(),
    preferredCommodities:
      payload.preferredCommodities.length > 0 ? payload.preferredCommodities : ['Onion', 'Soybean'],
    status: 'pending',
    submittedAt,
    updatedAt: ts,
  };

  await setDoc(doc(db, 'buyerVerificationRequests', buyer.uid), reqDoc);

  // Maintain public-safe directory entry without exposing private email/phone
  const publicDoc: BuyerPublicProfile = {
    buyerUid: buyer.uid,
    businessName: reqDoc.businessName,
    district: reqDoc.district,
    state: reqDoc.state,
    verificationStatus: 'pending',
    preferredCommodities: reqDoc.preferredCommodities,
    updatedAt: ts,
  };
  await setDoc(doc(db, 'buyerPublicProfiles', buyer.uid), publicDoc);

  return reqDoc;
}

export async function getMyBuyerVerification(
  buyerUid: string
): Promise<BuyerVerificationRequest | null> {
  const db = requireDb();
  const snap = await getDoc(doc(db, 'buyerVerificationRequests', buyerUid));
  return snap.exists() ? (snap.data() as BuyerVerificationRequest) : null;
}

export async function listAllBuyerVerifications(): Promise<BuyerVerificationRequest[]> {
  const db = requireDb();
  const snap = await getDocs(collection(db, 'buyerVerificationRequests'));
  return snap.docs
    .map((d) => d.data() as BuyerVerificationRequest)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function adminReviewBuyerVerification(
  buyerUid: string,
  decision: 'verified' | 'rejected',
  admin: UserProfile,
  adminNote = ''
): Promise<void> {
  if (!admin.uid || admin.role !== 'admin') {
    throw new Error('Unauthorized: only Administrators can verify Buyer accounts.');
  }
  const db = requireDb();
  const ts = nowIso();

  await updateDoc(doc(db, 'buyerVerificationRequests', buyerUid), {
    status: decision,
    adminNote:
      adminNote.trim() ||
      (decision === 'verified' ? 'GST & APMC credentials verified' : 'Additional documents required'),
    reviewedBy: admin.name,
    reviewedAt: ts,
    updatedAt: ts,
  });

  await updateDoc(doc(db, 'users', buyerUid), {
    verificationStatus: decision,
    kycVerified: decision === 'verified',
    updatedAt: ts,
  });

  const pubRef = doc(db, 'buyerPublicProfiles', buyerUid);
  const pubSnap = await getDoc(pubRef);
  if (pubSnap.exists()) {
    await updateDoc(pubRef, {
      verificationStatus: decision,
      ...(decision === 'verified' ? { verifiedAt: ts } : {}),
      updatedAt: ts,
    });
  }

  await sendMarketplaceNotification({
    recipientUid: buyerUid,
    actorUid: admin.uid,
    category: 'system',
    title:
      decision === 'verified'
        ? 'Buyer Verification Approved'
        : 'Buyer Verification Requires Attention',
    body:
      decision === 'verified'
        ? 'Your Buyer account is now verified. You can publish crop purchase requirements.'
        : `Admin note: ${adminNote || 'Please update your GST/APMC documents and resubmit.'}`,
    targetScreen: 'buyer',
  });
}

export async function listBuyerPublicDirectory(): Promise<BuyerPublicProfile[]> {
  const db = requireDb();
  const snap = await getDocs(collection(db, 'buyerPublicProfiles'));
  return snap.docs
    .map((d) => d.data() as BuyerPublicProfile)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function publishPurchaseRequirement(
  payload: {
    commodity: string;
    variety: string;
    grade: 'A' | 'B' | 'C';
    requiredQuantityQtl: number;
    targetPricePerQtl: number;
    deliveryLocation: string;
    deadline: string;
    notes?: string;
  },
  buyer: UserProfile
): Promise<PurchaseRequirement> {
  if (!buyer.uid || buyer.role !== 'buyer') {
    throw new Error('Only Buyer accounts can publish purchase requirements.');
  }
  const isVerified = buyer.verificationStatus === 'verified';
  if (!isVerified) {
    throw new Error(
      'Only Admin-verified Buyers can publish purchase requirements. Please submit your business details and await Admin approval.'
    );
  }

  await callBackendValidator('/api/marketplace/validate-requirement', {
    ...payload,
    buyerVerified: isVerified,
  });

  const db = requireDb();
  const id = `req-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const reqCode = `REQ-${Math.floor(1000 + Math.random() * 8999)}`;
  const ts = nowIso();

  const reqDoc: PurchaseRequirement = {
    id,
    reqCode,
    buyerUid: buyer.uid,
    buyerBusinessName: buyer.businessName || buyer.fpoName || buyer.name,
    buyerDistrict: buyer.district,
    buyerState: buyer.state,
    buyerVerified: true,
    commodity: payload.commodity.trim(),
    variety: payload.variety.trim(),
    grade: payload.grade,
    requiredQuantityQtl: Math.round(Number(payload.requiredQuantityQtl)),
    agreedQuantityQtl: 0,
    targetPricePerQtl: Math.round(Number(payload.targetPricePerQtl)),
    deliveryLocation: payload.deliveryLocation.trim(),
    deadline: payload.deadline,
    notes: (payload.notes || '').trim(),
    status: 'open',
    createdAt: ts,
    updatedAt: ts,
  };

  await setDoc(doc(db, 'purchaseRequirements', id), reqDoc);
  return reqDoc;
}

export async function listPurchaseRequirements(): Promise<PurchaseRequirement[]> {
  const db = requireDb();
  const snap = await getDocs(collection(db, 'purchaseRequirements'));
  return snap.docs
    .map((d) => d.data() as PurchaseRequirement)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function listBuyerRequirements(buyerUid: string): Promise<PurchaseRequirement[]> {
  const db = requireDb();
  const q = query(collection(db, 'purchaseRequirements'), where('buyerUid', '==', buyerUid));
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => d.data() as PurchaseRequirement)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function updateRequirementStatus(
  reqId: string,
  status: PurchaseRequirementStatus
): Promise<void> {
  const db = requireDb();
  await updateDoc(doc(db, 'purchaseRequirements', reqId), {
    status,
    updatedAt: nowIso(),
  });
}

export async function submitSellingOffer(
  payload: {
    variety: string;
    grade: 'A' | 'B' | 'C';
    offeredQuantityQtl: number;
    offeredPricePerQtl: number;
    groupId?: string;
    groupName?: string;
    lotId?: string;
    lotCode?: string;
    notes?: string;
  },
  requirement: PurchaseRequirement,
  seller: UserProfile
): Promise<SellingOffer> {
  if (!seller.uid || (seller.role !== 'farmer' && seller.role !== 'fpo')) {
    throw new Error('Only signed-in Farmers or FPO Managers can submit selling offers.');
  }

  await callBackendValidator('/api/marketplace/validate-offer', {
    commodity: requirement.commodity,
    variety: payload.variety,
    grade: payload.grade,
    offeredQuantityQtl: payload.offeredQuantityQtl,
    offeredPricePerQtl: payload.offeredPricePerQtl,
    notes: payload.notes || '',
  });

  const db = requireDb();
  const id = `off-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const offerCode = `OFF-${Math.floor(1000 + Math.random() * 8999)}`;
  const ts = nowIso();

  const offer: SellingOffer = {
    id,
    offerCode,
    requirementId: requirement.id,
    reqCode: requirement.reqCode,
    buyerUid: requirement.buyerUid,
    buyerBusinessName: requirement.buyerBusinessName,
    sellerUid: seller.uid,
    sellerName:
      seller.role === 'fpo'
        ? seller.organizationName || seller.fpoName || seller.name
        : seller.name,
    sellerRole: seller.role,
    sellerLocation: `${seller.district}, ${seller.state}`,
    ...(payload.groupId ? { groupId: payload.groupId, groupName: payload.groupName } : {}),
    ...(payload.lotId ? { lotId: payload.lotId, lotCode: payload.lotCode } : {}),
    commodity: requirement.commodity,
    variety: payload.variety.trim(),
    grade: payload.grade,
    offeredQuantityQtl: Math.round(Number(payload.offeredQuantityQtl)),
    offeredPricePerQtl: Math.round(Number(payload.offeredPricePerQtl)),
    lastUpdatedByRole: seller.role,
    status: 'submitted',
    notes: (payload.notes || '').trim(),
    createdAt: ts,
    updatedAt: ts,
  };

  await setDoc(doc(db, 'sellingOffers', id), offer);

  await syncOrderFromSellingOffer({
    offer,
    requirementTitleLocation: requirement.deliveryLocation,
    actor: seller,
    action: 'submitted',
  }).catch((err) => console.warn('Unified order sync skipped:', err));

  await sendMarketplaceNotification({
    recipientUid: requirement.buyerUid,
    actorUid: seller.uid,
    category: 'buyer',
    title: `New Selling Offer · ${requirement.reqCode}`,
    body: `${offer.sellerName} offered ${offer.offeredQuantityQtl} Qtl ${offer.commodity} @ ₹${offer.offeredPricePerQtl.toLocaleString('en-IN')}/Qtl${offer.groupName ? ` (via ${offer.groupName})` : ''}.`,
    targetScreen: 'buyer',
  });

  return offer;
}

export async function listSellerOffers(sellerUid: string): Promise<SellingOffer[]> {
  const db = requireDb();
  const q = query(collection(db, 'sellingOffers'), where('sellerUid', '==', sellerUid));
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => d.data() as SellingOffer)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function listBuyerIncomingOffers(buyerUid: string): Promise<SellingOffer[]> {
  const db = requireDb();
  const q = query(collection(db, 'sellingOffers'), where('buyerUid', '==', buyerUid));
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => d.data() as SellingOffer)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function respondToSellingOffer(
  offer: SellingOffer,
  action: 'accept' | 'counter' | 'reject' | 'withdraw',
  actor: UserProfile,
  counter?: { pricePerQtl: number; quantityQtl: number; note?: string }
): Promise<void> {
  if (!actor.uid) throw new Error('Sign in required.');
  const db = requireDb();
  const ts = nowIso();
  const actorRole: 'farmer' | 'fpo' | 'buyer' =
    actor.role === 'buyer' ? 'buyer' : actor.role === 'fpo' ? 'fpo' : 'farmer';

  if (action === 'counter') {
    if (!counter || counter.pricePerQtl < 100 || counter.quantityQtl < 1) {
      throw new Error('Provide valid counter price and quantity.');
    }
    await updateDoc(doc(db, 'sellingOffers', offer.id), {
      status: 'negotiating',
      counterPricePerQtl: Math.round(counter.pricePerQtl),
      counterQuantityQtl: Math.round(counter.quantityQtl),
      lastUpdatedByRole: actorRole,
      ...(counter.note ? { notes: counter.note.trim() } : {}),
      updatedAt: ts,
    });
    await updateDoc(doc(db, 'purchaseRequirements', offer.requirementId), {
      status: 'in_negotiation',
      updatedAt: ts,
    }).catch(() => undefined);
  } else if (action === 'accept') {
    const agreedQty = offer.counterQuantityQtl || offer.offeredQuantityQtl;
    const agreedPrice = offer.counterPricePerQtl || offer.offeredPricePerQtl;
    await updateDoc(doc(db, 'sellingOffers', offer.id), {
      status: 'accepted_pending_settlement',
      offeredQuantityQtl: agreedQty,
      offeredPricePerQtl: agreedPrice,
      lastUpdatedByRole: actorRole,
      updatedAt: ts,
    });

    const reqRef = doc(db, 'purchaseRequirements', offer.requirementId);
    const reqSnap = await getDoc(reqRef);
    if (reqSnap.exists()) {
      const reqData = reqSnap.data() as PurchaseRequirement;
      const nextAgreed = (reqData.agreedQuantityQtl || 0) + agreedQty;
      await updateDoc(reqRef, {
        agreedQuantityQtl: nextAgreed,
        status: nextAgreed >= reqData.requiredQuantityQtl ? 'fulfilled' : 'open',
        updatedAt: ts,
      });
    }
  } else if (action === 'reject') {
    await updateDoc(doc(db, 'sellingOffers', offer.id), {
      status: 'rejected',
      lastUpdatedByRole: actorRole,
      ...(counter?.note ? { notes: counter.note.trim() } : {}),
      updatedAt: ts,
    });
  } else if (action === 'withdraw') {
    await updateDoc(doc(db, 'sellingOffers', offer.id), {
      status: 'withdrawn',
      lastUpdatedByRole: actorRole,
      updatedAt: ts,
    });
  }

  const recipientUid = actor.uid === offer.buyerUid ? offer.sellerUid : offer.buyerUid;
  const targetScreen = actor.uid === offer.buyerUid ? 'marketplace' : 'buyer';

  await sendMarketplaceNotification({
    recipientUid,
    actorUid: actor.uid,
    category: 'buyer',
    title: `Offer ${offer.offerCode} · ${
      action === 'accept'
        ? 'Agreed (Settlement External)'
        : action === 'counter'
          ? 'Counter-Offer Sent'
          : action === 'reject'
            ? 'Declined'
            : 'Withdrawn'
    }`,
    body:
      action === 'counter' && counter
        ? `Counter terms: ${counter.quantityQtl} Qtl @ ₹${counter.pricePerQtl.toLocaleString('en-IN')}/Qtl.`
        : action === 'accept'
          ? `Terms agreed for ${offer.commodity}. External settlement/pickup coordination required (no online payment processed).`
          : `Offer ${offer.offerCode} updated to ${action}.`,
    targetScreen,
  });

  const reqLocSnap = await getDoc(doc(db, 'purchaseRequirements', offer.requirementId)).catch(() => null);
  const deliveryLoc =
    reqLocSnap && reqLocSnap.exists()
      ? (reqLocSnap.data() as PurchaseRequirement).deliveryLocation
      : offer.sellerLocation;

  await syncOrderFromSellingOffer({
    offer,
    requirementTitleLocation: deliveryLoc,
    actor,
    action,
    agreedPricePerQtl:
      action === 'counter'
        ? counter?.pricePerQtl
        : action === 'accept'
          ? offer.counterPricePerQtl || offer.offeredPricePerQtl
          : undefined,
    agreedQuantityQtl:
      action === 'counter'
        ? counter?.quantityQtl
        : action === 'accept'
          ? offer.counterQuantityQtl || offer.offeredQuantityQtl
          : undefined,
    note: counter?.note,
  }).catch((err) => console.warn('Unified order sync skipped:', err));
}

export async function openOrGetInquiryThread(
  requirement: PurchaseRequirement,
  seller: UserProfile,
  offerId?: string
): Promise<MarketplaceInquiry> {
  if (!seller.uid) throw new Error('Sign in required.');
  const db = requireDb();
  const id = `inq__${requirement.id}__${seller.uid}`;
  const ref = doc(db, 'marketplaceInquiries', id);
  const existing = await getDoc(ref);
  if (existing.exists()) return existing.data() as MarketplaceInquiry;

  const ts = nowIso();
  const thread: MarketplaceInquiry = {
    id,
    requirementId: requirement.id,
    reqCode: requirement.reqCode,
    ...(offerId ? { offerId } : {}),
    buyerUid: requirement.buyerUid,
    buyerBusinessName: requirement.buyerBusinessName,
    sellerUid: seller.uid,
    sellerName:
      seller.role === 'fpo'
        ? seller.organizationName || seller.fpoName || seller.name
        : seller.name,
    sellerLocation: `${seller.district}, ${seller.state}`,
    commodity: requirement.commodity,
    lastMessagePreview: 'Inquiry thread opened',
    createdAt: ts,
    updatedAt: ts,
  };
  await setDoc(ref, thread);
  return thread;
}

export async function openInquiryForOffer(offer: SellingOffer): Promise<MarketplaceInquiry> {
  const db = requireDb();
  const id = `inq__${offer.requirementId}__${offer.sellerUid}`;
  const ref = doc(db, 'marketplaceInquiries', id);
  const existing = await getDoc(ref);
  if (existing.exists()) return existing.data() as MarketplaceInquiry;

  const ts = nowIso();
  const thread: MarketplaceInquiry = {
    id,
    requirementId: offer.requirementId,
    reqCode: offer.reqCode,
    offerId: offer.id,
    buyerUid: offer.buyerUid,
    buyerBusinessName: offer.buyerBusinessName,
    sellerUid: offer.sellerUid,
    sellerName: offer.sellerName,
    sellerLocation: offer.sellerLocation,
    commodity: offer.commodity,
    lastMessagePreview: `Inquiry on ${offer.offerCode}`,
    createdAt: ts,
    updatedAt: ts,
  };
  await setDoc(ref, thread);
  return thread;
}

export async function listMyInquiries(
  uid: string,
  role: 'buyer' | 'farmer' | 'fpo'
): Promise<MarketplaceInquiry[]> {
  const db = requireDb();
  const field = role === 'buyer' ? 'buyerUid' : 'sellerUid';
  const q = query(collection(db, 'marketplaceInquiries'), where(field, '==', uid));
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => d.data() as MarketplaceInquiry)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function listInquiryMessages(inquiryId: string): Promise<InquiryMessage[]> {
  const db = requireDb();
  const q = query(
    collection(db, 'marketplaceInquiries', inquiryId, 'messages'),
    orderBy('createdAt', 'asc')
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => d.data() as InquiryMessage);
}

export async function sendInquiryMessage(
  inquiry: MarketplaceInquiry,
  text: string,
  sender: UserProfile
): Promise<InquiryMessage> {
  if (!sender.uid) throw new Error('Sign in required.');
  const trimmed = text.trim();
  if (trimmed.length < 1 || trimmed.length > 500) {
    throw new Error('Message must be between 1 and 500 characters.');
  }
  const db = requireDb();
  const ts = nowIso();
  const msgId = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  const senderLabel =
    sender.role === 'buyer'
      ? sender.businessName || sender.name
      : sender.role === 'fpo'
        ? sender.organizationName || sender.fpoName || sender.name
        : sender.name;

  const msg: InquiryMessage = {
    id: msgId,
    inquiryId: inquiry.id,
    senderUid: sender.uid,
    senderLabel,
    senderRole: sender.role,
    text: trimmed,
    createdAt: ts,
  };

  await setDoc(doc(db, 'marketplaceInquiries', inquiry.id, 'messages', msgId), msg);
  await updateDoc(doc(db, 'marketplaceInquiries', inquiry.id), {
    lastMessagePreview: trimmed.slice(0, 80),
    updatedAt: ts,
  });

  const recipientUid = sender.uid === inquiry.buyerUid ? inquiry.sellerUid : inquiry.buyerUid;
  await sendMarketplaceNotification({
    recipientUid,
    actorUid: sender.uid,
    category: 'buyer',
    title: `New Inquiry Message · ${inquiry.reqCode}`,
    body: `${senderLabel}: ${trimmed.slice(0, 90)}`,
    targetScreen: sender.uid === inquiry.buyerUid ? 'marketplace' : 'buyer',
  });

  return msg;
}
