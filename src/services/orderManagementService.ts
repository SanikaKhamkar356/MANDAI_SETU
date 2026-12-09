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
import type {
  MarketplaceOrder,
  OrderDisputeCategory,
  OrderSettlementMethod,
  OrderStatusHistoryEntry,
  SellingOffer,
  UnifiedOrder,
  UnifiedOrderStatus,
  UserProfile,
} from '../types/mandisetu';

export const ORDER_TIMELINE_STEPS: {
  status: UnifiedOrderStatus;
  label: string;
  shortLabel: string;
  description: string;
}[] = [
  {
    status: 'request_submitted',
    label: 'Request Submitted',
    shortLabel: 'Submitted',
    description: 'Selling request or purchase demand recorded on MANDISETU.',
  },
  {
    status: 'offer_received',
    label: 'Offer Received',
    shortLabel: 'Offer',
    description: 'Price and quantity offer exchanged between Farmer/FPO and Buyer.',
  },
  {
    status: 'offer_accepted',
    label: 'Offer Accepted',
    shortLabel: 'Accepted',
    description: 'Both parties agreed on commodity grade, quantity, and price per quintal.',
  },
  {
    status: 'pickup_scheduled',
    label: 'Pickup Scheduled',
    shortLabel: 'Pickup Set',
    description: 'Dispatch date, vehicle/transport, and collection point scheduled.',
  },
  {
    status: 'produce_collected',
    label: 'Produce Collected',
    shortLabel: 'Collected',
    description: 'Produce weighed, loaded, and handed over at pickup/collection center.',
  },
  {
    status: 'delivery_confirmed',
    label: 'Delivery Confirmed',
    shortLabel: 'Delivered',
    description: 'Buyer inspected and confirmed delivery receipt of produce.',
  },
  {
    status: 'transaction_completed',
    label: 'Transaction Completed',
    shortLabel: 'Completed',
    description: 'Seller/FPO confirmed verified settlement receipt after buyer delivery.',
  },
];

export const ORDER_STATUS_LABELS: Record<UnifiedOrderStatus, string> = {
  request_submitted: 'Request Submitted',
  offer_received: 'Offer Received',
  offer_accepted: 'Offer Accepted',
  pickup_scheduled: 'Pickup Scheduled',
  produce_collected: 'Produce Collected',
  delivery_confirmed: 'Delivery Confirmed',
  transaction_completed: 'Transaction Completed',
  cancelled: 'Cancelled',
  disputed: 'Disputed',
};

function requireDb() {
  const services = getFirebaseServices();
  if (!services) throw new Error('Firebase Firestore is not configured.');
  return services.db;
}

function requireUid(user: UserProfile): string {
  if (!user.uid) throw new Error('Signed-in user UID is required.');
  return user.uid;
}

function nowIso(): string {
  return new Date().toISOString();
}

export function generateUniqueOrderCode(): string {
  const year = new Date().getFullYear();
  const suffix = Math.random().toString(36).substring(2, 7).toUpperCase();
  return `MS-ORD-${year}-${suffix}`;
}

export function getStatusLabel(status: UnifiedOrderStatus): string {
  return ORDER_STATUS_LABELS[status] || status;
}

function buildParticipantUids(parts: Array<string | undefined>): string[] {
  const set = new Set<string>();
  for (const uid of parts) {
    if (uid && uid.trim()) set.add(uid.trim());
  }
  return Array.from(set);
}

async function sendOrderNotification(params: {
  recipientUids: Array<string | undefined>;
  actorUid: string;
  title: string;
  body: string;
}) {
  const db = requireDb();
  const uniqueRecipients = Array.from(
    new Set(params.recipientUids.filter((u): u is string => Boolean(u && u !== params.actorUid)))
  );

  await Promise.all(
    uniqueRecipients.map(async (recipientUid) => {
      try {
        const ref = doc(collection(db, 'userNotifications'));
        await setDoc(ref, {
          id: ref.id,
          recipientUid,
          actorUid: params.actorUid,
          category: 'order',
          title: params.title,
          body: params.body,
          read: false,
          targetScreen: 'orders',
          createdAt: nowIso(),
        });
      } catch (err) {
        console.warn('Order notification write skipped:', err);
      }
    })
  );
}

export async function listOrdersForUser(user: UserProfile): Promise<UnifiedOrder[]> {
  const db = requireDb();
  if (user.role === 'admin') {
    const snap = await getDocs(query(collection(db, 'orders'), orderBy('updatedAt', 'desc')));
    return snap.docs.map((d) => d.data() as UnifiedOrder);
  }
  if (!user.uid) return [];

  const snap = await getDocs(
    query(collection(db, 'orders'), where('participantUids', 'array-contains', user.uid))
  );
  return snap.docs
    .map((d) => d.data() as UnifiedOrder)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function listOpenSellingRequests(): Promise<UnifiedOrder[]> {
  const db = requireDb();
  const snap = await getDocs(
    query(collection(db, 'orders'), where('status', '==', 'request_submitted'))
  );
  return snap.docs
    .map((d) => d.data() as UnifiedOrder)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getUnifiedOrderById(orderId: string): Promise<UnifiedOrder | null> {
  const db = requireDb();
  const snap = await getDoc(doc(db, 'orders', orderId));
  return snap.exists() ? (snap.data() as UnifiedOrder) : null;
}

export async function createSellingRequestOrder(
  user: UserProfile,
  input: {
    crop: string;
    variety: string;
    grade: 'A' | 'B' | 'C';
    quantityQtl: number;
    expectedPricePerQtl: number;
    marketOrDeliveryLocation: string;
    note?: string;
    groupId?: string;
    groupName?: string;
  }
): Promise<UnifiedOrder> {
  if (user.role !== 'farmer' && user.role !== 'fpo') {
    throw new Error('Only Farmers and FPO Managers can submit selling requests.');
  }
  if (!input.crop.trim() || !input.variety.trim() || !input.marketOrDeliveryLocation.trim()) {
    throw new Error('Crop, variety, and pickup/market location are required.');
  }
  if (!(input.quantityQtl > 0) || !(input.expectedPricePerQtl > 0)) {
    throw new Error('Quantity and expected price per quintal must be greater than zero.');
  }

  const uid = requireUid(user);
  const db = requireDb();
  const ref = doc(collection(db, 'orders'));
  const ts = nowIso();
  const orderCode = generateUniqueOrderCode();
  const sellerRole: 'farmer' | 'fpo' = user.role === 'fpo' ? 'fpo' : 'farmer';
  const sellerName =
    user.role === 'fpo' ? user.organizationName || user.name : user.name;

  const entry: OrderStatusHistoryEntry = {
    status: 'request_submitted',
    label: ORDER_STATUS_LABELS.request_submitted,
    actorUid: uid,
    actorName: sellerName,
    actorRole: user.role,
    note:
      input.note?.trim() ||
      `Selling request submitted for ${input.quantityQtl} Qtl ${input.crop} (${input.variety}, Grade ${input.grade}) at expected Rs ${input.expectedPricePerQtl}/Qtl.`,
    timestamp: ts,
  };

  const order: UnifiedOrder = {
    id: ref.id,
    orderCode,
    sourceType: 'selling_request',
    ...(input.groupId ? { groupId: input.groupId } : {}),
    ...(input.groupName ? { groupName: input.groupName } : {}),
    sellerUid: uid,
    sellerName,
    sellerRole,
    sellerDistrict: user.district || 'Nashik',
    sellerState: user.state || 'Maharashtra',
    ...(user.role === 'fpo' ? { fpoManagerUid: uid, fpoManagerName: sellerName } : {}),
    crop: input.crop.trim(),
    variety: input.variety.trim(),
    grade: input.grade,
    quantityQtl: Number(input.quantityQtl),
    expectedPricePerQtl: Number(input.expectedPricePerQtl),
    marketOrDeliveryLocation: input.marketOrDeliveryLocation.trim(),
    status: 'request_submitted',
    statusHistory: [entry],
    participantUids: buildParticipantUids([uid]),
    createdAt: ts,
    updatedAt: ts,
  };

  await setDoc(ref, order);
  return order;
}

export async function submitOfferOnSellingRequest(
  user: UserProfile,
  orderId: string,
  input: {
    offerPricePerQtl: number;
    note?: string;
  }
): Promise<UnifiedOrder> {
  const canBid =
    user.role === 'fpo' || (user.role === 'buyer' && user.verificationStatus === 'verified');
  if (!canBid) {
    throw new Error('Only Admin-verified Buyers or FPO Managers can place offers on selling requests.');
  }
  if (!(input.offerPricePerQtl > 0)) {
    throw new Error('Offer price per quintal must be greater than zero.');
  }

  const uid = requireUid(user);
  const db = requireDb();
  const ref = doc(db, 'orders', orderId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('Order record not found.');
  const existing = snap.data() as UnifiedOrder;

  if (existing.sellerUid === uid) {
    throw new Error('You cannot submit a buyer offer on your own selling request.');
  }
  if (existing.status !== 'request_submitted') {
    throw new Error(`Offers can only be placed when status is Request Submitted (currently ${getStatusLabel(existing.status)}).`);
  }

  const ts = nowIso();
  const buyerLabel = user.businessName || user.organizationName || user.name;
  const totalAmount = Math.round(existing.quantityQtl * Number(input.offerPricePerQtl));
  const entry: OrderStatusHistoryEntry = {
    status: 'offer_received',
    label: ORDER_STATUS_LABELS.offer_received,
    actorUid: uid,
    actorName: buyerLabel,
    actorRole: user.role,
    note:
      input.note?.trim() ||
      `${buyerLabel} offered Rs ${input.offerPricePerQtl}/Qtl (Total Rs ${totalAmount.toLocaleString('en-IN')}).`,
    timestamp: ts,
  };

  const nextParticipants = buildParticipantUids([
    ...existing.participantUids,
    existing.sellerUid,
    existing.fpoManagerUid,
    uid,
  ]);

  const updates = {
    buyerUid: uid,
    buyerName: user.name,
    buyerBusinessName: buyerLabel,
    agreedPricePerQtl: Number(input.offerPricePerQtl),
    totalAmount,
    status: 'offer_received' as UnifiedOrderStatus,
    statusHistory: [...existing.statusHistory, entry],
    participantUids: nextParticipants,
    updatedAt: ts,
  };

  await updateDoc(ref, updates);

  await sendOrderNotification({
    recipientUids: [existing.sellerUid, existing.fpoManagerUid],
    actorUid: uid,
    title: `Offer Received on ${existing.orderCode}`,
    body: `${buyerLabel} offered Rs ${input.offerPricePerQtl}/Qtl for ${existing.quantityQtl} Qtl ${existing.crop}.`,
  });

  return { ...existing, ...updates };
}

export async function acceptUnifiedOrderOffer(
  user: UserProfile,
  orderId: string,
  note?: string
): Promise<UnifiedOrder> {
  const db = requireDb();
  const ref = doc(db, 'orders', orderId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('Order record not found.');
  const existing = snap.data() as UnifiedOrder;

  if (existing.status !== 'offer_received') {
    throw new Error(`Cannot accept offer when status is ${getStatusLabel(existing.status)}.`);
  }

  const uid = requireUid(user);
  const isSellerOrManager =
    uid === existing.sellerUid ||
    (existing.fpoManagerUid && uid === existing.fpoManagerUid);
  const isCounterpartyForBuyerReq =
    existing.sourceType === 'buyer_requirement_offer' && uid === existing.buyerUid;

  if (!isSellerOrManager && !isCounterpartyForBuyerReq && user.role !== 'admin') {
    throw new Error('You do not have permission to accept this offer.');
  }

  const agreedPrice = existing.agreedPricePerQtl || existing.expectedPricePerQtl || 0;
  const totalAmount = Math.round(existing.quantityQtl * agreedPrice);
  const ts = nowIso();
  const actorLabel = user.businessName || user.organizationName || user.name;

  const entry: OrderStatusHistoryEntry = {
    status: 'offer_accepted',
    label: ORDER_STATUS_LABELS.offer_accepted,
    actorUid: uid,
    actorName: actorLabel,
    actorRole: user.role,
    note:
      note?.trim() ||
      `Offer accepted at Rs ${agreedPrice}/Qtl for ${existing.quantityQtl} Qtl (Total Rs ${totalAmount.toLocaleString('en-IN')}).`,
    timestamp: ts,
  };

  const updates = {
    agreedPricePerQtl: agreedPrice,
    totalAmount,
    status: 'offer_accepted' as UnifiedOrderStatus,
    statusHistory: [...existing.statusHistory, entry],
    updatedAt: ts,
  };

  await updateDoc(ref, updates);

  await sendOrderNotification({
    recipientUids: [existing.sellerUid, existing.buyerUid, existing.fpoManagerUid],
    actorUid: uid,
    title: `Offer Accepted: ${existing.orderCode}`,
    body: `${actorLabel} accepted the order for ${existing.quantityQtl} Qtl ${existing.crop} at Rs ${agreedPrice}/Qtl.`,
  });

  return { ...existing, ...updates };
}

export async function scheduleUnifiedOrderPickup(
  user: UserProfile,
  orderId: string,
  input: {
    pickupScheduleDate: string;
    pickupVehicleInfo?: string;
    note?: string;
  }
): Promise<UnifiedOrder> {
  if (!input.pickupScheduleDate.trim()) {
    throw new Error('Pickup schedule date is required.');
  }
  const db = requireDb();
  const ref = doc(db, 'orders', orderId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('Order record not found.');
  const existing = snap.data() as UnifiedOrder;

  if (existing.status !== 'offer_accepted') {
    throw new Error('Pickup can only be scheduled after Offer Accepted.');
  }
  const uid = requireUid(user);
  const isParticipant =
    existing.participantUids.includes(uid) || user.role === 'admin';
  if (!isParticipant) {
    throw new Error('Only order participants can schedule pickup.');
  }

  const ts = nowIso();
  const actorLabel = user.organizationName || user.businessName || user.name;
  const entry: OrderStatusHistoryEntry = {
    status: 'pickup_scheduled',
    label: ORDER_STATUS_LABELS.pickup_scheduled,
    actorUid: uid,
    actorName: actorLabel,
    actorRole: user.role,
    note:
      input.note?.trim() ||
      `Pickup scheduled for ${input.pickupScheduleDate}${input.pickupVehicleInfo ? ` (${input.pickupVehicleInfo.trim()})` : ''}.`,
    timestamp: ts,
  };

  const updates = {
    pickupScheduleDate: input.pickupScheduleDate.trim(),
    ...(input.pickupVehicleInfo?.trim()
      ? { pickupVehicleInfo: input.pickupVehicleInfo.trim() }
      : {}),
    status: 'pickup_scheduled' as UnifiedOrderStatus,
    statusHistory: [...existing.statusHistory, entry],
    updatedAt: ts,
  };

  await updateDoc(ref, updates);

  await sendOrderNotification({
    recipientUids: [existing.sellerUid, existing.buyerUid, existing.fpoManagerUid],
    actorUid: uid,
    title: `Pickup Scheduled: ${existing.orderCode}`,
    body: `Pickup set for ${input.pickupScheduleDate} at ${existing.marketOrDeliveryLocation}.`,
  });

  return { ...existing, ...updates };
}

export async function markProduceCollected(
  user: UserProfile,
  orderId: string,
  input: {
    collectionReceiptRef?: string;
    note?: string;
  }
): Promise<UnifiedOrder> {
  const db = requireDb();
  const ref = doc(db, 'orders', orderId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('Order record not found.');
  const existing = snap.data() as UnifiedOrder;

  if (existing.status !== 'pickup_scheduled') {
    throw new Error('Produce can only be marked collected after Pickup Scheduled.');
  }
  const uid = requireUid(user);
  const isAllowed =
    uid === existing.sellerUid ||
    (existing.fpoManagerUid && uid === existing.fpoManagerUid) ||
    uid === existing.buyerUid ||
    user.role === 'admin';
  if (!isAllowed) {
    throw new Error('You are not authorized to record produce collection.');
  }

  const ts = nowIso();
  const actorLabel = user.organizationName || user.businessName || user.name;
  const refCode = input.collectionReceiptRef?.trim();
  const entry: OrderStatusHistoryEntry = {
    status: 'produce_collected',
    label: ORDER_STATUS_LABELS.produce_collected,
    actorUid: uid,
    actorName: actorLabel,
    actorRole: user.role,
    note:
      input.note?.trim() ||
      `Produce weighed and collected (${existing.quantityQtl} Qtl ${existing.crop})${refCode ? ` · Weighbridge/Slip: ${refCode}` : ''}.`,
    timestamp: ts,
  };

  const updates = {
    ...(refCode ? { collectionReceiptRef: refCode } : {}),
    status: 'produce_collected' as UnifiedOrderStatus,
    statusHistory: [...existing.statusHistory, entry],
    updatedAt: ts,
  };

  await updateDoc(ref, updates);

  await sendOrderNotification({
    recipientUids: [existing.sellerUid, existing.buyerUid, existing.fpoManagerUid],
    actorUid: uid,
    title: `Produce Collected: ${existing.orderCode}`,
    body: `${existing.quantityQtl} Qtl ${existing.crop} collected and in transit to buyer.`,
  });

  return { ...existing, ...updates };
}

export async function confirmOrderDelivery(
  user: UserProfile,
  orderId: string,
  note?: string
): Promise<UnifiedOrder> {
  const db = requireDb();
  const ref = doc(db, 'orders', orderId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('Order record not found.');
  const existing = snap.data() as UnifiedOrder;

  if (existing.status !== 'produce_collected') {
    throw new Error('Delivery can only be confirmed after Produce Collected.');
  }
  const uid = requireUid(user);
  if (uid !== existing.buyerUid && user.role !== 'admin') {
    throw new Error('Only the Buyer (or Admin) can confirm produce delivery receipt.');
  }

  const ts = nowIso();
  const actorLabel = user.businessName || user.organizationName || user.name;
  const deliveryNote =
    note?.trim() ||
    `Buyer (${actorLabel}) confirmed receipt and quality inspection of ${existing.quantityQtl} Qtl ${existing.crop}.`;

  const entry: OrderStatusHistoryEntry = {
    status: 'delivery_confirmed',
    label: ORDER_STATUS_LABELS.delivery_confirmed,
    actorUid: uid,
    actorName: actorLabel,
    actorRole: user.role,
    note: deliveryNote,
    timestamp: ts,
  };

  const updates = {
    status: 'delivery_confirmed' as UnifiedOrderStatus,
    settlementConfirmation: {
      ...(existing.settlementConfirmation || {}),
      buyerConfirmedDeliveryAt: ts,
      buyerDeliveryNote: deliveryNote,
    },
    statusHistory: [...existing.statusHistory, entry],
    updatedAt: ts,
  };

  await updateDoc(ref, updates);

  await sendOrderNotification({
    recipientUids: [existing.sellerUid, existing.fpoManagerUid],
    actorUid: uid,
    title: `Delivery Confirmed: ${existing.orderCode}`,
    body: `${actorLabel} confirmed delivery of ${existing.crop}. Confirm settlement once payment is received.`,
  });

  return { ...existing, ...updates };
}

export async function confirmTransactionCompleted(
  user: UserProfile,
  orderId: string,
  input: {
    settlementReference: string;
    settlementMethod: OrderSettlementMethod;
    settlementNote?: string;
  }
): Promise<UnifiedOrder> {
  if (!input.settlementReference.trim()) {
    throw new Error('A verified settlement / payment reference (e.g. UTR, UPI, or Patti number) is required before marking Transaction Completed.');
  }

  const db = requireDb();
  const ref = doc(db, 'orders', orderId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('Order record not found.');
  const existing = snap.data() as UnifiedOrder;

  if (existing.status !== 'delivery_confirmed') {
    throw new Error('Transaction cannot be completed before Delivery Confirmed.');
  }
  if (!existing.settlementConfirmation?.buyerConfirmedDeliveryAt) {
    throw new Error('Buyer delivery confirmation timestamp is missing.');
  }

  const uid = requireUid(user);
  const isSellerOrManager =
    uid === existing.sellerUid ||
    (existing.fpoManagerUid && uid === existing.fpoManagerUid) ||
    user.role === 'admin';
  if (!isSellerOrManager) {
    throw new Error('Only the Seller or FPO Manager (or Admin) can confirm receipt of settlement funds to complete the transaction.');
  }

  const ts = nowIso();
  const actorLabel = user.organizationName || user.name;
  const refNum = input.settlementReference.trim();

  const entry: OrderStatusHistoryEntry = {
    status: 'transaction_completed',
    label: ORDER_STATUS_LABELS.transaction_completed,
    actorUid: uid,
    actorName: actorLabel,
    actorRole: user.role,
    note:
      input.settlementNote?.trim() ||
      `Settlement verified by ${actorLabel} (${input.settlementMethod.toUpperCase()} · Ref: ${refNum}).`,
    timestamp: ts,
  };

  const updates = {
    status: 'transaction_completed' as UnifiedOrderStatus,
    settlementConfirmation: {
      ...existing.settlementConfirmation,
      sellerConfirmedSettlementAt: ts,
      sellerConfirmedByUid: uid,
      sellerConfirmedByName: actorLabel,
      settlementReference: refNum,
      settlementMethod: input.settlementMethod,
      ...(input.settlementNote?.trim() ? { settlementNote: input.settlementNote.trim() } : {}),
    },
    statusHistory: [...existing.statusHistory, entry],
    updatedAt: ts,
  };

  await updateDoc(ref, updates);

  await sendOrderNotification({
    recipientUids: [existing.buyerUid, existing.sellerUid, existing.fpoManagerUid],
    actorUid: uid,
    title: `Transaction Completed: ${existing.orderCode}`,
    body: `Settlement confirmed for ${existing.quantityQtl} Qtl ${existing.crop} (Ref: ${refNum}). Receipt ready for download.`,
  });

  return { ...existing, ...updates };
}

export async function cancelUnifiedOrder(
  user: UserProfile,
  orderId: string,
  reason: string
): Promise<UnifiedOrder> {
  if (!reason.trim() || reason.trim().length < 5) {
    throw new Error('Please provide a clear cancellation reason (at least 5 characters).');
  }

  const db = requireDb();
  const ref = doc(db, 'orders', orderId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('Order record not found.');
  const existing = snap.data() as UnifiedOrder;

  const uid = requireUid(user);
  if (!existing.participantUids.includes(uid) && user.role !== 'admin') {
    throw new Error('You are not a participant on this order.');
  }
  if (
    existing.status === 'produce_collected' ||
    existing.status === 'delivery_confirmed' ||
    existing.status === 'transaction_completed'
  ) {
    throw new Error('Orders cannot be cancelled after produce has been collected. Please report a dispute instead.');
  }
  if (existing.status === 'cancelled') {
    throw new Error('Order is already cancelled.');
  }

  const ts = nowIso();
  const actorLabel = user.businessName || user.organizationName || user.name;
  const entry: OrderStatusHistoryEntry = {
    status: 'cancelled',
    label: ORDER_STATUS_LABELS.cancelled,
    actorUid: uid,
    actorName: actorLabel,
    actorRole: user.role,
    note: `Cancelled by ${actorLabel}: ${reason.trim()}`,
    timestamp: ts,
  };

  const updates = {
    status: 'cancelled' as UnifiedOrderStatus,
    cancellation: {
      cancelledByUid: uid,
      cancelledByName: actorLabel,
      cancelledByRole: user.role,
      reason: reason.trim(),
      cancelledAt: ts,
    },
    statusHistory: [...existing.statusHistory, entry],
    updatedAt: ts,
  };

  await updateDoc(ref, updates);

  await sendOrderNotification({
    recipientUids: [existing.sellerUid, existing.buyerUid, existing.fpoManagerUid],
    actorUid: uid,
    title: `Order Cancelled: ${existing.orderCode}`,
    body: `${actorLabel} cancelled ${existing.crop} order (${reason.trim()}).`,
  });

  return { ...existing, ...updates };
}

export async function reportOrderDispute(
  user: UserProfile,
  orderId: string,
  input: {
    category: OrderDisputeCategory;
    reason: string;
    description: string;
  }
): Promise<UnifiedOrder> {
  if (!input.reason.trim() || !input.description.trim()) {
    throw new Error('Dispute reason and detailed description are required.');
  }

  const db = requireDb();
  const ref = doc(db, 'orders', orderId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('Order record not found.');
  const existing = snap.data() as UnifiedOrder;

  const uid = requireUid(user);
  if (!existing.participantUids.includes(uid) && user.role !== 'admin') {
    throw new Error('Only participants on this order can report a dispute.');
  }
  if (existing.status === 'cancelled') {
    throw new Error('Cancelled orders cannot be disputed.');
  }
  if (existing.status === 'disputed') {
    throw new Error('A dispute is already open on this order.');
  }

  const ts = nowIso();
  const actorLabel = user.businessName || user.organizationName || user.name;
  const entry: OrderStatusHistoryEntry = {
    status: 'disputed',
    label: ORDER_STATUS_LABELS.disputed,
    actorUid: uid,
    actorName: actorLabel,
    actorRole: user.role,
    note: `Dispute reported (${input.category.replace('_', ' ')}): ${input.reason.trim()}`,
    timestamp: ts,
  };

  const updates = {
    previousStatusBeforeDispute: existing.status,
    status: 'disputed' as UnifiedOrderStatus,
    dispute: {
      reportedByUid: uid,
      reportedByName: actorLabel,
      reportedByRole: user.role,
      category: input.category,
      reason: input.reason.trim(),
      description: input.description.trim(),
      reportedAt: ts,
      resolutionStatus: 'open' as const,
    },
    statusHistory: [...existing.statusHistory, entry],
    updatedAt: ts,
  };

  await updateDoc(ref, updates);

  await sendOrderNotification({
    recipientUids: [existing.sellerUid, existing.buyerUid, existing.fpoManagerUid],
    actorUid: uid,
    title: `Dispute Reported: ${existing.orderCode}`,
    body: `${actorLabel} flagged a dispute (${input.reason.trim()}). Admin review required.`,
  });

  return { ...existing, ...updates };
}

export async function resolveOrderDispute(
  adminUser: UserProfile,
  orderId: string,
  input: {
    resolutionNote: string;
    nextStatus: UnifiedOrderStatus;
  }
): Promise<UnifiedOrder> {
  if (adminUser.role !== 'admin') {
    throw new Error('Only an Admin can formally resolve an order dispute.');
  }
  if (!input.resolutionNote.trim()) {
    throw new Error('Resolution note is required.');
  }

  const db = requireDb();
  const ref = doc(db, 'orders', orderId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('Order record not found.');
  const existing = snap.data() as UnifiedOrder;

  if (existing.status !== 'disputed' || !existing.dispute) {
    throw new Error('This order does not have an open dispute.');
  }

  const adminUid = requireUid(adminUser);
  const ts = nowIso();
  const entry: OrderStatusHistoryEntry = {
    status: input.nextStatus,
    label: `${ORDER_STATUS_LABELS[input.nextStatus]} (Dispute Resolved)`,
    actorUid: adminUid,
    actorName: adminUser.name || 'MANDISETU Admin',
    actorRole: 'admin',
    note: `Dispute resolved: ${input.resolutionNote.trim()}`,
    timestamp: ts,
  };

  const updates = {
    status: input.nextStatus,
    dispute: {
      ...existing.dispute,
      resolutionStatus: 'resolved' as const,
      resolutionNote: input.resolutionNote.trim(),
      resolvedByUid: adminUid,
      resolvedAt: ts,
    },
    statusHistory: [...existing.statusHistory, entry],
    updatedAt: ts,
  };

  await updateDoc(ref, updates);

  await sendOrderNotification({
    recipientUids: [existing.sellerUid, existing.buyerUid, existing.fpoManagerUid],
    actorUid: adminUid,
    title: `Dispute Resolved: ${existing.orderCode}`,
    body: `Admin resolved dispute and moved order to ${getStatusLabel(input.nextStatus)}.`,
  });

  return { ...existing, ...updates };
}

// ==========================================
// Bridge Sync Hooks (Marketplace & Collective)
// ==========================================

export async function syncOrderFromSellingOffer(params: {
  offer: SellingOffer;
  requirementTitleLocation: string;
  actor: UserProfile;
  action: 'submitted' | 'accept' | 'counter' | 'reject' | 'withdraw';
  agreedPricePerQtl?: number;
  agreedQuantityQtl?: number;
  note?: string;
}): Promise<void> {
  const db = requireDb();
  const orderId = `offer_${params.offer.id}`;
  const ref = doc(db, 'orders', orderId);
  const ts = nowIso();
  const snap = await getDoc(ref);

  const actorLabel =
    params.actor.businessName || params.actor.organizationName || params.actor.name;

  if (!snap.exists() || params.action === 'submitted') {
    const qty = params.agreedQuantityQtl || params.offer.offeredQuantityQtl;
    const price = params.agreedPricePerQtl || params.offer.offeredPricePerQtl;
    const districtState = params.offer.sellerLocation.split(',').map((s) => s.trim());

    const history: OrderStatusHistoryEntry[] = [
      {
        status: 'request_submitted',
        label: ORDER_STATUS_LABELS.request_submitted,
        actorUid: params.offer.buyerUid,
        actorName: params.offer.buyerBusinessName,
        actorRole: 'buyer',
        note: `Buyer Requirement ${params.offer.reqCode} open at ${params.requirementTitleLocation}.`,
        timestamp: params.offer.createdAt || ts,
      },
      {
        status: 'offer_received',
        label: ORDER_STATUS_LABELS.offer_received,
        actorUid: params.offer.sellerUid,
        actorName: params.offer.sellerName,
        actorRole: params.offer.sellerRole,
        note: `Selling offer ${params.offer.offerCode} submitted for ${qty} Qtl ${params.offer.commodity} at Rs ${price}/Qtl.`,
        timestamp: ts,
      },
    ];

    const order: UnifiedOrder = {
      id: orderId,
      orderCode: generateUniqueOrderCode(),
      sourceType: 'buyer_requirement_offer',
      sourceRefId: params.offer.id,
      sourceRefCode: params.offer.offerCode,
      ...(params.offer.groupId ? { groupId: params.offer.groupId } : {}),
      ...(params.offer.groupName ? { groupName: params.offer.groupName } : {}),
      ...(params.offer.lotId ? { lotId: params.offer.lotId } : {}),
      ...(params.offer.lotCode ? { lotCode: params.offer.lotCode } : {}),
      sellerUid: params.offer.sellerUid,
      sellerName: params.offer.sellerName,
      sellerRole: params.offer.sellerRole,
      sellerDistrict: districtState[0] || 'Maharashtra',
      sellerState: districtState[1] || 'Maharashtra',
      ...(params.offer.sellerRole === 'fpo'
        ? { fpoManagerUid: params.offer.sellerUid, fpoManagerName: params.offer.sellerName }
        : {}),
      buyerUid: params.offer.buyerUid,
      buyerName: params.offer.buyerBusinessName,
      buyerBusinessName: params.offer.buyerBusinessName,
      crop: params.offer.commodity,
      variety: params.offer.variety,
      grade: params.offer.grade,
      quantityQtl: qty,
      expectedPricePerQtl: price,
      agreedPricePerQtl: price,
      totalAmount: Math.round(qty * price),
      marketOrDeliveryLocation: params.requirementTitleLocation,
      status: 'offer_received',
      statusHistory: history,
      participantUids: buildParticipantUids([params.offer.sellerUid, params.offer.buyerUid]),
      createdAt: ts,
      updatedAt: ts,
    };

    await setDoc(ref, order);
    return;
  }

  const existing = snap.data() as UnifiedOrder;
  const actorUid = requireUid(params.actor);

  if (params.action === 'accept') {
    const qty = params.agreedQuantityQtl || existing.quantityQtl;
    const price = params.agreedPricePerQtl || existing.agreedPricePerQtl || 0;
    const total = Math.round(qty * price);
    await updateDoc(ref, {
      quantityQtl: qty,
      agreedPricePerQtl: price,
      totalAmount: total,
      status: 'offer_accepted',
      statusHistory: [
        ...existing.statusHistory,
        {
          status: 'offer_accepted',
          label: ORDER_STATUS_LABELS.offer_accepted,
          actorUid,
          actorName: actorLabel,
          actorRole: params.actor.role,
          note:
            params.note?.trim() ||
            `Offer ${params.offer.offerCode} accepted for ${qty} Qtl ${existing.crop} at Rs ${price}/Qtl.`,
          timestamp: ts,
        },
      ],
      updatedAt: ts,
    });
  } else if (params.action === 'counter') {
    const qty = params.agreedQuantityQtl || existing.quantityQtl;
    const price = params.agreedPricePerQtl || existing.agreedPricePerQtl || 0;
    await updateDoc(ref, {
      quantityQtl: qty,
      agreedPricePerQtl: price,
      totalAmount: Math.round(qty * price),
      statusHistory: [
        ...existing.statusHistory,
        {
          status: 'offer_received',
          label: 'Counter-Offer Updated',
          actorUid,
          actorName: actorLabel,
          actorRole: params.actor.role,
          note:
            params.note?.trim() ||
            `${actorLabel} proposed counter terms: ${qty} Qtl at Rs ${price}/Qtl.`,
          timestamp: ts,
        },
      ],
      updatedAt: ts,
    });
  } else if (params.action === 'reject' || params.action === 'withdraw') {
    const reason =
      params.action === 'reject'
        ? `Offer rejected by ${actorLabel}`
        : `Offer withdrawn by ${actorLabel}`;
    await updateDoc(ref, {
      status: 'cancelled',
      cancellation: {
        cancelledByUid: actorUid,
        cancelledByName: actorLabel,
        cancelledByRole: params.actor.role,
        reason,
        cancelledAt: ts,
      },
      statusHistory: [
        ...existing.statusHistory,
        {
          status: 'cancelled',
          label: ORDER_STATUS_LABELS.cancelled,
          actorUid,
          actorName: actorLabel,
          actorRole: params.actor.role,
          note: reason,
          timestamp: ts,
        },
      ],
      updatedAt: ts,
    });
  }
}

export async function syncOrderFromCollectiveBid(params: {
  marketplaceOrder: MarketplaceOrder;
  actor: UserProfile;
  marketLocation: string;
  action: 'bid_placed' | 'accepted_escrow' | 'in_transit' | 'delivered' | 'rejected';
  note?: string;
}): Promise<void> {
  const db = requireDb();
  const orderId = `lotorder_${params.marketplaceOrder.id}`;
  const ref = doc(db, 'orders', orderId);
  const ts = nowIso();
  const snap = await getDoc(ref);
  const mo = params.marketplaceOrder;
  const actorLabel =
    params.actor.businessName || params.actor.organizationName || params.actor.name;

  if (!snap.exists() || params.action === 'bid_placed') {
    const order: UnifiedOrder = {
      id: orderId,
      orderCode: mo.orderCode.startsWith('MS-') ? mo.orderCode : `MS-${mo.orderCode}`,
      sourceType: 'collective_lot',
      sourceRefId: mo.id,
      sourceRefCode: mo.orderCode,
      groupId: mo.groupId,
      groupName: mo.groupName,
      lotId: mo.lotId,
      lotCode: mo.lotCode,
      sellerUid: mo.managerUid,
      sellerName: mo.groupName,
      sellerRole: 'fpo',
      sellerDistrict: params.marketLocation,
      sellerState: 'Maharashtra',
      fpoManagerUid: mo.managerUid,
      fpoManagerName: mo.groupName,
      buyerUid: mo.buyerUid,
      buyerName: mo.buyerName,
      buyerBusinessName: mo.buyerBusinessName,
      crop: mo.crop,
      variety: mo.variety,
      grade: mo.grade,
      quantityQtl: mo.quantityQtl,
      expectedPricePerQtl: mo.bidPricePerQtl,
      agreedPricePerQtl: mo.bidPricePerQtl,
      totalAmount: mo.totalAmount,
      marketOrDeliveryLocation: params.marketLocation,
      status: 'offer_received',
      statusHistory: [
        {
          status: 'request_submitted',
          label: ORDER_STATUS_LABELS.request_submitted,
          actorUid: mo.managerUid,
          actorName: mo.groupName,
          actorRole: 'fpo',
          note: `Collective lot ${mo.lotCode} published for pooled selling.`,
          timestamp: mo.createdAt || ts,
        },
        {
          status: 'offer_received',
          label: ORDER_STATUS_LABELS.offer_received,
          actorUid: mo.buyerUid,
          actorName: mo.buyerBusinessName,
          actorRole: 'buyer',
          note: `Buyer placed collective bid at Rs ${mo.bidPricePerQtl}/Qtl for ${mo.quantityQtl} Qtl.`,
          timestamp: ts,
        },
      ],
      participantUids: buildParticipantUids([mo.managerUid, mo.buyerUid]),
      createdAt: ts,
      updatedAt: ts,
    };
    await setDoc(ref, order);
    return;
  }

  const existing = snap.data() as UnifiedOrder;
  const actorUid = requireUid(params.actor);

  if (params.action === 'accepted_escrow') {
    await updateDoc(ref, {
      status: 'offer_accepted',
      statusHistory: [
        ...existing.statusHistory,
        {
          status: 'offer_accepted',
          label: ORDER_STATUS_LABELS.offer_accepted,
          actorUid,
          actorName: actorLabel,
          actorRole: params.actor.role,
          note:
            params.note?.trim() ||
            `FPO Manager accepted buyer bid on collective lot ${mo.lotCode}.`,
          timestamp: ts,
        },
      ],
      updatedAt: ts,
    });
  } else if (params.action === 'in_transit') {
    await updateDoc(ref, {
      status: 'pickup_scheduled',
      pickupScheduleDate: ts.slice(0, 10),
      ...(params.note ? { pickupVehicleInfo: params.note } : {}),
      statusHistory: [
        ...existing.statusHistory,
        {
          status: 'pickup_scheduled',
          label: ORDER_STATUS_LABELS.pickup_scheduled,
          actorUid,
          actorName: actorLabel,
          actorRole: params.actor.role,
          note: params.note?.trim() || `Collective lot dispatch & pickup scheduled by ${actorLabel}.`,
          timestamp: ts,
        },
      ],
      updatedAt: ts,
    });
  } else if (params.action === 'delivered') {
    const newEntries: OrderStatusHistoryEntry[] = [];
    if (existing.status === 'pickup_scheduled') {
      newEntries.push({
        status: 'produce_collected',
        label: ORDER_STATUS_LABELS.produce_collected,
        actorUid,
        actorName: actorLabel,
        actorRole: params.actor.role,
        note: `Collective lot ${mo.lotCode} collected and weighed prior to buyer receipt.`,
        timestamp: ts,
      });
    }
    const deliveryNote =
      params.note?.trim() || `Buyer (${actorLabel}) confirmed delivery of collective lot ${mo.lotCode}.`;
    newEntries.push({
      status: 'delivery_confirmed',
      label: ORDER_STATUS_LABELS.delivery_confirmed,
      actorUid,
      actorName: actorLabel,
      actorRole: params.actor.role,
      note: deliveryNote,
      timestamp: ts,
    });
    await updateDoc(ref, {
      status: 'delivery_confirmed',
      settlementConfirmation: {
        ...(existing.settlementConfirmation || {}),
        buyerConfirmedDeliveryAt: ts,
        buyerDeliveryNote: deliveryNote,
      },
      statusHistory: [...existing.statusHistory, ...newEntries],
      updatedAt: ts,
    });
  } else if (params.action === 'rejected') {
    const reason = params.note?.trim() || `Bid rejected by ${actorLabel}`;
    await updateDoc(ref, {
      status: 'cancelled',
      cancellation: {
        cancelledByUid: actorUid,
        cancelledByName: actorLabel,
        cancelledByRole: params.actor.role,
        reason,
        cancelledAt: ts,
      },
      statusHistory: [
        ...existing.statusHistory,
        {
          status: 'cancelled',
          label: ORDER_STATUS_LABELS.cancelled,
          actorUid,
          actorName: actorLabel,
          actorRole: params.actor.role,
          note: reason,
          timestamp: ts,
        },
      ],
      updatedAt: ts,
    });
  }
}

// ==========================================
// Auditable Transaction Receipt Generator
// ==========================================

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildOrderReceiptHtml(order: UnifiedOrder): string {
  const isCompleted =
    order.status === 'transaction_completed' &&
    Boolean(order.settlementConfirmation?.buyerConfirmedDeliveryAt) &&
    Boolean(order.settlementConfirmation?.sellerConfirmedSettlementAt);

  const unitPrice = order.agreedPricePerQtl || order.expectedPricePerQtl || 0;
  const total = order.totalAmount ?? Math.round(order.quantityQtl * unitPrice);

  const historyRows = order.statusHistory
    .map(
      (h) => `
      <tr>
        <td>${escapeHtml(new Date(h.timestamp).toLocaleString('en-IN'))}</td>
        <td><strong>${escapeHtml(h.label)}</strong></td>
        <td>${escapeHtml(h.actorName)} (${escapeHtml(h.actorRole.toUpperCase())})</td>
        <td>${escapeHtml(h.note)}</td>
      </tr>`
    )
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>MANDISETU Order Receipt — ${escapeHtml(order.orderCode)}</title>
  <style>
    body { font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; color: #1c1917; margin: 24px; background: #fafaf9; }
    .sheet { max-width: 820px; margin: 0 auto; background: #ffffff; border: 1px solid #d6d3d1; border-radius: 14px; padding: 28px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #065f46; padding-bottom: 16px; margin-bottom: 20px; }
    .brand { font-size: 20px; font-weight: 800; color: #064e3b; letter-spacing: 0.04em; }
    .sub { font-size: 12px; color: #57534e; margin-top: 4px; }
    .badge { display: inline-block; padding: 6px 12px; border-radius: 999px; font-size: 12px; font-weight: 700; }
    .badge-ok { background: #dcfce7; color: #166534; border: 1px solid #86efac; }
    .badge-warn { background: #fef3c7; color: #92400e; border: 1px solid #fcd34d; }
    .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; margin-bottom: 20px; }
    .card { border: 1px solid #e7e5e4; border-radius: 10px; padding: 14px; background: #fafaf9; }
    .label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: #78716c; font-weight: 700; }
    .val { font-size: 15px; font-weight: 700; color: #1c1917; margin-top: 4px; }
    table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 13px; }
    th, td { border: 1px solid #e7e5e4; padding: 8px 10px; text-align: left; vertical-align: top; }
    th { background: #f5f5f4; font-size: 11px; text-transform: uppercase; color: #57534e; }
    .notice { margin-top: 18px; padding: 12px 14px; border-radius: 8px; font-size: 12px; border: 1px solid #d6d3d1; background: #f5f5f4; color: #44403c; }
    @media print { body { background: #fff; margin: 0; } .sheet { border: none; } }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div>
        <div class="brand">MANDISETU</div>
        <div class="sub">Auditable Agricultural Order &amp; Transaction Summary</div>
        <div class="sub">Order ID: <strong>${escapeHtml(order.orderCode)}</strong> · Source: ${escapeHtml(order.sourceType.replace(/_/g, ' '))}</div>
      </div>
      <div style="text-align:right">
        <span class="badge ${isCompleted ? 'badge-ok' : 'badge-warn'}">
          ${isCompleted ? 'VERIFIED COMPLETED TRANSACTION' : `STATUS: ${escapeHtml(getStatusLabel(order.status).toUpperCase())}`}
        </span>
        <div class="sub">Generated: ${escapeHtml(new Date().toLocaleString('en-IN'))}</div>
      </div>
    </div>

    <div class="grid">
      <div class="card">
        <div class="label">Seller / Producer</div>
        <div class="val">${escapeHtml(order.sellerName)} (${escapeHtml(order.sellerRole.toUpperCase())})</div>
        <div class="sub">${escapeHtml(order.sellerDistrict)}, ${escapeHtml(order.sellerState)}</div>
        ${order.groupName ? `<div class="sub">Group / FPO: ${escapeHtml(order.groupName)}${order.lotCode ? ` · Lot ${escapeHtml(order.lotCode)}` : ''}</div>` : ''}
      </div>
      <div class="card">
        <div class="label">Buyer</div>
        <div class="val">${escapeHtml(order.buyerBusinessName || order.buyerName || 'Pending Buyer Offer')}</div>
        <div class="sub">Delivery / Market Point: ${escapeHtml(order.marketOrDeliveryLocation)}</div>
        ${order.pickupScheduleDate ? `<div class="sub">Pickup Date: ${escapeHtml(order.pickupScheduleDate)}${order.pickupVehicleInfo ? ` (${escapeHtml(order.pickupVehicleInfo)})` : ''}</div>` : ''}
      </div>
    </div>

    <div class="card" style="margin-bottom:20px;">
      <div class="label">Commodity &amp; Agreed Pricing Summary</div>
      <table>
        <thead>
          <tr>
            <th>Commodity</th>
            <th>Variety &amp; Grade</th>
            <th>Quantity</th>
            <th>${order.agreedPricePerQtl ? 'Agreed Price / Qtl' : 'Expected Price / Qtl'}</th>
            <th>Estimated / Agreed Total</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>${escapeHtml(order.crop)}</strong></td>
            <td>${escapeHtml(order.variety)} · Grade ${escapeHtml(order.grade)}</td>
            <td>${order.quantityQtl} Qtl</td>
            <td>Rs ${unitPrice.toLocaleString('en-IN')}/Qtl</td>
            <td><strong>Rs ${total.toLocaleString('en-IN')}</strong></td>
          </tr>
        </tbody>
      </table>
    </div>

    ${
      order.settlementConfirmation
        ? `<div class="card" style="margin-bottom:20px;">
            <div class="label">Dual Verification &amp; Settlement Audit</div>
            <div class="sub">Buyer Delivery Confirmed: ${order.settlementConfirmation.buyerConfirmedDeliveryAt ? escapeHtml(new Date(order.settlementConfirmation.buyerConfirmedDeliveryAt).toLocaleString('en-IN')) : 'Pending'}</div>
            <div class="sub">Seller / FPO Settlement Confirmed: ${order.settlementConfirmation.sellerConfirmedSettlementAt ? escapeHtml(new Date(order.settlementConfirmation.sellerConfirmedSettlementAt).toLocaleString('en-IN')) : 'Pending'}</div>
            ${order.settlementConfirmation.settlementReference ? `<div class="sub">Settlement Reference: <strong>${escapeHtml(order.settlementConfirmation.settlementReference)}</strong> (${escapeHtml((order.settlementConfirmation.settlementMethod || 'other').toUpperCase())})</div>` : ''}
          </div>`
        : ''
    }

    <div>
      <div class="label">Auditable Status History</div>
      <table>
        <thead>
          <tr>
            <th>Timestamp</th>
            <th>Status</th>
            <th>Actor &amp; Role</th>
            <th>Audit Note</th>
          </tr>
        </thead>
        <tbody>
          ${historyRows}
        </tbody>
      </table>
    </div>

    <div class="notice">
      ${
        isCompleted
          ? 'This receipt reflects a dual-verified agricultural trade recorded on MANDISETU (buyer delivery confirmation + seller/FPO settlement reference confirmation).'
          : 'PROVISIONAL ORDER SUMMARY: Payment and settlement are NOT yet verified as completed. Final transaction completion requires both buyer delivery confirmation and seller/FPO settlement confirmation.'
      }
    </div>
  </div>
</body>
</html>`;
}

export function downloadOrderReceipt(order: UnifiedOrder): void {
  const html = buildOrderReceiptHtml(order);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${order.orderCode}-receipt.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
