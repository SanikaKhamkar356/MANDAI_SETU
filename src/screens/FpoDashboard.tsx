import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Clock,
  FlaskConical,
  History,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Send,
  TrendingUp,
  Truck,
  Users,
  XCircle,
} from 'lucide-react';
import { ComparisonBarChart } from '../components/charts/Charts';
import { Badge, Card, DemoBanner, Modal, StatCard } from '../components/ui/Primitives';
import { EmptyState } from '../components/ui/StateFeedback';
import { useApp } from '../context/AppContext';
import {
  advanceMarketplaceOrder,
  createCollectiveGroup,
  createCollectiveLot,
  listCollectiveGroups,
  listCollectiveLots,
  listGroupActivity,
  listGroupContributions,
  listGroupMembers,
  listManagerOrders,
  publishCollectiveLot,
  reviewLotContribution,
  reviewMembershipRequest,
} from '../services/collectiveService';
import type {
  CollectiveGroup,
  FirestoreCollectiveLot,
  GroupActivityItem,
  GroupMember,
  LotContribution,
  MarketplaceOrder,
} from '../types/mandisetu';

export function FpoDashboard() {
  const { t, language, profile, fpoPools, pushToast, navigate } = useApp();

  const [loading, setLoading] = useState(true);
  const [myFpoGroup, setMyFpoGroup] = useState<CollectiveGroup | null>(null);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [realLots, setRealLots] = useState<FirestoreCollectiveLot[]>([]);
  const [contributions, setContributions] = useState<LotContribution[]>([]);
  const [orders, setOrders] = useState<MarketplaceOrder[]>([]);
  const [activities, setActivities] = useState<GroupActivityItem[]>([]);

  // Modals
  const [createLotOpen, setCreateLotOpen] = useState(false);
  const [initFpoOpen, setInitFpoOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Init FPO form
  const [fpoNameInput, setFpoNameInput] = useState(
    profile.organizationName || profile.fpoName || 'Registered FPO'
  );
  const [fpoRegInput, setFpoRegInput] = useState(
    profile.fpoRegistrationNumber || 'FPO-MH-2026-001'
  );

  // Create Lot form
  const [lotCrop, setLotCrop] = useState('Onion');
  const [lotVariety, setLotVariety] = useState('Red');
  const [lotGrade, setLotGrade] = useState<'A' | 'B' | 'C'>('A');
  const [targetQtl, setTargetQtl] = useState('250');
  const [targetPrice, setTargetPrice] = useState('2890');
  const [harvestWindow, setHarvestWindow] = useState('Ready within 7 days');
  const [publishNow, setPublishNow] = useState(true);

  const loadFpoWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      const groups = await listCollectiveGroups();
      const mine =
        groups.find((g) => !g.isSample && profile.uid && g.managerUid === profile.uid) ?? null;
      setMyFpoGroup(mine);

      if (mine && profile.uid) {
        const [memList, lotList, contribList, ordList, actList] = await Promise.all([
          listGroupMembers(mine.id),
          listCollectiveLots(mine.id),
          listGroupContributions(mine.id, profile.uid),
          listManagerOrders(profile.uid),
          listGroupActivity(mine.id),
        ]);
        setMembers(memList);
        setRealLots(lotList);
        setContributions(contribList);
        setOrders(ordList);
        setActivities(actList);
      } else {
        setMembers([]);
        setRealLots([]);
        setContributions([]);
        setOrders([]);
        setActivities([]);
      }
    } catch (err) {
      pushToast(
        'Could not load FPO workspace',
        err instanceof Error ? err.message : 'Check Firestore connection',
        'warning'
      );
    } finally {
      setLoading(false);
    }
  }, [profile.uid, pushToast]);

  useEffect(() => {
    loadFpoWorkspace();
  }, [loadFpoWorkspace]);

  const handleInitFpo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await createCollectiveGroup(
        {
          name: fpoNameInput,
          village: profile.village,
          district: profile.district,
          state: profile.state,
          primaryCrops: profile.primaryCrops,
          registrationNumber: fpoRegInput,
        },
        profile
      );
      setInitFpoOpen(false);
      pushToast('Registered FPO Initialized', `${fpoNameInput} is now live for farmer search.`);
      await loadFpoWorkspace();
    } catch (err) {
      pushToast('Initialization Failed', err instanceof Error ? err.message : 'Error', 'warning');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateLot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!myFpoGroup) return;
    setSubmitting(true);
    try {
      await createCollectiveLot(
        {
          crop: lotCrop,
          variety: lotVariety,
          grade: lotGrade,
          targetQtl: Number(targetQtl) || 200,
          targetPricePerQtl: Number(targetPrice) || 2800,
          harvestWindow,
          publishImmediately: publishNow,
        },
        myFpoGroup,
        profile
      );
      setCreateLotOpen(false);
      pushToast('FPO Selling Lot Created', `${lotCrop} · Target ${targetQtl} Qtl`);
      await loadFpoWorkspace();
    } catch (err) {
      pushToast('Lot Creation Failed', err instanceof Error ? err.message : 'Error', 'warning');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReviewMembership = async (uid: string, decision: 'approved' | 'rejected') => {
    if (!myFpoGroup) return;
    try {
      await reviewMembershipRequest(myFpoGroup, uid, decision, profile);
      pushToast(`Member ${decision}`, undefined, decision === 'approved' ? 'success' : 'info');
      await loadFpoWorkspace();
    } catch (err) {
      pushToast('Review Failed', err instanceof Error ? err.message : 'Error', 'warning');
    }
  };

  const handleReviewContribution = async (
    contrib: LotContribution,
    decision: 'approved' | 'rejected'
  ) => {
    try {
      await reviewLotContribution(contrib, decision, profile);
      pushToast(`Contribution ${decision}`, `${contrib.farmerName} · ${contrib.quantityQtl} Qtl`);
      await loadFpoWorkspace();
    } catch (err) {
      pushToast('Approval Failed', err instanceof Error ? err.message : 'Error', 'warning');
    }
  };

  const handlePublish = async (lot: FirestoreCollectiveLot) => {
    try {
      await publishCollectiveLot(lot, profile);
      pushToast('Published to Buyer Marketplace', `${lot.lotCode} is now open for Buyer bids.`);
      await loadFpoWorkspace();
    } catch (err) {
      pushToast('Publish Failed', err instanceof Error ? err.message : 'Error', 'warning');
    }
  };

  const handleOrderAction = async (
    order: MarketplaceOrder,
    nextStatus: MarketplaceOrder['status']
  ) => {
    try {
      await advanceMarketplaceOrder(order, nextStatus, profile);
      pushToast('Order Updated', `${order.orderCode} → ${nextStatus.replace('_', ' ')}`);
      await loadFpoWorkspace();
    } catch (err) {
      pushToast('Order Error', err instanceof Error ? err.message : 'Error', 'warning');
    }
  };

  const approvedMemberCount = useMemo(
    () => members.filter((m) => m.status === 'approved').length,
    [members]
  );
  const pendingMemberCount = useMemo(
    () => members.filter((m) => m.status === 'pending').length,
    [members]
  );
  const totalPooledRealQtl = useMemo(
    () => realLots.reduce((sum, l) => sum + l.collectedQtl, 0),
    [realLots]
  );

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#0B3B24]">{t.fpo.title}</h1>
            <Badge tone="emerald">
              <Building2 className="h-3 w-3" /> REGISTERED FPO CONSOLE
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-[#4A6355] mt-0.5">{t.fpo.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('orders')}
            className="min-h-[40px] px-3 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-xs font-bold text-amber-950 cursor-pointer"
          >
            Orders &amp; Receipts
          </button>
          <button
            type="button"
            onClick={() => navigate('marketplace')}
            className="min-h-[40px] px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-xs font-bold text-[#0B3B24] cursor-pointer"
          >
            Buyer Demands
          </button>
          <button
            type="button"
            onClick={loadFpoWorkspace}
            disabled={loading}
            className="min-h-[40px] px-3 rounded-xl border border-[#CFC9B8] bg-white text-xs font-bold text-[#0B3B24] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          {myFpoGroup ? (
            <button
              type="button"
              onClick={() => setCreateLotOpen(true)}
              className="min-h-[42px] px-4 rounded-xl bg-[#0B3B24] hover:bg-[#14532D] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Create Selling Lot</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setInitFpoOpen(true)}
              className="min-h-[42px] px-4 rounded-xl bg-[#0B3B24] hover:bg-[#14532D] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Building2 className="h-4 w-4" />
              <span>Activate My FPO Directory Listing</span>
            </button>
          )}
        </div>
      </div>

      {/* Live FPO KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Live Pooled Volume"
          value={`${totalPooledRealQtl} Qtl`}
          trend={`${realLots.length} live lots`}
          sublabel={myFpoGroup ? `Combined supply ${myFpoGroup.combinedAvailableQtl} Qtl` : 'Activate FPO'}
          icon={<Layers className="h-4 w-4" />}
          tone="forest"
        />
        <StatCard
          label="Approved Members"
          value={`${approvedMemberCount}`}
          trend={pendingMemberCount > 0 ? `${pendingMemberCount} pending` : undefined}
          sublabel={myFpoGroup?.district || profile.district}
          icon={<Users className="h-4 w-4" />}
        />
        <StatCard
          label="Pending Contributions"
          value={`${contributions.filter((c) => c.status === 'pending_approval').length}`}
          sublabel={`${contributions.length} total submissions`}
          icon={<TrendingUp className="h-4 w-4" />}
        />
        <StatCard
          label="Buyer Orders"
          value={`${orders.length}`}
          sublabel="Live escrow & dispatch"
          icon={<Truck className="h-4 w-4" />}
          tone="amber"
        />
      </div>

      {/* Setup Banner if FPO hasn't activated directory listing yet */}
      {!loading && !myFpoGroup && (
        <Card className="border-emerald-300 bg-emerald-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-[#0B3B24]">
              Publish Your Registered FPO to Farmers
            </h2>
            <p className="text-xs text-[#354E40] mt-0.5">
              Activate your FPO listing in Firestore so farmers can search your FPO, request membership, and contribute produce to your selling lots.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInitFpoOpen(true)}
            className="min-h-[42px] px-4 rounded-xl bg-[#0B3B24] text-white text-xs font-bold shrink-0 cursor-pointer"
          >
            Activate FPO Listing
          </button>
        </Card>
      )}

      {/* Real Firestore Lots & Member / Contribution Approvals */}
      {myFpoGroup && (
        <>
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base sm:text-lg font-extrabold text-[#0B3B24]">
                My Registered FPO Lots ({myFpoGroup.name})
              </h2>
              <Badge tone="emerald">ID: {myFpoGroup.registrationNumber}</Badge>
            </div>

            {realLots.length === 0 ? (
              <EmptyState
                title="No collective selling lots created yet"
                description="Create your first selling lot to set a target quantity and start pooling farmer produce."
                actionLabel="Create Selling Lot"
                onAction={() => setCreateLotOpen(true)}
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {realLots.map((lot) => {
                  const pct = Math.min(
                    100,
                    Math.round((lot.collectedQtl / Math.max(1, lot.targetQtl)) * 100)
                  );
                  return (
                    <Card key={lot.id} padding="p-4" className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-extrabold text-[#0B3B24] bg-[#EFECE4] px-2 py-0.5 rounded-md">
                          {lot.lotCode}
                        </span>
                        <div className="flex items-center gap-1">
                          {lot.publishedToBuyers && <Badge tone="emerald">Published</Badge>}
                          <Badge tone="forest">{lot.status}</Badge>
                        </div>
                      </div>

                      <div>
                        <h3 className="text-sm font-extrabold text-[#11241A]">
                          {lot.crop} · {lot.variety} (Grade {lot.grade})
                        </h3>
                        <p className="text-xs text-[#4A6355]">
                          {lot.participatingFarmersCount} participating farmers · {lot.harvestWindow}
                        </p>
                      </div>

                      <div className="space-y-1">
                        <div className="flex justify-between text-xs font-bold tabular-nums">
                          <span>
                            {lot.collectedQtl} / {lot.targetQtl} Qtl
                          </span>
                          <span className="text-emerald-700">{pct}%</span>
                        </div>
                        <div className="h-2.5 rounded-full bg-[#EFECE4] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#0B3B24] to-[#10B981]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-[#F0ECE2] text-xs">
                        <span className="font-extrabold text-emerald-800">
                          Target ₹{lot.targetPricePerQtl.toLocaleString('en-IN')}/Qtl
                        </span>
                        {!lot.publishedToBuyers && (
                          <button
                            type="button"
                            onClick={() => handlePublish(lot)}
                            className="min-h-[32px] px-2.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Send className="h-3 w-3" /> Publish
                          </button>
                        )}
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </section>

          {/* Approval Queues: Memberships + Contributions */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <Card className="lg:col-span-6 space-y-3">
              <h2 className="text-base font-extrabold text-[#0B3B24]">
                Membership Requests &amp; Roster ({members.length})
              </h2>
              {members.length === 0 ? (
                <p className="text-xs text-[#5A7264]">No farmer membership requests yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {members.map((m) => (
                    <div
                      key={m.uid}
                      className="rounded-xl border border-[#EAE5D7] bg-[#FAF9F5] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="font-extrabold text-[#11241A]">
                          {m.name} ({m.roleInGroup})
                        </div>
                        <div className="text-[#4A6355]">
                          {m.village}, {m.district} · {m.availableQtl ?? 0} Qtl {m.primaryCrop || ''}
                        </div>
                      </div>
                      {m.status === 'pending' ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleReviewMembership(m.uid, 'approved')}
                            className="min-h-[34px] px-3 rounded-lg bg-[#0B3B24] text-white text-[11px] font-bold cursor-pointer"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReviewMembership(m.uid, 'rejected')}
                            className="min-h-[34px] px-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-bold cursor-pointer"
                          >
                            Reject
                          </button>
                        </div>
                      ) : (
                        <Badge tone={m.status === 'approved' ? 'emerald' : 'rose'}>
                          {m.status}
                        </Badge>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="lg:col-span-6 space-y-3">
              <h2 className="text-base font-extrabold text-[#0B3B24]">
                Farmer Contributions Approval ({contributions.length})
              </h2>
              {contributions.length === 0 ? (
                <p className="text-xs text-[#5A7264]">No produce contributions submitted yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {contributions.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-xl border border-[#EAE5D7] bg-[#FAF9F5] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="font-extrabold text-[#11241A]">
                          {c.farmerName} ({c.farmerVillage}) · {c.quantityQtl} Qtl {c.crop}
                        </div>
                        <div className="text-[#4A6355]">
                          {c.lotCode} · {c.variety} · Grade {c.grade} · ₹{c.expectedPricePerQtl}/Qtl
                        </div>
                      </div>
                      {c.status === 'pending_approval' ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleReviewContribution(c, 'approved')}
                            className="min-h-[34px] px-3 rounded-lg bg-[#0B3B24] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReviewContribution(c, 'rejected')}
                            className="min-h-[34px] px-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <XCircle className="h-3.5 w-3.5" /> Reject
                          </button>
                        </div>
                      ) : (
                        <Badge tone={c.status === 'rejected' ? 'rose' : 'emerald'}>
                          {c.status.replace('_', ' ')}
                        </Badge>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          {/* Live Buyer Orders & Activity History */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <Card className="lg:col-span-7 space-y-3">
              <h2 className="text-base font-extrabold text-[#0B3B24]">
                Buyer Bids &amp; Order Tracking ({orders.length})
              </h2>
              {orders.length === 0 ? (
                <p className="text-xs text-[#5A7264]">
                  Publish a collective selling lot to receive escrow bids from verified buyers.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {orders.map((ord) => (
                    <div
                      key={ord.id}
                      className="rounded-xl border border-[#EAE5D7] bg-[#FAF9F5] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="font-extrabold text-[#11241A]">
                          {ord.orderCode} · {ord.buyerBusinessName}
                        </div>
                        <div className="text-[#4A6355]">
                          {ord.lotCode} · {ord.quantityQtl} Qtl {ord.crop} @ ₹
                          {ord.bidPricePerQtl.toLocaleString('en-IN')}/Qtl (₹
                          {ord.totalAmount.toLocaleString('en-IN')})
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Badge tone="forest">{ord.status.replace('_', ' ')}</Badge>
                        {ord.status === 'bid_placed' && (
                          <button
                            type="button"
                            onClick={() => handleOrderAction(ord, 'accepted_escrow')}
                            className="min-h-[34px] px-3 rounded-lg bg-[#0B3B24] text-white text-[11px] font-bold cursor-pointer"
                          >
                            Accept Bid
                          </button>
                        )}
                        {ord.status === 'accepted_escrow' && (
                          <button
                            type="button"
                            onClick={() => handleOrderAction(ord, 'in_transit')}
                            className="min-h-[34px] px-3 rounded-lg bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                          >
                            Mark Dispatched
                          </button>
                        )}
                        {ord.status === 'delivered' && (
                          <button
                            type="button"
                            onClick={() => handleOrderAction(ord, 'settled')}
                            className="min-h-[34px] px-3 rounded-lg bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                          >
                            Mark Settled
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="lg:col-span-5 space-y-3">
              <h2 className="text-base font-extrabold text-[#0B3B24] flex items-center gap-1.5">
                <History className="h-4 w-4 text-emerald-700" />
                <span>FPO Activity History</span>
              </h2>
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {activities.map((act) => (
                  <div
                    key={act.id}
                    className="rounded-xl border border-[#EAE5D7] bg-white p-2.5 text-[11px] space-y-0.5"
                  >
                    <div className="font-semibold text-[#11241A]">{act.summary}</div>
                    <div className="text-[10px] text-[#5A7264]">
                      {new Date(act.createdAt).toLocaleString('en-IN')}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </>
      )}

      {/* Clearly Separated Sample FPO Showcase */}
      <div className="pt-2 space-y-3">
        <DemoBanner />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <Card className="lg:col-span-7 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-[#0B3B24]">
                Sample FPO Pools (Showcase Only)
              </h2>
              <Badge tone="demo">
                <FlaskConical className="h-3 w-3" /> SAMPLE SHOWCASE
              </Badge>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {fpoPools.map((pool) => (
                <div
                  key={pool.id}
                  className="rounded-xl border border-[#EAE5D7] bg-[#FAF9F5] p-3 space-y-1.5 text-xs"
                >
                  <div className="font-extrabold text-[#0B3B24]">{pool.code}</div>
                  <div className="font-bold text-[#11241A]">{pool.title}</div>
                  <div className="text-[#4A6355]">
                    {pool.collectedQtl}/{pool.targetQtl} Qtl · ₹
                    {pool.targetPricePerQtl.toLocaleString('en-IN')}/Qtl
                  </div>
                  <div className="text-[10px] text-[#5A7264] flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {pool.closingInDays === 0 ? 'Closed' : `${pool.closingInDays}d left`}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-[#0B3B24]">{t.fpo.poolChart}</h2>
              <Badge tone="demo">{t.demoBadge}</Badge>
            </div>
            <ComparisonBarChart
              primaryLabel="Collected Qtl"
              secondaryLabel="Target Pool Qtl"
              data={fpoPools.map((p) => ({
                label: `${p.code} (${p.cropName[language]})`,
                primary: p.collectedQtl,
                secondary: p.targetQtl,
                unit: 'Qtl',
              }))}
            />
          </Card>
        </div>
      </div>

      {/* Modal: Activate FPO Directory Listing */}
      <Modal
        open={initFpoOpen}
        onClose={() => setInitFpoOpen(false)}
        title="Activate Registered FPO Listing"
        subtitle="Make your FPO searchable by farmers in MANDISETU."
      >
        <form onSubmit={handleInitFpo} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-[#11241A] mb-1">
              FPO Organization Name *
            </label>
            <input
              type="text"
              required
              value={fpoNameInput}
              onChange={(e) => setFpoNameInput(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#11241A] mb-1">
              FPO Registration / SFAC / CIN ID *
            </label>
            <input
              type="text"
              required
              value={fpoRegInput}
              onChange={(e) => setFpoRegInput(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold uppercase"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[46px] rounded-xl bg-[#0B3B24] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Activate FPO Listing</span>
          </button>
        </form>
      </Modal>

      {/* Modal: Create Collective Lot */}
      <Modal
        open={createLotOpen}
        onClose={() => setCreateLotOpen(false)}
        title="Launch New FPO Collective Lot"
      >
        <form onSubmit={handleCreateLot} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">Commodity</label>
              <select
                value={lotCrop}
                onChange={(e) => setLotCrop(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
              >
                <option>Onion</option>
                <option>Soybean</option>
                <option>Tomato</option>
                <option>Potato</option>
                <option>Cotton</option>
                <option>Wheat</option>
                <option>Tur (Arhar)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">Variety</label>
              <input
                type="text"
                required
                value={lotVariety}
                onChange={(e) => setLotVariety(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">Grade</label>
              <select
                value={lotGrade}
                onChange={(e) => setLotGrade(e.target.value as 'A' | 'B' | 'C')}
                className="w-full min-h-[42px] px-2.5 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
              >
                <option value="A">Grade A</option>
                <option value="B">Grade B</option>
                <option value="C">Grade C</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">Target Qtl</label>
              <input
                type="number"
                value={targetQtl}
                onChange={(e) => setTargetQtl(e.target.value)}
                className="w-full min-h-[42px] px-2.5 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">Target ₹/Qtl</label>
              <input
                type="number"
                value={targetPrice}
                onChange={(e) => setTargetPrice(e.target.value)}
                className="w-full min-h-[42px] px-2.5 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#11241A] mb-1">Harvest Window</label>
            <input
              type="text"
              value={harvestWindow}
              onChange={(e) => setHarvestWindow(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-[#354E40] cursor-pointer">
            <input
              type="checkbox"
              checked={publishNow}
              onChange={(e) => setPublishNow(e.target.checked)}
              className="accent-[#0B3B24]"
            />
            <span>Publish immediately to Verified Buyer Marketplace</span>
          </label>
          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[46px] rounded-xl bg-[#0B3B24] text-white text-sm font-bold cursor-pointer"
          >
            Create Collective Lot
          </button>
        </form>
      </Modal>
    </div>
  );
}
