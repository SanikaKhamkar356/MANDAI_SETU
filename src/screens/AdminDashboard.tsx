import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BadgeCheck,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Download,
  FileWarning,
  Flag,
  History,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { ComparisonBarChart } from '../components/charts/Charts';
import { Badge, Card, DemoBanner, StatCard } from '../components/ui/Primitives';
import { useApp } from '../context/AppContext';
import { INITIAL_REGIONAL_ALERTS } from '../data/demoData';
import {
  downloadPlatformReportCsv,
  fetchAdminOverview,
  moderateListingViaBackend,
  moderateOrderDisputeViaBackend,
  moderateUserAccount,
  resolveComplaintViaBackend,
  reviewBuyerKycViaBackend,
  type AdminOverviewResponse,
} from '../services/adminGovernanceService';
import type {
  AccountModerationStatus,
  ComplaintStatus,
  UnifiedOrderStatus,
  UserRole,
} from '../types/mandisetu';

type AdminTab = 'accounts' | 'kyc' | 'listings' | 'orders' | 'complaints' | 'reports';

const PAGE_SIZE = 6;

export function AdminDashboard() {
  const { t, profile, adminVerifications, updateVerificationStatus, pushToast } = useApp();

  const [tab, setTab] = useState<AdminTab>('accounts');
  const [loading, setLoading] = useState(true);
  const [backendError, setBackendError] = useState('');
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Filters & Pagination
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [accountStatusFilter, setAccountStatusFilter] = useState<'all' | AccountModerationStatus>('all');
  const [kycFilter, setKycFilter] = useState<'all' | 'pending' | 'verified' | 'rejected'>('all');
  const [listingKindFilter, setListingKindFilter] = useState<'all' | 'requirements' | 'lots' | 'groups'>('all');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | 'disputed' | 'active' | 'completed' | 'cancelled'>('all');
  const [complaintFilter, setComplaintFilter] = useState<'all' | ComplaintStatus>('all');
  const [page, setPage] = useState(1);

  // Action Reason Modal
  const [actionModal, setActionModal] = useState<{
    title: string;
    subtitle: string;
    confirmLabel: string;
    tone: 'forest' | 'rose' | 'amber';
    defaultNote: string;
    onConfirm: (note: string) => Promise<void>;
  } | null>(null);
  const [modalNote, setModalNote] = useState('');

  const loadGovernanceData = useCallback(async () => {
    setLoading(true);
    setBackendError('');
    try {
      const data = await fetchAdminOverview();
      setOverview(data);
    } catch (err) {
      setBackendError(
        err instanceof Error
          ? err.message
          : 'Backend Admin authorization required to load governance ledger.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGovernanceData();
  }, [loadGovernanceData]);

  useEffect(() => {
    setPage(1);
  }, [tab, search, roleFilter, accountStatusFilter, kycFilter, listingKindFilter, orderStatusFilter, complaintFilter]);

  const paginate = <T,>(items: T[]): { slice: T[]; totalPages: number } => {
    const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * PAGE_SIZE;
    return { slice: items.slice(start, start + PAGE_SIZE), totalPages };
  };

  const openModerationModal = (cfg: {
    title: string;
    subtitle: string;
    confirmLabel: string;
    tone: 'forest' | 'rose' | 'amber';
    defaultNote: string;
    onConfirm: (note: string) => Promise<void>;
  }) => {
    setModalNote(cfg.defaultNote);
    setActionModal(cfg);
  };

  const submitActionModal = async () => {
    if (!actionModal) return;
    setBusyId('modal');
    try {
      await actionModal.onConfirm(modalNote.trim());
      setActionModal(null);
      await loadGovernanceData();
    } catch (err) {
      pushToast('Moderation Error', err instanceof Error ? err.message : 'Action failed.', 'warning');
    } finally {
      setBusyId(null);
    }
  };

  const q = search.trim().toLowerCase();

  const filteredUsers = useMemo(() => {
    const list = overview?.users || [];
    return list.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      const st = (u.accountStatus || 'active') as AccountModerationStatus;
      if (accountStatusFilter !== 'all' && st !== accountStatusFilter) return false;
      if (q) {
        const hay = `${u.name} ${u.email || ''} ${u.businessName || ''} ${u.organizationName || ''} ${u.district} ${u.state}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [overview?.users, roleFilter, accountStatusFilter, q]);

  const filteredKyc = useMemo(() => {
    const list = overview?.buyerVerifications || [];
    return list.filter((k) => {
      if (kycFilter !== 'all' && k.status !== kycFilter) return false;
      if (q) {
        const hay = `${k.businessName} ${k.contactName} ${k.gstNumber} ${k.apmcLicenseNumber} ${k.district}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [overview?.buyerVerifications, kycFilter, q]);

  const combinedListings = useMemo(() => {
    const reqs = (overview?.purchaseRequirements || []).map((r) => ({
      kind: 'requirements' as const,
      targetType: 'purchaseRequirement' as const,
      id: r.id,
      code: r.reqCode,
      title: `${r.commodity} (${r.variety}, Gr ${r.grade})`,
      owner: r.buyerBusinessName,
      location: r.deliveryLocation,
      qty: `${r.requiredQuantityQtl} Qtl @ Rs ${r.targetPricePerQtl}/Qtl`,
      status: r.status,
    }));
    const lots = (overview?.lots || []).map((l) => ({
      kind: 'lots' as const,
      targetType: 'collectiveLot' as const,
      id: l.id,
      code: l.lotCode,
      title: `${l.crop} (${l.variety}, Gr ${l.grade})`,
      owner: l.groupName,
      location: `${l.collectedQtl}/${l.targetQtl} Qtl Pooled`,
      qty: `Min Rs ${(l.targetPricePerQtl || 0).toLocaleString('en-IN')}/Qtl`,
      status: l.status,
    }));
    const groups = (overview?.groups || []).map((g) => ({
      kind: 'groups' as const,
      targetType: 'collectiveGroup' as const,
      id: g.id,
      code: g.registrationNumber || g.kind,
      title: `${g.name} (${g.kind === 'registered_fpo' ? 'Registered FPO' : 'Farmer Group'})`,
      owner: g.managerName,
      location: `${g.district}, ${g.state}`,
      qty: `${g.memberCount} members · ${g.combinedAvailableQtl} Qtl`,
      status: g.isVerified ? 'verified' : 'unverified',
    }));

    return [...reqs, ...lots, ...groups].filter((item) => {
      if (listingKindFilter !== 'all' && item.kind !== listingKindFilter) return false;
      if (q) {
        const hay = `${item.code} ${item.title} ${item.owner} ${item.location}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [overview?.purchaseRequirements, overview?.lots, overview?.groups, listingKindFilter, q]);

  const filteredOrders = useMemo(() => {
    const list = overview?.orders || [];
    return list.filter((o) => {
      if (orderStatusFilter === 'disputed' && o.status !== 'disputed') return false;
      if (orderStatusFilter === 'completed' && o.status !== 'transaction_completed') return false;
      if (orderStatusFilter === 'cancelled' && o.status !== 'cancelled') return false;
      if (
        orderStatusFilter === 'active' &&
        ['transaction_completed', 'cancelled', 'disputed'].includes(o.status)
      ) {
        return false;
      }
      if (q) {
        const hay = `${o.orderCode} ${o.crop} ${o.sellerName} ${o.buyerBusinessName || ''} ${o.marketOrDeliveryLocation}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [overview?.orders, orderStatusFilter, q]);

  const filteredComplaints = useMemo(() => {
    const list = overview?.complaints || [];
    return list.filter((c) => {
      if (complaintFilter !== 'all' && c.status !== complaintFilter) return false;
      if (q) {
        const hay = `${c.ticketCode} ${c.subject} ${c.reporterName} ${c.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [overview?.complaints, complaintFilter, q]);

  const filteredAuditLogs = useMemo(() => {
    const list = overview?.auditLogs || [];
    if (!q) return list;
    return list.filter((a) =>
      `${a.summary} ${a.actorName} ${a.actionType} ${a.targetCollection} ${a.reason || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [overview?.auditLogs, q]);

  const stats = overview?.stats;

  const PaginationBar = ({ totalItems, totalPages }: { totalItems: number; totalPages: number }) => (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#EAE5D7] text-xs text-[#4A6355]">
      <span>
        Showing {totalItems === 0 ? 0 : (page - 1) * PAGE_SIZE + 1}–
        {Math.min(page * PAGE_SIZE, totalItems)} of {totalItems} records
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          className="min-h-[34px] px-2.5 rounded-lg border border-[#CFC9B8] bg-white disabled:opacity-40 inline-flex items-center gap-1 font-semibold cursor-pointer"
        >
          <ChevronLeft className="h-3.5 w-3.5" /> Prev
        </button>
        <span className="px-2 font-bold text-[#0B3B24]">
          {page} / {totalPages}
        </span>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          className="min-h-[34px] px-2.5 rounded-lg border border-[#CFC9B8] bg-white disabled:opacity-40 inline-flex items-center gap-1 font-semibold cursor-pointer"
        >
          Next <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#0B3B24]">{t.admin.title}</h1>
            <Badge tone="forest">
              <ShieldCheck className="h-3 w-3" /> BACKEND-VERIFIED ADMIN
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-[#4A6355] mt-0.5">{t.admin.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {overview && (
            <button
              type="button"
              onClick={() =>
                downloadPlatformReportCsv(overview.stats, overview.orders, overview.complaints)
              }
              className="min-h-[40px] px-3.5 rounded-xl bg-[#0B3B24] hover:bg-[#14532D] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export Platform Report</span>
            </button>
          )}
          <button
            type="button"
            onClick={loadGovernanceData}
            disabled={loading}
            className="min-h-[40px] px-3 rounded-xl border border-[#CFC9B8] bg-white text-xs font-bold text-[#0B3B24] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Ledger</span>
          </button>
        </div>
      </div>

      {backendError && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs sm:text-sm text-rose-900 flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-rose-700 shrink-0" />
          <span>{backendError}</span>
        </div>
      )}

      {/* Live Governance Statistics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Platform Accounts"
          value={stats ? `${stats.totalUsers}` : '--'}
          trend={stats ? `${stats.farmersCount} Farmers · ${stats.fposCount} FPOs` : undefined}
          sublabel={stats ? `${stats.suspendedUsersCount} suspended` : 'Loading...'}
          icon={<Users className="h-4 w-4" />}
          tone="forest"
        />
        <StatCard
          label="Buyers & Pending KYC"
          value={stats ? `${stats.verifiedBuyersCount} / ${stats.buyersCount}` : '--'}
          trend={stats ? `${stats.pendingKycCount} KYC pending` : undefined}
          sublabel="Verified buyers active"
          icon={<BadgeCheck className="h-4 w-4" />}
        />
        <StatCard
          label="Orders & Trade Value"
          value={stats ? `${stats.totalOrdersCount}` : '--'}
          trend={
            stats
              ? `Rs ${stats.totalCompletedTradeValue.toLocaleString('en-IN')} completed`
              : undefined
          }
          sublabel={stats ? `${stats.activeOrdersCount} active · ${stats.disputedOrdersCount} disputed` : ''}
          icon={<ClipboardList className="h-4 w-4" />}
        />
        <StatCard
          label="Moderation & Complaints"
          value={stats ? `${stats.openComplaintsCount + stats.disputedOrdersCount}` : '--'}
          sublabel={
            stats
              ? `${stats.openComplaintsCount} complaints · ${stats.collectiveLotsCount} FPO lots`
              : 'Requires Admin review'
          }
          icon={<FileWarning className="h-4 w-4" />}
          tone="amber"
        />
      </div>

      {/* Navigation Tabs + Search */}
      <Card padding="p-4" className="space-y-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['accounts', `Accounts (${overview?.users.length ?? 0})`, <Users key="u" className="h-3.5 w-3.5" />],
              ['kyc', `Buyer KYC (${overview?.buyerVerifications.length ?? 0})`, <BadgeCheck key="k" className="h-3.5 w-3.5" />],
              ['listings', `Listings & FPO Lots (${combinedListings.length})`, <ShoppingBag key="l" className="h-3.5 w-3.5" />],
              ['orders', `Orders & Requests (${overview?.orders.length ?? 0})`, <ClipboardList key="o" className="h-3.5 w-3.5" />],
              ['complaints', `Complaints (${overview?.complaints.length ?? 0})`, <FileWarning key="c" className="h-3.5 w-3.5" />],
              ['reports', `Reports & Audit Logs (${overview?.auditLogs.length ?? 0})`, <History key="r" className="h-3.5 w-3.5" />],
            ] as [AdminTab, string, React.ReactNode][]
          ).map(([id, label, icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
                tab === id
                  ? 'bg-[#0B3B24] text-white'
                  : 'bg-[#FAF9F5] border border-[#EAE5D7] text-[#354E40] hover:bg-emerald-50'
              }`}
            >
              {icon}
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="relative w-full sm:w-80">
            <Search className="h-4 w-4 text-[#5A7264] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, Order ID, crop, GSTIN, district..."
              className="w-full min-h-[38px] pl-9 pr-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-medium"
            />
          </div>

          {tab === 'accounts' && (
            <div className="flex flex-wrap gap-2">
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole)}
                className="min-h-[38px] px-3 rounded-xl border border-[#CFC9B8] bg-white text-xs font-bold"
              >
                <option value="all">All Roles</option>
                <option value="farmer">Farmers</option>
                <option value="buyer">Buyers</option>
                <option value="fpo">FPO Managers</option>
                <option value="admin">Admins</option>
              </select>
              <select
                value={accountStatusFilter}
                onChange={(e) =>
                  setAccountStatusFilter(e.target.value as 'all' | AccountModerationStatus)
                }
                className="min-h-[38px] px-3 rounded-xl border border-[#CFC9B8] bg-white text-xs font-bold"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active</option>
                <option value="flagged">Flagged</option>
                <option value="suspended">Suspended</option>
              </select>
            </div>
          )}

          {tab === 'kyc' && (
            <select
              value={kycFilter}
              onChange={(e) =>
                setKycFilter(e.target.value as 'all' | 'pending' | 'verified' | 'rejected')
              }
              className="min-h-[38px] px-3 rounded-xl border border-[#CFC9B8] bg-white text-xs font-bold"
            >
              <option value="all">All KYC Statuses</option>
              <option value="pending">Pending Review</option>
              <option value="verified">Verified</option>
              <option value="rejected">Rejected</option>
            </select>
          )}

          {tab === 'listings' && (
            <select
              value={listingKindFilter}
              onChange={(e) =>
                setListingKindFilter(
                  e.target.value as 'all' | 'requirements' | 'lots' | 'groups'
                )
              }
              className="min-h-[38px] px-3 rounded-xl border border-[#CFC9B8] bg-white text-xs font-bold"
            >
              <option value="all">All Listings &amp; FPOs</option>
              <option value="requirements">Buyer Purchase Requirements</option>
              <option value="lots">Collective Selling Lots</option>
              <option value="groups">Collective Groups &amp; FPOs</option>
            </select>
          )}

          {tab === 'orders' && (
            <select
              value={orderStatusFilter}
              onChange={(e) =>
                setOrderStatusFilter(
                  e.target.value as 'all' | 'disputed' | 'active' | 'completed' | 'cancelled'
                )
              }
              className="min-h-[38px] px-3 rounded-xl border border-[#CFC9B8] bg-white text-xs font-bold"
            >
              <option value="all">All Orders</option>
              <option value="disputed">Disputed</option>
              <option value="active">Active In-Progress</option>
              <option value="completed">Transaction Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          )}

          {tab === 'complaints' && (
            <select
              value={complaintFilter}
              onChange={(e) => setComplaintFilter(e.target.value as 'all' | ComplaintStatus)}
              className="min-h-[38px] px-3 rounded-xl border border-[#CFC9B8] bg-white text-xs font-bold"
            >
              <option value="all">All Tickets</option>
              <option value="open">Open</option>
              <option value="under_review">Under Review</option>
              <option value="resolved">Resolved</option>
              <option value="dismissed">Dismissed</option>
            </select>
          )}
        </div>
      </Card>

      {/* TAB 1: ACCOUNTS (Farmers, Buyers, FPOs) */}
      {tab === 'accounts' && (
        <Card className="space-y-3">
          <h2 className="text-base font-extrabold text-[#0B3B24]">
            Account Directory &amp; Moderation ({filteredUsers.length})
          </h2>
          {loading && !overview ? (
            <div className="h-28 rounded-xl skeleton-shimmer" />
          ) : filteredUsers.length === 0 ? (
            <p className="text-xs text-[#5A7264]">No accounts match the current search/filter.</p>
          ) : (
            (() => {
              const { slice, totalPages } = paginate(filteredUsers);
              return (
                <>
                  <div className="space-y-2.5">
                    {slice.map((u) => {
                      const acctStatus = (u.accountStatus || 'active') as AccountModerationStatus;
                      const uid = u.uid || '';
                      return (
                        <div
                          key={uid}
                          className="rounded-xl border border-[#EAE5D7] bg-[#FAF9F5] p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-extrabold text-[#11241A]">{u.name}</span>
                              <Badge tone={u.role === 'admin' ? 'forest' : 'neutral'}>
                                {u.role.toUpperCase()}
                              </Badge>
                              <Badge
                                tone={
                                  acctStatus === 'suspended'
                                    ? 'rose'
                                    : acctStatus === 'flagged'
                                      ? 'amber'
                                      : 'emerald'
                                }
                              >
                                {acctStatus.toUpperCase()}
                              </Badge>
                              {u.verificationStatus && (
                                <Badge tone={u.verificationStatus === 'verified' ? 'emerald' : 'neutral'}>
                                  {u.verificationStatus}
                                </Badge>
                              )}
                            </div>
                            <p className="text-[#4A6355]">
                              {u.businessName || u.organizationName || u.fpoName || 'Farmer Account'} ·{' '}
                              {u.district}, {u.state}
                            </p>
                            {u.moderationNote && (
                              <p className="text-[11px] font-semibold text-amber-800">
                                Moderation Note: {u.moderationNote}
                              </p>
                            )}
                          </div>

                          {uid !== profile.uid && (
                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              {acctStatus !== 'active' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openModerationModal({
                                      title: `Reactivate Account: ${u.name}`,
                                      subtitle: 'Restore full active platform access for this user.',
                                      confirmLabel: 'Reactivate Account',
                                      tone: 'forest',
                                      defaultNote: 'Account compliance verified; reactivated by Admin.',
                                      onConfirm: async (note) => {
                                        await moderateUserAccount({
                                          targetUid: uid,
                                          accountStatus: 'active',
                                          moderationNote: note,
                                        });
                                        pushToast('Account Reactivated', `${u.name} restored to active.`);
                                      },
                                    })
                                  }
                                  className="min-h-[36px] px-3 rounded-xl bg-emerald-700 text-white font-bold cursor-pointer"
                                >
                                  Reactivate
                                </button>
                              )}
                              {acctStatus !== 'flagged' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openModerationModal({
                                      title: `Flag Account: ${u.name}`,
                                      subtitle: 'Mark this account under compliance observation.',
                                      confirmLabel: 'Flag Account',
                                      tone: 'amber',
                                      defaultNote: 'Flagged for KYC / listing quality review.',
                                      onConfirm: async (note) => {
                                        await moderateUserAccount({
                                          targetUid: uid,
                                          accountStatus: 'flagged',
                                          moderationNote: note,
                                        });
                                        pushToast('Account Flagged', `${u.name} marked for review.`, 'info');
                                      },
                                    })
                                  }
                                  className="min-h-[36px] px-3 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 font-bold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Flag className="h-3.5 w-3.5" /> Flag
                                </button>
                              )}
                              {acctStatus !== 'suspended' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openModerationModal({
                                      title: `Suspend Account: ${u.name}`,
                                      subtitle: 'Suspends account privileges and revokes active buyer verification badge.',
                                      confirmLabel: 'Suspend Account',
                                      tone: 'rose',
                                      defaultNote: 'Suspended due to policy / verification violation.',
                                      onConfirm: async (note) => {
                                        await moderateUserAccount({
                                          targetUid: uid,
                                          accountStatus: 'suspended',
                                          moderationNote: note,
                                        });
                                        pushToast('Account Suspended', `${u.name} has been suspended.`, 'warning');
                                      },
                                    })
                                  }
                                  className="min-h-[36px] px-3 rounded-xl border border-rose-300 bg-rose-50 text-rose-800 font-bold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <XCircle className="h-3.5 w-3.5" /> Suspend
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <PaginationBar totalItems={filteredUsers.length} totalPages={totalPages} />
                </>
              );
            })()
          )}
        </Card>
      )}

      {/* TAB 2: BUYER VERIFICATION QUEUE */}
      {tab === 'kyc' && (
        <Card className="space-y-3 border-emerald-300">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-[#0B3B24] flex items-center gap-2">
                <BadgeCheck className="h-4 w-4 text-emerald-700" />
                <span>Buyer Business Verification Queue ({filteredKyc.length})</span>
              </h2>
              <p className="text-xs text-[#4A6355]">
                Backend-authorized GSTIN &amp; APMC verification. Approved buyers unlock verified badges and purchase requirement publishing.
              </p>
            </div>
            <Badge tone="emerald">BACKEND ENFORCED</Badge>
          </div>

          {filteredKyc.length === 0 ? (
            <p className="text-xs text-[#5A7264]">No Buyer KYC requests match this filter.</p>
          ) : (
            (() => {
              const { slice, totalPages } = paginate(filteredKyc);
              return (
                <>
                  <div className="space-y-2.5">
                    {slice.map((req) => (
                      <div
                        key={req.buyerUid}
                        className="rounded-xl border border-[#EAE5D7] bg-[#FAF9F5] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                      >
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-extrabold text-[#11241A]">
                              {req.businessName}
                            </span>
                            <Badge
                              tone={
                                req.status === 'verified'
                                  ? 'emerald'
                                  : req.status === 'rejected'
                                    ? 'rose'
                                    : 'amber'
                              }
                            >
                              {req.status}
                            </Badge>
                          </div>
                          <p className="text-[#4A6355]">
                            Contact: <strong>{req.contactName}</strong> · {req.district}, {req.state}
                          </p>
                          <p className="text-[#354E40] font-semibold">
                            GSTIN: {req.gstNumber} · APMC: {req.apmcLicenseNumber} · Doc:{' '}
                            {req.verificationDocName}
                          </p>
                          {req.adminNote && (
                            <p className="text-[11px] text-[#5A7264]">Note: {req.adminNote}</p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {req.status !== 'verified' && (
                            <button
                              type="button"
                              disabled={busyId === req.buyerUid}
                              onClick={() =>
                                openModerationModal({
                                  title: `Approve Buyer KYC: ${req.businessName}`,
                                  subtitle: 'Grants Verified Buyer badge and purchase requirement access.',
                                  confirmLabel: 'Approve Verified Badge',
                                  tone: 'forest',
                                  defaultNote: 'GSTIN & APMC license validated by Admin.',
                                  onConfirm: async (note) => {
                                    await reviewBuyerKycViaBackend({
                                      buyerUid: req.buyerUid,
                                      decision: 'verified',
                                      adminNote: note,
                                    });
                                    pushToast('Buyer Approved', `${req.businessName} verified.`);
                                  },
                                })
                              }
                              className="min-h-[38px] px-3.5 rounded-xl bg-[#0B3B24] hover:bg-[#14532D] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                            </button>
                          )}
                          {req.status !== 'rejected' && (
                            <button
                              type="button"
                              disabled={busyId === req.buyerUid}
                              onClick={() =>
                                openModerationModal({
                                  title: `Reject Buyer KYC: ${req.businessName}`,
                                  subtitle: 'Revoke or decline verification badge with explanation.',
                                  confirmLabel: 'Reject KYC',
                                  tone: 'rose',
                                  defaultNote: 'APMC license / GSTIN document could not be verified.',
                                  onConfirm: async (note) => {
                                    await reviewBuyerKycViaBackend({
                                      buyerUid: req.buyerUid,
                                      decision: 'rejected',
                                      adminNote: note,
                                    });
                                    pushToast('KYC Rejected', `${req.businessName} rejected.`, 'warning');
                                  },
                                })
                              }
                              className="min-h-[38px] px-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <XCircle className="h-3.5 w-3.5" /> Reject
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                  <PaginationBar totalItems={filteredKyc.length} totalPages={totalPages} />
                </>
              );
            })()
          )}
        </Card>
      )}

      {/* TAB 3: CROP LISTINGS, COLLECTIVE LOTS & FPO GROUPS */}
      {tab === 'listings' && (
        <Card className="space-y-3">
          <h2 className="text-base font-extrabold text-[#0B3B24]">
            Crop Listings, Collective Lots &amp; FPO Governance ({combinedListings.length})
          </h2>
          {combinedListings.length === 0 ? (
            <p className="text-xs text-[#5A7264]">No crop listings or collective lots match your filter.</p>
          ) : (
            (() => {
              const { slice, totalPages } = paginate(combinedListings);
              return (
                <>
                  <div className="space-y-2.5">
                    {slice.map((item) => (
                      <div
                        key={`${item.targetType}-${item.id}`}
                        className="rounded-xl border border-[#EAE5D7] bg-[#FAF9F5] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                      >
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold text-emerald-800">{item.code}</span>
                            <span className="text-sm font-extrabold text-[#11241A]">{item.title}</span>
                            <Badge tone="neutral">{item.kind.toUpperCase()}</Badge>
                            <Badge tone={item.status === 'closed' ? 'rose' : 'emerald'}>
                              {item.status}
                            </Badge>
                          </div>
                          <p className="text-[#4A6355]">
                            Owner/FPO: <strong>{item.owner}</strong> · {item.location} · {item.qty}
                          </p>
                        </div>

                        <div className="flex flex-wrap gap-2 shrink-0">
                          {item.targetType === 'collectiveGroup' ? (
                            <button
                              type="button"
                              onClick={() =>
                                openModerationModal({
                                  title: `${item.status === 'verified' ? 'Flag' : 'Verify'} Group: ${item.title}`,
                                  subtitle: 'Update FPO / Collective Group verification status.',
                                  confirmLabel: item.status === 'verified' ? 'Flag Group' : 'Mark Verified',
                                  tone: item.status === 'verified' ? 'amber' : 'forest',
                                  defaultNote:
                                    item.status === 'verified'
                                      ? 'Flagged for registration document audit.'
                                      : 'FPO registration validated by Admin.',
                                  onConfirm: async (note) => {
                                    await moderateListingViaBackend({
                                      targetType: item.targetType,
                                      targetId: item.id,
                                      action: item.status === 'verified' ? 'flag' : 'verify',
                                      reason: note,
                                    });
                                    pushToast('Group Updated', `${item.code} moderation applied.`);
                                  },
                                })
                              }
                              className="min-h-[36px] px-3 rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-900 font-bold cursor-pointer"
                            >
                              {item.status === 'verified' ? 'Flag Group' : 'Verify FPO/Group'}
                            </button>
                          ) : item.status !== 'closed' ? (
                            <button
                              type="button"
                              onClick={() =>
                                openModerationModal({
                                  title: `Close Listing: ${item.code}`,
                                  subtitle: 'Removes listing from open discovery with an auditable reason.',
                                  confirmLabel: 'Close Listing',
                                  tone: 'rose',
                                  defaultNote: 'Closed by Admin due to duplicate or stale pricing.',
                                  onConfirm: async (note) => {
                                    await moderateListingViaBackend({
                                      targetType: item.targetType,
                                      targetId: item.id,
                                      action: 'close',
                                      reason: note,
                                    });
                                    pushToast('Listing Closed', `${item.code} closed.`, 'info');
                                  },
                                })
                              }
                              className="min-h-[36px] px-3 rounded-xl border border-rose-300 bg-rose-50 text-rose-800 font-bold cursor-pointer"
                            >
                              Close Listing
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                openModerationModal({
                                  title: `Reopen Listing: ${item.code}`,
                                  subtitle: 'Restores listing back to active market visibility.',
                                  confirmLabel: 'Reopen Listing',
                                  tone: 'forest',
                                  defaultNote: 'Reopened by Admin after review.',
                                  onConfirm: async (note) => {
                                    await moderateListingViaBackend({
                                      targetType: item.targetType,
                                      targetId: item.id,
                                      action: 'reopen',
                                      reason: note,
                                    });
                                    pushToast('Listing Reopened', `${item.code} active.`);
                                  },
                                })
                              }
                              className="min-h-[36px] px-3 rounded-xl bg-emerald-700 text-white font-bold cursor-pointer"
                            >
                              Reopen
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                  <PaginationBar totalItems={combinedListings.length} totalPages={totalPages} />
                </>
              );
            })()
          )}
        </Card>
      )}

      {/* TAB 4: ORDERS & SELLING REQUESTS */}
      {tab === 'orders' && (
        <Card className="space-y-3">
          <h2 className="text-base font-extrabold text-[#0B3B24]">
            Platform Orders &amp; Dispute Moderation ({filteredOrders.length})
          </h2>
          {filteredOrders.length === 0 ? (
            <p className="text-xs text-[#5A7264]">No orders match the current filter.</p>
          ) : (
            (() => {
              const { slice, totalPages } = paginate(filteredOrders);
              return (
                <>
                  <div className="space-y-2.5">
                    {slice.map((ord) => (
                      <div
                        key={ord.id}
                        className="rounded-xl border border-[#EAE5D7] bg-[#FAF9F5] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                      >
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold text-emerald-800">
                              {ord.orderCode}
                            </span>
                            <span className="text-sm font-extrabold text-[#11241A]">
                              {ord.crop} ({ord.variety}, Grade {ord.grade})
                            </span>
                            <Badge
                              tone={
                                ord.status === 'transaction_completed'
                                  ? 'emerald'
                                  : ord.status === 'disputed'
                                    ? 'rose'
                                    : ord.status === 'cancelled'
                                      ? 'neutral'
                                      : 'amber'
                              }
                            >
                              {ord.status.replace(/_/g, ' ')}
                            </Badge>
                          </div>
                          <p className="text-[#4A6355]">
                            Seller: <strong>{ord.sellerName}</strong> → Buyer:{' '}
                            <strong>{ord.buyerBusinessName || ord.buyerName || 'Open Request'}</strong>{' '}
                            · {ord.quantityQtl} Qtl · Rs{' '}
                            {(ord.totalAmount || 0).toLocaleString('en-IN')}
                          </p>
                          {ord.dispute && (
                            <p className="text-rose-800 font-semibold">
                              Dispute: {ord.dispute.reason} ({ord.dispute.resolutionStatus})
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-2 shrink-0">
                          {ord.status === 'disputed' && (
                            <button
                              type="button"
                              onClick={() =>
                                openModerationModal({
                                  title: `Resolve Order Dispute: ${ord.orderCode}`,
                                  subtitle: `Current status: Disputed. Resolve and restore to ${ord.previousStatusBeforeDispute || 'offer_accepted'}.`,
                                  confirmLabel: 'Resolve & Restore Order',
                                  tone: 'forest',
                                  defaultNote: 'Mediated between buyer and seller; pickup/delivery schedule confirmed.',
                                  onConfirm: async (note) => {
                                    await moderateOrderDisputeViaBackend({
                                      orderId: ord.id,
                                      nextStatus: (ord.previousStatusBeforeDispute ||
                                        'offer_accepted') as UnifiedOrderStatus,
                                      resolutionNote: note,
                                    });
                                    pushToast('Dispute Resolved', `${ord.orderCode} updated.`);
                                  },
                                })
                              }
                              className="min-h-[36px] px-3 rounded-xl bg-emerald-700 text-white font-bold cursor-pointer"
                            >
                              Resolve Dispute
                            </button>
                          )}
                          {ord.status !== 'cancelled' && ord.status !== 'transaction_completed' && (
                            <button
                              type="button"
                              onClick={() =>
                                openModerationModal({
                                  title: `Admin Cancel Order: ${ord.orderCode}`,
                                  subtitle: 'Force-cancel a stalled or non-compliant order with audit trail.',
                                  confirmLabel: 'Force Cancel Order',
                                  tone: 'rose',
                                  defaultNote: 'Cancelled by Admin due to non-fulfillment / buyer request.',
                                  onConfirm: async (note) => {
                                    await moderateOrderDisputeViaBackend({
                                      orderId: ord.id,
                                      nextStatus: 'cancelled',
                                      resolutionNote: note,
                                    });
                                    pushToast('Order Cancelled', `${ord.orderCode} cancelled.`, 'info');
                                  },
                                })
                              }
                              className="min-h-[36px] px-3 rounded-xl border border-rose-300 bg-rose-50 text-rose-800 font-bold cursor-pointer"
                            >
                              Moderate / Cancel
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                  <PaginationBar totalItems={filteredOrders.length} totalPages={totalPages} />
                </>
              );
            })()
          )}
        </Card>
      )}

      {/* TAB 5: COMPLAINTS & GRIEVANCES */}
      {tab === 'complaints' && (
        <Card className="space-y-3">
          <h2 className="text-base font-extrabold text-[#0B3B24]">
            Platform Complaints &amp; Moderation Tickets ({filteredComplaints.length})
          </h2>
          {filteredComplaints.length === 0 ? (
            <p className="text-xs text-[#5A7264]">
              No complaints filed matching the selected filter. Users can file complaints directly from Profile or Orders.
            </p>
          ) : (
            (() => {
              const { slice, totalPages } = paginate(filteredComplaints);
              return (
                <>
                  <div className="space-y-2.5">
                    {slice.map((cmp) => (
                      <div
                        key={cmp.id}
                        className="rounded-xl border border-[#EAE5D7] bg-[#FAF9F5] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold text-[#0B3B24]">
                              {cmp.ticketCode}
                            </span>
                            <span className="text-sm font-extrabold text-[#11241A]">{cmp.subject}</span>
                            <Badge
                              tone={
                                cmp.status === 'resolved'
                                  ? 'emerald'
                                  : cmp.status === 'dismissed'
                                    ? 'neutral'
                                    : cmp.status === 'under_review'
                                      ? 'amber'
                                      : 'rose'
                              }
                            >
                              {cmp.status.replace('_', ' ')}
                            </Badge>
                          </div>
                          <p className="text-[#4A6355]">
                            Reporter: <strong>{cmp.reporterName}</strong> ({cmp.reporterRole.toUpperCase()}) · Category: {cmp.category.replace(/_/g, ' ')}
                          </p>
                          <p className="text-[#11241A]">{cmp.description}</p>
                          {cmp.resolutionNote && (
                            <p className="text-emerald-800 font-semibold">
                              Admin Note: {cmp.resolutionNote}
                            </p>
                          )}
                        </div>

                        {cmp.status !== 'resolved' && cmp.status !== 'dismissed' && (
                          <div className="flex flex-wrap gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                openModerationModal({
                                  title: `Resolve Complaint: ${cmp.ticketCode}`,
                                  subtitle: 'Marks grievance resolved and notifies the reporter.',
                                  confirmLabel: 'Mark Resolved',
                                  tone: 'forest',
                                  defaultNote: 'Issue investigated and corrective action taken.',
                                  onConfirm: async (note) => {
                                    await resolveComplaintViaBackend({
                                      complaintId: cmp.id,
                                      status: 'resolved',
                                      resolutionNote: note,
                                    });
                                    pushToast('Complaint Resolved', `${cmp.ticketCode} closed.`);
                                  },
                                })
                              }
                              className="min-h-[36px] px-3 rounded-xl bg-emerald-700 text-white font-bold cursor-pointer"
                            >
                              Resolve
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                openModerationModal({
                                  title: `Dismiss Ticket: ${cmp.ticketCode}`,
                                  subtitle: 'Dismiss complaint with a clear explanation.',
                                  confirmLabel: 'Dismiss',
                                  tone: 'rose',
                                  defaultNote: 'Insufficient evidence / duplicate ticket.',
                                  onConfirm: async (note) => {
                                    await resolveComplaintViaBackend({
                                      complaintId: cmp.id,
                                      status: 'dismissed',
                                      resolutionNote: note,
                                    });
                                    pushToast('Complaint Dismissed', `${cmp.ticketCode} dismissed.`, 'info');
                                  },
                                })
                              }
                              className="min-h-[36px] px-3 rounded-xl border border-[#CFC9B8] bg-white text-[#354E40] font-bold cursor-pointer"
                            >
                              Dismiss
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                  <PaginationBar totalItems={filteredComplaints.length} totalPages={totalPages} />
                </>
              );
            })()
          )}
        </Card>
      )}

      {/* TAB 6: PLATFORM REPORTS & IMMUTABLE AUDIT LOGS */}
      {tab === 'reports' && (
        <div className="space-y-4">
          <Card className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-[#0B3B24] flex items-center gap-2">
                <History className="h-4 w-4 text-emerald-700" />
                <span>Immutable Admin Audit Logs ({filteredAuditLogs.length})</span>
              </h2>
              <Badge tone="forest">APPEND-ONLY LEDGER</Badge>
            </div>

            {filteredAuditLogs.length === 0 ? (
              <p className="text-xs text-[#5A7264]">
                No admin moderation actions recorded yet. Every account, KYC, listing, complaint, or dispute decision writes an immutable entry here.
              </p>
            ) : (
              (() => {
                const { slice, totalPages } = paginate(filteredAuditLogs);
                return (
                  <>
                    <div className="space-y-2">
                      {slice.map((log) => (
                        <div
                          key={log.id}
                          className="rounded-xl border border-[#EAE5D7] bg-[#FAF9F5] p-3 text-xs space-y-1"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge tone="neutral">{log.actionType.replace(/_/g, ' ')}</Badge>
                              <span className="font-bold text-[#11241A]">{log.summary}</span>
                            </div>
                            <span className="text-[11px] text-[#5A7264]">
                              {new Date(log.timestamp).toLocaleString('en-IN')}
                            </span>
                          </div>
                          {log.reason && <p className="text-[#354E40]">Reason: {log.reason}</p>}
                          <p className="text-[11px] text-[#5A7264]">
                            Admin: {log.actorName} ({log.actorEmail || log.actorUid}) · Target:{' '}
                            {log.targetCollection}/{log.targetId}
                          </p>
                        </div>
                      ))}
                    </div>
                    <PaginationBar totalItems={filteredAuditLogs.length} totalPages={totalPages} />
                  </>
                );
              })()
            )}
          </Card>

          {/* Regional Demo Telemetry & Benchmark Charts */}
          <DemoBanner />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <Card className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold text-[#0B3B24]">{t.admin.platformGrowth}</h2>
                <Badge tone="demo">{t.demoBadge}</Badge>
              </div>
              <ComparisonBarChart
                primaryLabel="Pooled Tonnage (Metric Tons)"
                secondaryLabel="Target Capacity (MT)"
                data={[
                  { label: 'September (Kharif Early)', primary: 420, secondary: 500, unit: 'MT' },
                  { label: 'October (Harvest Peak)', primary: 690, secondary: 750, unit: 'MT' },
                  { label: 'November (Pool Scale)', primary: 880, secondary: 950, unit: 'MT' },
                  { label: 'December (Projected)', primary: 1120, secondary: 1200, unit: 'MT' },
                ]}
              />
            </Card>

            <Card className="lg:col-span-5 space-y-3">
              <h2 className="text-base font-extrabold text-[#0B3B24]">{t.admin.regionalAlerts}</h2>
              <div className="space-y-2.5">
                {INITIAL_REGIONAL_ALERTS.map((alert) => (
                  <div
                    key={alert.id}
                    className={`rounded-xl border p-3 space-y-1 ${
                      alert.severity === 'high'
                        ? 'bg-amber-50/70 border-amber-200'
                        : 'bg-[#FAF9F5] border-[#EAE5D7]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#11241A] flex items-center gap-1.5">
                        <AlertTriangle
                          className={`h-3.5 w-3.5 ${
                            alert.severity === 'high' ? 'text-amber-700' : 'text-[#5A7264]'
                          }`}
                        />
                        {alert.mandi} · {alert.crop}
                      </span>
                      <Badge tone={alert.severity === 'high' ? 'amber' : 'neutral'}>
                        {alert.alertType.replace('_', ' ')}
                      </Badge>
                    </div>
                    <p className="text-xs text-[#354E40]">{alert.deltaText}</p>
                  </div>
                ))}
              </div>
              {/* Legacy sample verification widget preserved for offline showcase */}
              <div className="pt-2 border-t border-[#EAE5D7] space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-[#0B3B24]">
                  <span>Sample KYC Preview ({adminVerifications.length})</span>
                  <Badge tone="demo">{t.demoBadge}</Badge>
                </div>
                {adminVerifications.slice(0, 2).map((item) => (
                  <div
                    key={item.id}
                    className="rounded-lg border border-[#EAE5D7] bg-[#FAF9F5] p-2.5 flex items-center justify-between gap-2 text-[11px]"
                  >
                    <div>
                      <div className="font-bold text-[#11241A]">{item.entityName}</div>
                      <div className="text-[#5A7264]">{item.location}</div>
                    </div>
                    {item.status === 'pending' ? (
                      <button
                        type="button"
                        onClick={() => updateVerificationStatus(item.id, 'approved')}
                        className="px-2.5 py-1 rounded-lg bg-[#0B3B24] text-white font-bold cursor-pointer"
                      >
                        Approve
                      </button>
                    ) : (
                      <Badge tone="emerald">{item.status}</Badge>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* Moderation Reason Modal */}
      {actionModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#0B3B24]">{actionModal.title}</h3>
              <button
                type="button"
                onClick={() => setActionModal(null)}
                aria-label="Close modal"
                className="cursor-pointer"
              >
                <X className="h-5 w-5 text-stone-500" />
              </button>
            </div>
            <p className="text-xs text-[#4A6355]">{actionModal.subtitle}</p>
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">
                Audit Reason / Note *
              </label>
              <textarea
                rows={3}
                value={modalNote}
                onChange={(e) => setModalNote(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#CFC9B8] text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setActionModal(null)}
                className="min-h-[38px] px-4 rounded-xl border border-[#CFC9B8] text-xs font-bold text-[#354E40] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === 'modal' || modalNote.trim().length < 3}
                onClick={submitActionModal}
                className={`min-h-[38px] px-4 rounded-xl text-white text-xs font-bold disabled:opacity-50 cursor-pointer ${
                  actionModal.tone === 'rose'
                    ? 'bg-rose-700 hover:bg-rose-800'
                    : actionModal.tone === 'amber'
                      ? 'bg-amber-700 hover:bg-amber-800'
                      : 'bg-[#0B3B24] hover:bg-[#14532D]'
                }`}
              >
                {busyId === 'modal' ? 'Saving...' : actionModal.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Telemetry Footer */}
      <Card padding="p-3.5" className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4A6355]">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#0B3B24]">
          <Activity className="h-3.5 w-3.5 text-emerald-700" />
          Backend Admin Token Verification: Active
        </span>
        <span className="inline-flex items-center gap-1 font-semibold">
          <Building2 className="h-3.5 w-3.5 text-[#5A7264]" />
          MANDISETU Governance Console
        </span>
      </Card>
    </div>
  );
}
