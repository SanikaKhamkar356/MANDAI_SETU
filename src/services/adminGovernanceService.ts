import {
  collection,
  doc,
  getDocs,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { getFirebaseServices } from '../lib/firebase';
import type {
  AccountModerationStatus,
  AdminAuditLogEntry,
  AdminOverviewStats,
  BuyerVerificationRequest,
  CollectiveGroup,
  ComplaintCategory,
  ComplaintStatus,
  FirestoreCollectiveLot,
  PlatformComplaint,
  PurchaseRequirement,
  UnifiedOrder,
  UnifiedOrderStatus,
  UserProfile,
} from '../types/mandisetu';

const API_BASE = (import.meta.env.VITE_MARKET_API_BASE_URL || '').replace(/\/$/, '');

export interface AdminOverviewResponse {
  ok: boolean;
  admin: { uid: string; email: string; name: string };
  stats: AdminOverviewStats;
  users: UserProfile[];
  buyerVerifications: BuyerVerificationRequest[];
  groups: CollectiveGroup[];
  lots: FirestoreCollectiveLot[];
  purchaseRequirements: PurchaseRequirement[];
  orders: UnifiedOrder[];
  complaints: PlatformComplaint[];
  auditLogs: AdminAuditLogEntry[];
}

async function getBearerHeaders(): Promise<Record<string, string>> {
  const services = getFirebaseServices();
  const currentUser = services?.auth.currentUser;
  if (!currentUser) {
    throw new Error('Sign in required to access Admin backend endpoints.');
  }
  const token = await currentUser.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

async function callAdminApi<T>(
  path: string,
  options: { method?: 'GET' | 'POST'; body?: unknown } = {}
): Promise<T> {
  const headers = await getBearerHeaders();
  const res = await fetch(`${API_BASE}${path}`, {
    method: options.method || 'GET',
    headers,
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || data.message || `Admin API error (${res.status})`);
  }
  return data as T;
}

export async function fetchAdminOverview(): Promise<AdminOverviewResponse> {
  return callAdminApi<AdminOverviewResponse>('/api/admin/overview', { method: 'GET' });
}

export async function moderateUserAccount(params: {
  targetUid: string;
  accountStatus: AccountModerationStatus;
  moderationNote: string;
}): Promise<{ ok: boolean; auditEntry: AdminAuditLogEntry }> {
  return callAdminApi('/api/admin/users/moderate', {
    method: 'POST',
    body: params,
  });
}

export async function reviewBuyerKycViaBackend(params: {
  buyerUid: string;
  decision: 'verified' | 'rejected';
  adminNote: string;
}): Promise<{ ok: boolean; auditEntry: AdminAuditLogEntry }> {
  return callAdminApi('/api/admin/kyc/review', {
    method: 'POST',
    body: params,
  });
}

export async function moderateListingViaBackend(params: {
  targetType: 'purchaseRequirement' | 'collectiveLot' | 'collectiveGroup';
  targetId: string;
  action: 'close' | 'reopen' | 'flag' | 'verify';
  reason: string;
}): Promise<{ ok: boolean; auditEntry: AdminAuditLogEntry }> {
  return callAdminApi('/api/admin/listings/moderate', {
    method: 'POST',
    body: params,
  });
}

export async function resolveComplaintViaBackend(params: {
  complaintId: string;
  status: Exclude<ComplaintStatus, 'open'>;
  resolutionNote: string;
}): Promise<{ ok: boolean; auditEntry: AdminAuditLogEntry }> {
  return callAdminApi('/api/admin/complaints/resolve', {
    method: 'POST',
    body: params,
  });
}

export async function moderateOrderDisputeViaBackend(params: {
  orderId: string;
  nextStatus: UnifiedOrderStatus;
  resolutionNote: string;
}): Promise<{ ok: boolean; auditEntry: AdminAuditLogEntry }> {
  return callAdminApi('/api/admin/orders/moderate', {
    method: 'POST',
    body: params,
  });
}

// ==================================================
// User Complaint Submission & Tracking (Firestore)
// ==================================================

export async function submitPlatformComplaint(
  user: UserProfile,
  input: {
    category: ComplaintCategory;
    subject: string;
    description: string;
    targetEntityType?: PlatformComplaint['targetEntityType'];
    targetEntityId?: string;
  }
): Promise<PlatformComplaint> {
  const services = getFirebaseServices();
  if (!services || !user.uid) {
    throw new Error('Sign in with Firebase required to file a complaint.');
  }
  if (!input.subject.trim() || !input.description.trim()) {
    throw new Error('Subject and complaint description are required.');
  }

  const ref = doc(collection(services.db, 'complaints'));
  const ts = new Date().toISOString();
  const ticketCode = `MS-CMP-${new Date().getFullYear()}-${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}`;

  const complaint: PlatformComplaint = {
    id: ref.id,
    ticketCode,
    reporterUid: user.uid,
    reporterName: user.businessName || user.organizationName || user.name,
    reporterRole: user.role,
    category: input.category,
    subject: input.subject.trim(),
    description: input.description.trim(),
    ...(input.targetEntityType ? { targetEntityType: input.targetEntityType } : {}),
    ...(input.targetEntityId ? { targetEntityId: input.targetEntityId } : {}),
    status: 'open',
    createdAt: ts,
    updatedAt: ts,
  };

  await setDoc(ref, complaint);
  return complaint;
}

export async function listMyComplaints(uid: string): Promise<PlatformComplaint[]> {
  const services = getFirebaseServices();
  if (!services || !uid) return [];
  const snap = await getDocs(
    query(collection(services.db, 'complaints'), where('reporterUid', '==', uid))
  );
  return snap.docs
    .map((d) => d.data() as PlatformComplaint)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function downloadPlatformReportCsv(
  stats: AdminOverviewStats,
  orders: UnifiedOrder[],
  complaints: PlatformComplaint[]
): void {
  const escapeCsv = (val: unknown) => {
    const s = String(val ?? '');
    return `"${s.replace(/"/g, '""')}"`;
  };

  const lines: string[] = [
    'MANDISETU PLATFORM GOVERNANCE REPORT',
    `Generated At,${escapeCsv(new Date().toISOString())}`,
    '',
    'SECTION,METRIC,VALUE',
    `Users,Total Registered,${stats.totalUsers}`,
    `Users,Farmers,${stats.farmersCount}`,
    `Users,Buyers,${stats.buyersCount}`,
    `Users,Verified Buyers,${stats.verifiedBuyersCount}`,
    `Users,FPOs,${stats.fposCount}`,
    `Users,Suspended Accounts,${stats.suspendedUsersCount}`,
    `KYC,Pending Buyer KYC,${stats.pendingKycCount}`,
    `Marketplace,Collective Groups,${stats.collectiveGroupsCount}`,
    `Marketplace,Collective Lots,${stats.collectiveLotsCount}`,
    `Marketplace,Open Buyer Requirements,${stats.openRequirementsCount}`,
    `Orders,Total Orders,${stats.totalOrdersCount}`,
    `Orders,Active Orders,${stats.activeOrdersCount}`,
    `Orders,Verified Completed Orders,${stats.completedOrdersCount}`,
    `Orders,Disputed Orders,${stats.disputedOrdersCount}`,
    `Orders,Completed Trade Value (INR),${stats.totalCompletedTradeValue}`,
    `Complaints,Open / Under Review,${stats.openComplaintsCount}`,
    '',
    'ORDER CODE,SOURCE,CROP,QTY (QTL),AGREED RATE,TOTAL (INR),SELLER,BUYER,STATUS,UPDATED AT',
    ...orders.map((o) =>
      [
        o.orderCode,
        o.sourceType,
        o.crop,
        o.quantityQtl,
        o.agreedPricePerQtl || o.expectedPricePerQtl || 0,
        o.totalAmount || 0,
        o.sellerName,
        o.buyerBusinessName || o.buyerName || '-',
        o.status,
        o.updatedAt,
      ]
        .map(escapeCsv)
        .join(',')
    ),
    '',
    'TICKET CODE,REPORTER,ROLE,CATEGORY,SUBJECT,STATUS,UPDATED AT',
    ...complaints.map((c) =>
      [
        c.ticketCode,
        c.reporterName,
        c.reporterRole,
        c.category,
        c.subject,
        c.status,
        c.updatedAt,
      ]
        .map(escapeCsv)
        .join(',')
    ),
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `mandisetu-admin-report-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
