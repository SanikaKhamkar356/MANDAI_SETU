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
import { syncOrderFromCollectiveBid } from './orderManagementService';
import type {
  CollectiveGroup,
  FirestoreCollectiveLot,
  FirestoreUserNotification,
  GroupActivityItem,
  GroupMember,
  LotContribution,
  MarketplaceOrder,
  MarketplaceOrderStatus,
  UserProfile,
} from '../types/mandisetu';

function requireDb() {
  const services = getFirebaseServices();
  if (!services) {
    throw new Error('Firebase Firestore is not configured.');
  }
  return services.db;
}

function nowIso(): string {
  return new Date().toISOString();
}

async function logActivity(item: Omit<GroupActivityItem, 'id' | 'createdAt'>): Promise<void> {
  const db = requireDb();
  const id = `act-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  await setDoc(doc(db, 'groupActivity', id), {
    ...item,
    id,
    createdAt: nowIso(),
  });
}

async function sendNotification(
  item: Omit<FirestoreUserNotification, 'id' | 'createdAt' | 'read'>
): Promise<void> {
  if (!item.recipientUid || item.recipientUid === item.actorUid) return;
  const db = requireDb();
  const id = `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  await setDoc(doc(db, 'userNotifications', id), {
    ...item,
    id,
    read: false,
    createdAt: nowIso(),
  });
}

export async function listCollectiveGroups(): Promise<CollectiveGroup[]> {
  const db = requireDb();
  const q = query(collection(db, 'collectiveGroups'), orderBy('createdAt', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => d.data() as CollectiveGroup);
}

export async function createCollectiveGroup(
  payload: {
    name: string;
    village: string;
    district: string;
    state: string;
    primaryCrops: string[];
    registrationNumber?: string;
    initialAvailableQtl?: number;
  },
  creator: UserProfile
): Promise<CollectiveGroup> {
  if (!creator.uid) throw new Error('You must be signed in to create a group.');
  const db = requireDb();

  const kind = creator.role === 'fpo' ? 'registered_fpo' : 'farmer_group';
  const id = `grp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const ts = nowIso();
  const initialQtl = Math.max(0, Number(payload.initialAvailableQtl) || 0);

  const group: CollectiveGroup = {
    id,
    name: payload.name.trim(),
    kind,
    isSample: false,
    ...(kind === 'registered_fpo'
      ? {
          registrationNumber: (
            payload.registrationNumber ||
            creator.fpoRegistrationNumber ||
            'REG-FPO-PENDING'
          ).trim(),
        }
      : {}),
    managerUid: creator.uid,
    managerName: creator.name,
    village: payload.village.trim() || creator.village,
    district: payload.district.trim() || creator.district,
    state: payload.state.trim() || creator.state,
    primaryCrops: payload.primaryCrops.length > 0 ? payload.primaryCrops : ['Onion'],
    memberCount: 1,
    combinedAvailableQtl: initialQtl,
    createdAt: ts,
    updatedAt: ts,
  };

  await setDoc(doc(db, 'collectiveGroups', id), group);

  const managerMember: GroupMember = {
    uid: creator.uid,
    groupId: id,
    name: creator.name,
    phone: creator.phone,
    village: group.village,
    district: group.district,
    roleInGroup: 'manager',
    status: 'approved',
    availableQtl: initialQtl,
    primaryCrop: group.primaryCrops[0] || 'Onion',
    requestedAt: ts,
    reviewedAt: ts,
    reviewedBy: creator.name,
    reviewNote: 'Group creator & manager',
  };

  await setDoc(doc(db, 'collectiveGroups', id, 'members', creator.uid), managerMember);

  await logActivity({
    groupId: id,
    actorUid: creator.uid,
    actorName: creator.name,
    actionType: 'group_created',
    summary: `Created ${kind === 'registered_fpo' ? 'Registered FPO' : 'Farmer Collective Group'} "${group.name}" in ${group.district}.`,
  });

  return group;
}

export async function listGroupMembers(groupId: string): Promise<GroupMember[]> {
  const db = requireDb();
  const snap = await getDocs(collection(db, 'collectiveGroups', groupId, 'members'));
  return snap.docs.map((d) => d.data() as GroupMember);
}

export async function getMyGroupMemberships(
  uid: string,
  groups: CollectiveGroup[]
): Promise<Record<string, GroupMember>> {
  const db = requireDb();
  const entries = await Promise.all(
    groups.map(async (g) => {
      if (g.isSample) return null;
      const snap = await getDoc(doc(db, 'collectiveGroups', g.id, 'members', uid));
      if (!snap.exists()) return null;
      return [g.id, snap.data() as GroupMember] as const;
    })
  );
  const map: Record<string, GroupMember> = {};
  for (const e of entries) {
    if (e) map[e[0]] = e[1];
  }
  return map;
}

export async function requestJoinGroup(
  group: CollectiveGroup,
  farmer: UserProfile,
  availableQtl: number,
  primaryCrop: string
): Promise<GroupMember> {
  if (!farmer.uid) throw new Error('You must be signed in to join a group.');
  if (group.isSample) {
    throw new Error('Sample Showcase groups are read-only previews. Join or create a real registered group.');
  }

  const db = requireDb();
  const memberRef = doc(db, 'collectiveGroups', group.id, 'members', farmer.uid);
  const existing = await getDoc(memberRef);

  if (existing.exists()) {
    const prev = existing.data() as GroupMember;
    if (prev.status === 'approved') {
      throw new Error('You are already an approved member of this group.');
    }
    if (prev.status === 'pending') {
      throw new Error('Duplicate request prevented: your membership request is already pending approval.');
    }
    throw new Error('Your prior request was rejected by the group manager.');
  }

  const ts = nowIso();
  const memberDoc: GroupMember = {
    uid: farmer.uid,
    groupId: group.id,
    name: farmer.name,
    phone: farmer.phone,
    village: farmer.village,
    district: farmer.district,
    roleInGroup: 'member',
    status: 'pending',
    availableQtl: Math.max(0, Number(availableQtl) || 0),
    primaryCrop: primaryCrop || 'Onion',
    requestedAt: ts,
  };

  await setDoc(memberRef, memberDoc);

  await logActivity({
    groupId: group.id,
    actorUid: farmer.uid,
    actorName: farmer.name,
    actionType: 'membership_requested',
    summary: `${farmer.name} (${farmer.village}) requested membership declaring ${memberDoc.availableQtl} Qtl of ${memberDoc.primaryCrop}.`,
  });

  await sendNotification({
    recipientUid: group.managerUid,
    actorUid: farmer.uid,
    category: 'pool',
    title: `Membership Request · ${group.name}`,
    body: `${farmer.name} (${farmer.village}) requested to join with ${memberDoc.availableQtl} Qtl ${memberDoc.primaryCrop}.`,
    targetScreen: group.kind === 'registered_fpo' ? 'fpo' : 'collective',
  });

  return memberDoc;
}

export async function reviewMembershipRequest(
  group: CollectiveGroup,
  memberUid: string,
  decision: 'approved' | 'rejected',
  manager: UserProfile,
  reviewNote = ''
): Promise<void> {
  if (!manager.uid || manager.uid !== group.managerUid) {
    throw new Error('Unauthorized: only the group manager can approve or reject members.');
  }

  const db = requireDb();
  const memberRef = doc(db, 'collectiveGroups', group.id, 'members', memberUid);
  const ts = nowIso();

  await updateDoc(memberRef, {
    status: decision,
    reviewedAt: ts,
    reviewedBy: manager.name,
    reviewNote: reviewNote.trim() || (decision === 'approved' ? 'Approved by manager' : 'Declined by manager'),
  });

  const allMembers = await listGroupMembers(group.id);
  const approvedMembers = allMembers.filter((m) => m.status === 'approved');
  const combinedAvailableQtl = approvedMembers.reduce(
    (sum, m) => sum + (Number(m.availableQtl) || 0),
    0
  );

  await updateDoc(doc(db, 'collectiveGroups', group.id), {
    memberCount: approvedMembers.length,
    combinedAvailableQtl,
    updatedAt: ts,
  });

  const targetMember = allMembers.find((m) => m.uid === memberUid);

  await logActivity({
    groupId: group.id,
    actorUid: manager.uid,
    actorName: manager.name,
    actionType: decision === 'approved' ? 'membership_approved' : 'membership_rejected',
    summary: `${manager.name} ${decision} membership for ${targetMember?.name || memberUid}.`,
  });

  await sendNotification({
    recipientUid: memberUid,
    actorUid: manager.uid,
    category: 'pool',
    title: `Membership ${decision === 'approved' ? 'Approved' : 'Rejected'} · ${group.name}`,
    body:
      decision === 'approved'
        ? `You can now submit harvest contributions to ${group.name} lots.`
        : `Your membership request was declined.${reviewNote ? ` Note: ${reviewNote}` : ''}`,
    targetScreen: 'collective',
  });
}

export async function listCollectiveLots(groupId?: string): Promise<FirestoreCollectiveLot[]> {
  const db = requireDb();
  const q = groupId
    ? query(collection(db, 'collectiveLots'), where('groupId', '==', groupId))
    : query(collection(db, 'collectiveLots'), orderBy('createdAt', 'desc'));
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => d.data() as FirestoreCollectiveLot)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function listPublishedMarketplaceLots(): Promise<FirestoreCollectiveLot[]> {
  const db = requireDb();
  const q = query(
    collection(db, 'collectiveLots'),
    where('publishedToBuyers', '==', true)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => d.data() as FirestoreCollectiveLot)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function createCollectiveLot(
  payload: {
    crop: string;
    variety: string;
    grade: 'A' | 'B' | 'C';
    targetQtl: number;
    targetPricePerQtl: number;
    harvestWindow: string;
    publishImmediately: boolean;
  },
  group: CollectiveGroup,
  manager: UserProfile
): Promise<FirestoreCollectiveLot> {
  if (!manager.uid || manager.uid !== group.managerUid) {
    throw new Error('Unauthorized: only the group manager can create selling lots.');
  }

  const db = requireDb();
  const id = `lot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const lotCode = `LOT-${Math.floor(1000 + Math.random() * 8999)}`;
  const ts = nowIso();

  const lot: FirestoreCollectiveLot = {
    id,
    lotCode,
    groupId: group.id,
    groupName: group.name,
    groupKind: group.kind,
    isSample: false,
    managerUid: manager.uid,
    district: group.district,
    state: group.state,
    crop: payload.crop.trim(),
    variety: payload.variety.trim() || 'Standard',
    grade: payload.grade,
    targetQtl: Math.max(10, Number(payload.targetQtl) || 100),
    collectedQtl: 0,
    participatingFarmersCount: 0,
    targetPricePerQtl: Math.max(500, Number(payload.targetPricePerQtl) || 2500),
    publishedToBuyers: payload.publishImmediately,
    status: payload.publishImmediately ? 'published' : 'collecting',
    harvestWindow: payload.harvestWindow.trim() || 'Ready within 7 days',
    createdAt: ts,
    updatedAt: ts,
  };

  await setDoc(doc(db, 'collectiveLots', id), lot);

  await logActivity({
    groupId: group.id,
    actorUid: manager.uid,
    actorName: manager.name,
    actionType: payload.publishImmediately ? 'lot_published' : 'lot_created',
    summary: `Created collective lot ${lotCode} (${lot.crop} · Target ${lot.targetQtl} Qtl @ ₹${lot.targetPricePerQtl}/Qtl)${payload.publishImmediately ? ' and published to Buyer Marketplace.' : '.'}`,
  });

  return lot;
}

export async function publishCollectiveLot(
  lot: FirestoreCollectiveLot,
  manager: UserProfile
): Promise<void> {
  if (!manager.uid || manager.uid !== lot.managerUid) {
    throw new Error('Unauthorized: only the group manager can publish this lot.');
  }
  const db = requireDb();
  await updateDoc(doc(db, 'collectiveLots', lot.id), {
    publishedToBuyers: true,
    status: lot.status === 'collecting' ? 'published' : lot.status,
    updatedAt: nowIso(),
  });
  await logActivity({
    groupId: lot.groupId,
    actorUid: manager.uid,
    actorName: manager.name,
    actionType: 'lot_published',
    summary: `Published selling opportunity ${lot.lotCode} (${lot.crop}) to Verified Buyer Marketplace.`,
  });
}

export async function submitLotContribution(
  payload: {
    variety: string;
    grade: 'A' | 'B' | 'C';
    quantityQtl: number;
    expectedPricePerQtl: number;
    harvestDate: string;
  },
  lot: FirestoreCollectiveLot,
  farmer: UserProfile
): Promise<LotContribution> {
  if (!farmer.uid) throw new Error('You must be signed in to submit produce.');
  if (lot.isSample) {
    throw new Error('Sample Showcase lots cannot accept real submissions. Join a real registered group first.');
  }

  const db = requireDb();
  const contributionId = `${lot.id}__${farmer.uid}`;
  const contribRef = doc(db, 'lotContributions', contributionId);

  const existing = await getDoc(contribRef);
  if (existing.exists()) {
    throw new Error(
      `Duplicate submission prevented: you already submitted a contribution for lot ${lot.lotCode}.`
    );
  }

  const ts = nowIso();
  const contrib: LotContribution = {
    id: contributionId,
    lotId: lot.id,
    lotCode: lot.lotCode,
    groupId: lot.groupId,
    groupName: lot.groupName,
    managerUid: lot.managerUid,
    farmerUid: farmer.uid,
    farmerName: farmer.name,
    farmerVillage: farmer.village,
    crop: lot.crop,
    variety: payload.variety.trim() || lot.variety,
    grade: payload.grade,
    quantityQtl: Math.max(1, Number(payload.quantityQtl) || 1),
    expectedPricePerQtl: Math.max(100, Number(payload.expectedPricePerQtl) || lot.targetPricePerQtl),
    harvestDate: payload.harvestDate || nowIso().slice(0, 10),
    status: 'pending_approval',
    submittedAt: ts,
    updatedAt: ts,
  };

  await setDoc(contribRef, contrib);

  await logActivity({
    groupId: lot.groupId,
    actorUid: farmer.uid,
    actorName: farmer.name,
    actionType: 'contribution_submitted',
    summary: `${farmer.name} submitted ${contrib.quantityQtl} Qtl of ${contrib.crop} (${contrib.variety}, Grade ${contrib.grade}) to ${lot.lotCode}.`,
  });

  await sendNotification({
    recipientUid: lot.managerUid,
    actorUid: farmer.uid,
    category: 'pool',
    title: `Contribution Pending Approval · ${lot.lotCode}`,
    body: `${farmer.name} submitted ${contrib.quantityQtl} Qtl ${contrib.crop} (expected ₹${contrib.expectedPricePerQtl}/Qtl).`,
    targetScreen: lot.groupKind === 'registered_fpo' ? 'fpo' : 'collective',
  });

  return contrib;
}

export async function listFarmerContributions(farmerUid: string): Promise<LotContribution[]> {
  const db = requireDb();
  const q = query(collection(db, 'lotContributions'), where('farmerUid', '==', farmerUid));
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => d.data() as LotContribution)
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
}

export async function listGroupContributions(
  groupId: string,
  managerUid?: string
): Promise<LotContribution[]> {
  const db = requireDb();
  const q = managerUid
    ? query(
        collection(db, 'lotContributions'),
        where('groupId', '==', groupId),
        where('managerUid', '==', managerUid)
      )
    : query(collection(db, 'lotContributions'), where('groupId', '==', groupId));
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => d.data() as LotContribution)
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
}

export async function reviewLotContribution(
  contrib: LotContribution,
  decision: 'approved' | 'rejected',
  manager: UserProfile,
  managerNote = ''
): Promise<void> {
  if (!manager.uid) throw new Error('Sign in required.');
  const db = requireDb();
  const ts = nowIso();

  await updateDoc(doc(db, 'lotContributions', contrib.id), {
    status: decision,
    managerNote: managerNote.trim() || (decision === 'approved' ? 'Verified & pooled' : 'Declined by manager'),
    reviewedBy: manager.name,
    reviewedAt: ts,
    updatedAt: ts,
  });

  // Recalculate authoritative lot totals from approved/active contributions
  const q = query(
    collection(db, 'lotContributions'),
    where('lotId', '==', contrib.lotId),
    where('managerUid', '==', manager.uid)
  );
  const snap = await getDocs(q);
  const allForLot = snap.docs.map((d) => d.data() as LotContribution);
  const counted = allForLot.filter((c) =>
    ['approved', 'pooled_locked', 'dispatched', 'settled'].includes(c.status)
  );
  const collectedQtl = counted.reduce((sum, c) => sum + c.quantityQtl, 0);
  const uniqueFarmers = new Set(counted.map((c) => c.farmerUid)).size;

  await updateDoc(doc(db, 'collectiveLots', contrib.lotId), {
    collectedQtl,
    participatingFarmersCount: uniqueFarmers,
    updatedAt: ts,
  });

  // Also refresh group's combined available quantity from members + approved contributions
  const members = await listGroupMembers(contrib.groupId);
  const approvedMembers = members.filter((m) => m.status === 'approved');
  const memberDeclaredQtl = approvedMembers.reduce(
    (sum, m) => sum + (Number(m.availableQtl) || 0),
    0
  );
  await updateDoc(doc(db, 'collectiveGroups', contrib.groupId), {
    combinedAvailableQtl: Math.max(memberDeclaredQtl, collectedQtl),
    updatedAt: ts,
  });

  await logActivity({
    groupId: contrib.groupId,
    actorUid: manager.uid,
    actorName: manager.name,
    actionType: decision === 'approved' ? 'contribution_approved' : 'contribution_rejected',
    summary: `${manager.name} ${decision} ${contrib.farmerName}'s ${contrib.quantityQtl} Qtl contribution on ${contrib.lotCode}.`,
  });

  await sendNotification({
    recipientUid: contrib.farmerUid,
    actorUid: manager.uid,
    category: 'pool',
    title: `Contribution ${decision === 'approved' ? 'Approved' : 'Rejected'} · ${contrib.lotCode}`,
    body:
      decision === 'approved'
        ? `Your ${contrib.quantityQtl} Qtl ${contrib.crop} was approved into ${contrib.lotCode}.`
        : `Your ${contrib.quantityQtl} Qtl submission was declined.${managerNote ? ` Note: ${managerNote}` : ''}`,
    targetScreen: 'collective',
  });
}

export async function placeMarketplaceBid(
  lot: FirestoreCollectiveLot,
  bidPricePerQtl: number,
  buyer: UserProfile
): Promise<MarketplaceOrder> {
  if (!buyer.uid || buyer.role !== 'buyer') {
    throw new Error('Only signed-in Buyer accounts can place marketplace bids.');
  }
  if (lot.isSample) {
    throw new Error('Sample Showcase lots are read-only previews.');
  }

  const db = requireDb();
  const id = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const orderCode = `ORD-${Math.floor(10000 + Math.random() * 89999)}`;
  const qty = lot.collectedQtl > 0 ? lot.collectedQtl : lot.targetQtl;
  const price = Math.max(500, Math.round(bidPricePerQtl));
  const ts = nowIso();

  const order: MarketplaceOrder = {
    id,
    orderCode,
    lotId: lot.id,
    lotCode: lot.lotCode,
    groupId: lot.groupId,
    groupName: lot.groupName,
    groupKind: lot.groupKind,
    isSample: false,
    managerUid: lot.managerUid,
    buyerUid: buyer.uid,
    buyerName: buyer.name,
    buyerBusinessName: buyer.businessName || buyer.fpoName || buyer.name,
    crop: lot.crop,
    variety: lot.variety,
    grade: lot.grade,
    quantityQtl: qty,
    bidPricePerQtl: price,
    totalAmount: qty * price,
    status: 'bid_placed',
    createdAt: ts,
    updatedAt: ts,
  };

  await setDoc(doc(db, 'marketplaceOrders', id), order);

  await syncOrderFromCollectiveBid({
    marketplaceOrder: order,
    actor: buyer,
    marketLocation: lot.groupName,
    action: 'bid_placed',
  }).catch((err) => console.warn('Unified collective order sync skipped:', err));

  await logActivity({
    groupId: lot.groupId,
    actorUid: buyer.uid,
    actorName: order.buyerBusinessName,
    actionType: 'order_bid_placed',
    summary: `${order.buyerBusinessName} placed bid ${orderCode} on ${lot.lotCode} (${qty} Qtl @ ₹${price}/Qtl).`,
  });

  await sendNotification({
    recipientUid: lot.managerUid,
    actorUid: buyer.uid,
    category: 'buyer',
    title: `New Buyer Bid · ${lot.lotCode}`,
    body: `${order.buyerBusinessName} bid ₹${price.toLocaleString('en-IN')}/Qtl for ${qty} Qtl ${lot.crop}.`,
    targetScreen: lot.groupKind === 'registered_fpo' ? 'fpo' : 'collective',
  });

  return order;
}

export async function listBuyerOrders(buyerUid: string): Promise<MarketplaceOrder[]> {
  const db = requireDb();
  const q = query(collection(db, 'marketplaceOrders'), where('buyerUid', '==', buyerUid));
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => d.data() as MarketplaceOrder)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function listManagerOrders(managerUid: string): Promise<MarketplaceOrder[]> {
  const db = requireDb();
  const q = query(collection(db, 'marketplaceOrders'), where('managerUid', '==', managerUid));
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => d.data() as MarketplaceOrder)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function advanceMarketplaceOrder(
  order: MarketplaceOrder,
  nextStatus: MarketplaceOrderStatus,
  actor: UserProfile,
  dispatchNote = ''
): Promise<void> {
  if (!actor.uid) throw new Error('Sign in required.');
  const db = requireDb();
  const ts = nowIso();

  await updateDoc(doc(db, 'marketplaceOrders', order.id), {
    status: nextStatus,
    dispatchNote: dispatchNote || order.dispatchNote || '',
    updatedAt: ts,
  });

  if (
    nextStatus === 'accepted_escrow' ||
    nextStatus === 'in_transit' ||
    nextStatus === 'delivered' ||
    nextStatus === 'rejected'
  ) {
    await syncOrderFromCollectiveBid({
      marketplaceOrder: order,
      actor,
      marketLocation: order.groupName,
      action: nextStatus,
      note: dispatchNote,
    }).catch((err) => console.warn('Unified collective order sync skipped:', err));
  }

  if (actor.uid === order.managerUid) {
    const lotStatusMap: Partial<Record<MarketplaceOrderStatus, FirestoreCollectiveLot['status']>> = {
      accepted_escrow: 'locked',
      in_transit: 'dispatched',
      settled: 'settled',
    };
    const nextLotStatus = lotStatusMap[nextStatus];
    if (nextLotStatus) {
      await updateDoc(doc(db, 'collectiveLots', order.lotId), {
        status: nextLotStatus,
        updatedAt: ts,
      });

      const contribStatusMap: Partial<Record<MarketplaceOrderStatus, LotContribution['status']>> = {
        accepted_escrow: 'pooled_locked',
        in_transit: 'dispatched',
        settled: 'settled',
      };
      const nextContribStatus = contribStatusMap[nextStatus];
      if (nextContribStatus) {
        const snap = await getDocs(
          query(
            collection(db, 'lotContributions'),
            where('lotId', '==', order.lotId),
            where('managerUid', '==', actor.uid)
          )
        );
        await Promise.all(
          snap.docs.map(async (d) => {
            const c = d.data() as LotContribution;
            if (['approved', 'pooled_locked', 'dispatched'].includes(c.status)) {
              await updateDoc(d.ref, { status: nextContribStatus, updatedAt: ts });
              await sendNotification({
                recipientUid: c.farmerUid,
                actorUid: actor.uid!,
                category: 'pool',
                title: `Lot ${order.lotCode} · ${nextStatus.replace('_', ' ')}`,
                body: `Order ${order.orderCode} with ${order.buyerBusinessName} moved to ${nextStatus.replace('_', ' ')}.`,
                targetScreen: 'collective',
              });
            }
          })
        );
      }
    }
  }

  const actionType =
    nextStatus === 'accepted_escrow'
      ? 'order_accepted'
      : nextStatus === 'in_transit'
        ? 'order_dispatched'
        : 'order_delivered';

  await logActivity({
    groupId: order.groupId,
    actorUid: actor.uid,
    actorName: actor.name,
    actionType,
    summary: `Order ${order.orderCode} (${order.lotCode}) updated to ${nextStatus.replace('_', ' ')}.`,
  });

  await sendNotification({
    recipientUid: actor.uid === order.buyerUid ? order.managerUid : order.buyerUid,
    actorUid: actor.uid,
    category: 'buyer',
    title: `Order ${order.orderCode} Updated`,
    body: `Status changed to ${nextStatus.replace('_', ' ')}.`,
    targetScreen: actor.uid === order.buyerUid ? 'fpo' : 'buyer',
  });
}

export async function listGroupActivity(groupId: string): Promise<GroupActivityItem[]> {
  const db = requireDb();
  const q = query(collection(db, 'groupActivity'), where('groupId', '==', groupId));
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => d.data() as GroupActivityItem)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function listUserNotifications(uid: string): Promise<FirestoreUserNotification[]> {
  const db = requireDb();
  const q = query(collection(db, 'userNotifications'), where('recipientUid', '==', uid));
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => d.data() as FirestoreUserNotification)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function markFirestoreNotificationRead(id: string): Promise<void> {
  const db = requireDb();
  await updateDoc(doc(db, 'userNotifications', id), { read: true });
}
