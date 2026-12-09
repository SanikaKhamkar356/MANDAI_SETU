import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Clock,
  FlaskConical,
  History,
  Layers,
  Loader2,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sprout,
  Truck,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import { Badge, Card, Modal, StatCard } from '../components/ui/Primitives';
import { EmptyState } from '../components/ui/StateFeedback';
import { useApp } from '../context/AppContext';
import {
  SAMPLE_COLLECTIVE_GROUPS,
  SAMPLE_COLLECTIVE_LOTS,
} from '../data/sampleCollectiveData';
import {
  advanceMarketplaceOrder,
  createCollectiveGroup,
  createCollectiveLot,
  getMyGroupMemberships,
  listCollectiveGroups,
  listCollectiveLots,
  listFarmerContributions,
  listGroupActivity,
  listGroupContributions,
  listGroupMembers,
  listManagerOrders,
  publishCollectiveLot,
  requestJoinGroup,
  reviewLotContribution,
  reviewMembershipRequest,
  submitLotContribution,
} from '../services/collectiveService';
import type {
  CollectiveGroup,
  FirestoreCollectiveLot,
  GroupActivityItem,
  GroupMember,
  LotContribution,
  MarketplaceOrder,
} from '../types/mandisetu';

const CROP_OPTIONS = ['Onion', 'Tomato', 'Potato', 'Soybean', 'Cotton', 'Wheat', 'Tur (Arhar)', 'Gram (Chana)'];
const STATE_OPTIONS = ['Maharashtra', 'Madhya Pradesh', 'Karnataka', 'Gujarat', 'Punjab'];

export function CollectiveSellingScreen() {
  const { profile, pushToast } = useApp();

  const [loading, setLoading] = useState(true);
  const [realGroups, setRealGroups] = useState<CollectiveGroup[]>([]);
  const [memberships, setMemberships] = useState<Record<string, GroupMember>>({});
  const [allRealLots, setAllRealLots] = useState<FirestoreCollectiveLot[]>([]);
  const [myContributions, setMyContributions] = useState<LotContribution[]>([]);
  const [managerOrders, setManagerOrders] = useState<MarketplaceOrder[]>([]);

  // Search & Filter
  const [groupFilter, setGroupFilter] = useState<'all' | 'registered_fpo' | 'farmer_group' | 'sample'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Selected Group Workspace
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [groupMembers, setGroupMembers] = useState<GroupMember[]>([]);
  const [groupContributions, setGroupContributions] = useState<LotContribution[]>([]);
  const [groupActivity, setGroupActivity] = useState<GroupActivityItem[]>([]);
  const [detailsLoading, setDetailsLoading] = useState(false);

  // Modals
  const [createGroupOpen, setCreateGroupOpen] = useState(false);
  const [joinTargetGroup, setJoinTargetGroup] = useState<CollectiveGroup | null>(null);
  const [createLotOpen, setCreateLotOpen] = useState(false);
  const [submitContribLot, setSubmitContribLot] = useState<FirestoreCollectiveLot | null>(null);

  // Create Group form
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupVillage, setNewGroupVillage] = useState(profile.village || 'Niphad');
  const [newGroupDistrict, setNewGroupDistrict] = useState(profile.district || 'Nashik');
  const [newGroupState, setNewGroupState] = useState(profile.state || 'Maharashtra');
  const [newGroupCrops, setNewGroupCrops] = useState<string[]>(['Onion', 'Soybean']);
  const [newGroupInitialQtl, setNewGroupInitialQtl] = useState('25');

  // Join Group form
  const [joinQty, setJoinQty] = useState('20');
  const [joinCrop, setJoinCrop] = useState('Onion');

  // Create Lot form (for Group Manager)
  const [lotCrop, setLotCrop] = useState('Onion');
  const [lotVariety, setLotVariety] = useState('Red');
  const [lotGrade, setLotGrade] = useState<'A' | 'B' | 'C'>('A');
  const [lotTargetQtl, setLotTargetQtl] = useState('150');
  const [lotTargetPrice, setLotTargetPrice] = useState('2850');
  const [lotWindow, setLotWindow] = useState('Ready within 5 days');
  const [lotPublishNow, setLotPublishNow] = useState(true);

  // Submit Produce Contribution form
  const [contribVariety, setContribVariety] = useState('Red');
  const [contribGrade, setContribGrade] = useState<'A' | 'B' | 'C'>('A');
  const [contribQty, setContribQty] = useState('25');
  const [contribExpectedPrice, setContribExpectedPrice] = useState('2800');
  const [contribHarvestDate, setContribHarvestDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [submitting, setSubmitting] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [groups, lots, contribs, orders] = await Promise.all([
        listCollectiveGroups(),
        listCollectiveLots(),
        profile.uid ? listFarmerContributions(profile.uid) : Promise.resolve([]),
        profile.uid ? listManagerOrders(profile.uid) : Promise.resolve([]),
      ]);
      setRealGroups(groups);
      setAllRealLots(lots);
      setMyContributions(contribs);
      setManagerOrders(orders);

      if (profile.uid && groups.length > 0) {
        const memMap = await getMyGroupMemberships(profile.uid, groups);
        setMemberships(memMap);
      } else {
        setMemberships({});
      }

      if (!selectedGroupId && groups.length > 0) {
        setSelectedGroupId(groups[0].id);
      }
    } catch (err) {
      pushToast(
        'Could not load collective groups',
        err instanceof Error ? err.message : 'Check Firestore connection',
        'warning'
      );
    } finally {
      setLoading(false);
    }
  }, [profile.uid, pushToast, selectedGroupId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const combinedGroups = useMemo(
    () => [...realGroups, ...SAMPLE_COLLECTIVE_GROUPS],
    [realGroups]
  );

  const selectedGroup = useMemo(
    () => combinedGroups.find((g) => g.id === selectedGroupId) ?? null,
    [combinedGroups, selectedGroupId]
  );

  const loadSelectedGroupDetails = useCallback(async (group: CollectiveGroup | null) => {
    if (!group || group.isSample) {
      setGroupMembers([]);
      setGroupContributions([]);
      setGroupActivity([]);
      return;
    }
    setDetailsLoading(true);
    try {
      const isMgr = profile.uid && group.managerUid === profile.uid;
      const [members, contribs, acts] = await Promise.all([
        listGroupMembers(group.id),
        isMgr ? listGroupContributions(group.id, profile.uid) : Promise.resolve([]),
        listGroupActivity(group.id),
      ]);
      setGroupMembers(members);
      setGroupContributions(contribs);
      setGroupActivity(acts);
    } catch {
      setGroupMembers([]);
      setGroupContributions([]);
      setGroupActivity([]);
    } finally {
      setDetailsLoading(false);
    }
  }, [profile.uid]);

  useEffect(() => {
    loadSelectedGroupDetails(selectedGroup);
  }, [selectedGroup, loadSelectedGroupDetails]);

  const filteredGroups = useMemo(() => {
    return combinedGroups.filter((g) => {
      if (groupFilter === 'registered_fpo' && (g.isSample || g.kind !== 'registered_fpo')) return false;
      if (groupFilter === 'farmer_group' && (g.isSample || g.kind !== 'farmer_group')) return false;
      if (groupFilter === 'sample' && !g.isSample) return false;
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        g.name.toLowerCase().includes(q) ||
        g.district.toLowerCase().includes(q) ||
        g.village.toLowerCase().includes(q) ||
        g.primaryCrops.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [combinedGroups, groupFilter, searchQuery]);

  const selectedGroupLots = useMemo(() => {
    if (!selectedGroup) return [];
    if (selectedGroup.isSample) {
      return SAMPLE_COLLECTIVE_LOTS.filter((l) => l.groupId === selectedGroup.id);
    }
    return allRealLots.filter((l) => l.groupId === selectedGroup.id);
  }, [selectedGroup, allRealLots]);

  const myTotalContributedQtl = useMemo(
    () =>
      myContributions
        .filter((c) => c.status !== 'rejected')
        .reduce((sum, c) => sum + c.quantityQtl, 0),
    [myContributions]
  );

  const myApprovedContributedQtl = useMemo(
    () =>
      myContributions
        .filter((c) => ['approved', 'pooled_locked', 'dispatched', 'settled'].includes(c.status))
        .reduce((sum, c) => sum + c.quantityQtl, 0),
    [myContributions]
  );

  const approvedGroupCount = useMemo(
    () => Object.values(memberships).filter((m) => m.status === 'approved').length,
    [memberships]
  );

  const combinedSelectedGroupQtl = useMemo(() => {
    if (!selectedGroup) return 0;
    if (selectedGroup.isSample) return selectedGroup.combinedAvailableQtl;
    const memberSum = groupMembers
      .filter((m) => m.status === 'approved')
      .reduce((sum, m) => sum + (Number(m.availableQtl) || 0), 0);
    const contribSum = groupContributions
      .filter((c) => ['approved', 'pooled_locked', 'dispatched', 'settled'].includes(c.status))
      .reduce((sum, c) => sum + c.quantityQtl, 0);
    return Math.max(selectedGroup.combinedAvailableQtl, memberSum, contribSum);
  }, [selectedGroup, groupMembers, groupContributions]);

  const isSelectedManager = Boolean(
    selectedGroup && !selectedGroup.isSample && profile.uid && selectedGroup.managerUid === profile.uid
  );

  const mySelectedMembership = selectedGroup ? memberships[selectedGroup.id] : undefined;
  const canContributeToSelected = Boolean(
    selectedGroup &&
      !selectedGroup.isSample &&
      (isSelectedManager || mySelectedMembership?.status === 'approved')
  );

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;
    setSubmitting(true);
    try {
      const created = await createCollectiveGroup(
        {
          name: newGroupName,
          village: newGroupVillage,
          district: newGroupDistrict,
          state: newGroupState,
          primaryCrops: newGroupCrops,
          initialAvailableQtl: Number(newGroupInitialQtl) || 0,
        },
        profile
      );
      setCreateGroupOpen(false);
      setNewGroupName('');
      setSelectedGroupId(created.id);
      pushToast('Collective Group Created', `${created.name} is now active in Firestore.`);
      await loadAll();
    } catch (err) {
      pushToast('Creation Failed', err instanceof Error ? err.message : 'Error', 'warning');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinTargetGroup) return;
    setSubmitting(true);
    try {
      await requestJoinGroup(joinTargetGroup, profile, Number(joinQty) || 10, joinCrop);
      pushToast('Membership Request Sent', `Sent to ${joinTargetGroup.managerName} for approval.`);
      setJoinTargetGroup(null);
      await loadAll();
      await loadSelectedGroupDetails(joinTargetGroup);
    } catch (err) {
      pushToast('Request Blocked', err instanceof Error ? err.message : 'Error', 'warning');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReviewMember = async (memberUid: string, decision: 'approved' | 'rejected') => {
    if (!selectedGroup) return;
    try {
      await reviewMembershipRequest(selectedGroup, memberUid, decision, profile);
      pushToast(`Membership ${decision}`, undefined, decision === 'approved' ? 'success' : 'info');
      await loadAll();
      await loadSelectedGroupDetails(selectedGroup);
    } catch (err) {
      pushToast('Action Failed', err instanceof Error ? err.message : 'Error', 'warning');
    }
  };

  const handleCreateLot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGroup) return;
    setSubmitting(true);
    try {
      await createCollectiveLot(
        {
          crop: lotCrop,
          variety: lotVariety,
          grade: lotGrade,
          targetQtl: Number(lotTargetQtl) || 100,
          targetPricePerQtl: Number(lotTargetPrice) || 2800,
          harvestWindow: lotWindow,
          publishImmediately: lotPublishNow,
        },
        selectedGroup,
        profile
      );
      setCreateLotOpen(false);
      pushToast('Collective Lot Created', `${lotCrop} target ${lotTargetQtl} Qtl`);
      await loadAll();
      await loadSelectedGroupDetails(selectedGroup);
    } catch (err) {
      pushToast('Lot Creation Failed', err instanceof Error ? err.message : 'Error', 'warning');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePublishLot = async (lot: FirestoreCollectiveLot) => {
    try {
      await publishCollectiveLot(lot, profile);
      pushToast('Published to Buyer Marketplace', `${lot.lotCode} is now visible to Buyers.`);
      await loadAll();
      await loadSelectedGroupDetails(selectedGroup);
    } catch (err) {
      pushToast('Publish Failed', err instanceof Error ? err.message : 'Error', 'warning');
    }
  };

  const handleSubmitContribution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!submitContribLot) return;
    setSubmitting(true);
    try {
      await submitLotContribution(
        {
          variety: contribVariety,
          grade: contribGrade,
          quantityQtl: Number(contribQty) || 10,
          expectedPricePerQtl: Number(contribExpectedPrice) || submitContribLot.targetPricePerQtl,
          harvestDate: contribHarvestDate,
        },
        submitContribLot,
        profile
      );
      setSubmitContribLot(null);
      pushToast('Produce Submitted', `Pending approval from ${submitContribLot.groupName}.`);
      await loadAll();
      await loadSelectedGroupDetails(selectedGroup);
    } catch (err) {
      pushToast('Submission Blocked', err instanceof Error ? err.message : 'Error', 'warning');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReviewContribution = async (
    contrib: LotContribution,
    decision: 'approved' | 'rejected'
  ) => {
    try {
      await reviewLotContribution(contrib, decision, profile);
      pushToast(`Contribution ${decision}`, `${contrib.farmerName} · ${contrib.quantityQtl} Qtl`);
      await loadAll();
      await loadSelectedGroupDetails(selectedGroup);
    } catch (err) {
      pushToast('Review Failed', err instanceof Error ? err.message : 'Error', 'warning');
    }
  };

  const handleOrderAction = async (
    order: MarketplaceOrder,
    nextStatus: MarketplaceOrder['status']
  ) => {
    try {
      await advanceMarketplaceOrder(order, nextStatus, profile);
      pushToast('Order Updated', `${order.orderCode} → ${nextStatus.replace('_', ' ')}`);
      await loadAll();
      await loadSelectedGroupDetails(selectedGroup);
    } catch (err) {
      pushToast('Order Update Failed', err instanceof Error ? err.message : 'Error', 'warning');
    }
  };

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#0B3B24]">
              Collective Selling &amp; FPO Groups
            </h1>
            <Badge tone="emerald">FIRESTORE BACKED</Badge>
          </div>
          <p className="text-xs sm:text-sm text-[#4A6355] mt-0.5">
            Search registered FPOs, create farmer collective groups, contribute harvest lots, and track buyer orders.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadAll}
            disabled={loading}
            className="min-h-[40px] px-3 rounded-xl border border-[#CFC9B8] bg-white text-xs font-bold text-[#0B3B24] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => setCreateGroupOpen(true)}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#0B3B24] hover:bg-[#14532D] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Create Group</span>
          </button>
        </div>
      </div>

      {/* Farmer Collective Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="My Contributed Qty"
          value={`${myTotalContributedQtl} Qtl`}
          trend={`${myApprovedContributedQtl} Qtl approved`}
          sublabel={`${myContributions.length} lot submission(s)`}
          icon={<Sprout className="h-4 w-4" />}
          tone="forest"
        />
        <StatCard
          label="My Approved Groups"
          value={`${approvedGroupCount}`}
          sublabel={`${realGroups.length} real groups live`}
          icon={<Users className="h-4 w-4" />}
        />
        <StatCard
          label="Selected Group Supply"
          value={`${combinedSelectedGroupQtl} Qtl`}
          sublabel={selectedGroup ? selectedGroup.name.split(' (')[0] : 'Select a group'}
          icon={<Layers className="h-4 w-4" />}
        />
        <StatCard
          label="Real vs Sample Groups"
          value={`${realGroups.length} Real`}
          sublabel={`${SAMPLE_COLLECTIVE_GROUPS.length} Sample Showcase`}
          icon={<ShieldCheck className="h-4 w-4" />}
          tone="amber"
        />
      </div>

      {/* Browse & Search FPOs / Farmer Groups */}
      <Card padding="p-4" className="space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-[#5A7264] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search FPO name, farmer group, district, village, or crop..."
              className="w-full min-h-[42px] pl-10 pr-4 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs sm:text-sm font-semibold"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {[
              { id: 'all', label: 'All' },
              { id: 'registered_fpo', label: 'Registered FPOs' },
              { id: 'farmer_group', label: 'Farmer Groups' },
              { id: 'sample', label: 'Sample Showcase' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setGroupFilter(tab.id as typeof groupFilter)}
                className={`min-h-[36px] px-3 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
                  groupFilter === tab.id
                    ? 'bg-[#0B3B24] text-white'
                    : 'bg-[#F3F0E8] text-[#354E40]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {loading && realGroups.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[1, 2].map((i) => (
              <div key={i} className="h-28 rounded-xl skeleton-shimmer" />
            ))}
          </div>
        ) : filteredGroups.length === 0 ? (
          <EmptyState
            title="No groups or FPOs match your search"
            description="Create a new Farmer Collective Group or clear filters."
            actionLabel="Create Collective Group"
            onAction={() => setCreateGroupOpen(true)}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredGroups.map((grp) => {
              const isSelected = grp.id === selectedGroupId;
              const mem = memberships[grp.id];
              const isMgr = !grp.isSample && profile.uid === grp.managerUid;

              return (
                <div
                  key={grp.id}
                  onClick={() => setSelectedGroupId(grp.id)}
                  className={`rounded-2xl border p-4 space-y-2.5 cursor-pointer transition-all ${
                    isSelected
                      ? 'bg-emerald-50/45 border-emerald-600 ring-1 ring-emerald-500/30'
                      : 'bg-white border-[#E3DEC9] hover:border-emerald-500'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {grp.isSample ? (
                          <Badge tone="demo">
                            <FlaskConical className="h-3 w-3" /> SAMPLE SHOWCASE
                          </Badge>
                        ) : grp.kind === 'registered_fpo' ? (
                          <Badge tone="emerald">
                            <Building2 className="h-3 w-3" /> REGISTERED FPO
                          </Badge>
                        ) : (
                          <Badge tone="forest">
                            <Users className="h-3 w-3" /> FARMER GROUP
                          </Badge>
                        )}

                        {isMgr && <Badge tone="forest">You Manage</Badge>}
                        {!isMgr && mem?.status === 'approved' && (
                          <Badge tone="emerald">Approved Member</Badge>
                        )}
                        {!isMgr && mem?.status === 'pending' && (
                          <Badge tone="amber">Request Pending</Badge>
                        )}
                        {!isMgr && mem?.status === 'rejected' && (
                          <Badge tone="rose">Declined</Badge>
                        )}
                      </div>

                      <h3 className="text-sm sm:text-base font-extrabold text-[#11241A] mt-1">
                        {grp.name}
                      </h3>
                      <p className="text-xs text-[#4A6355] flex items-center gap-1">
                        <MapPin className="h-3 w-3 text-emerald-700 shrink-0" />
                        <span>
                          {grp.village}, {grp.district}, {grp.state}
                          {grp.registrationNumber ? ` · ID: ${grp.registrationNumber}` : ''}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                    <div className="flex items-center gap-3 font-bold text-[#0B3B24] tabular-nums">
                      <span>{grp.memberCount} Members</span>
                      <span>·</span>
                      <span>{grp.combinedAvailableQtl} Qtl Combined</span>
                    </div>

                    {!grp.isSample && !isMgr && !mem && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setJoinCrop(grp.primaryCrops[0] || 'Onion');
                          setJoinTargetGroup(grp);
                        }}
                        className="min-h-[34px] px-3 rounded-xl bg-[#0B3B24] hover:bg-[#14532D] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        <span>Request to Join</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Selected Group Dashboard: Lots, Members, Approval Workflow & Activity History */}
      {selectedGroup && (
        <Card padding="p-4 sm:p-5" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#EFECE4]">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-extrabold text-[#0B3B24]">
                  {selectedGroup.name}
                </h2>
                <Badge tone={selectedGroup.isSample ? 'demo' : 'emerald'}>
                  {selectedGroup.isSample ? 'Sample Preview Only' : 'Live Firestore Group'}
                </Badge>
              </div>
              <p className="text-xs text-[#4A6355] mt-0.5">
                Manager: <strong>{selectedGroup.managerName}</strong> · Combined Available Supply:{' '}
                <strong>{combinedSelectedGroupQtl} Qtl</strong> · Crops:{' '}
                {selectedGroup.primaryCrops.join(', ')}
              </p>
            </div>

            {isSelectedManager && (
              <button
                type="button"
                onClick={() => setCreateLotOpen(true)}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#0B3B24] hover:bg-[#14532D] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Create Selling Lot</span>
              </button>
            )}
          </div>

          {detailsLoading ? (
            <div className="h-28 rounded-xl skeleton-shimmer" />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Collective Selling Lots */}
              <div className="lg:col-span-7 space-y-3">
                <h3 className="text-sm font-extrabold text-[#0B3B24]">
                  Collective Selling Lots ({selectedGroupLots.length})
                </h3>
                {selectedGroupLots.length === 0 ? (
                  <EmptyState
                    title="No selling lots created yet"
                    description={
                      isSelectedManager
                        ? 'Create a collective selling lot so approved members can pool produce and publish to buyers.'
                        : 'The group manager has not opened a collective lot yet.'
                    }
                    actionLabel={isSelectedManager ? 'Create Selling Lot' : undefined}
                    onAction={isSelectedManager ? () => setCreateLotOpen(true) : undefined}
                  />
                ) : (
                  <div className="space-y-2.5">
                    {selectedGroupLots.map((lot) => {
                      const pct = Math.min(
                        100,
                        Math.round((lot.collectedQtl / Math.max(1, lot.targetQtl)) * 100)
                      );
                      const alreadyContributed = myContributions.some(
                        (c) => c.lotId === lot.id
                      );
                      return (
                        <div
                          key={lot.id}
                          className="rounded-xl border border-[#EAE5D7] bg-[#FAF9F5] p-3.5 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] font-extrabold bg-[#EFECE4] text-[#0B3B24] px-2 py-0.5 rounded-md">
                                {lot.lotCode}
                              </span>
                              <span className="text-sm font-extrabold text-[#11241A]">
                                {lot.crop} · {lot.variety} (Grade {lot.grade})
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {lot.publishedToBuyers && (
                                <Badge tone="emerald">Published to Buyers</Badge>
                              )}
                              <Badge tone="forest">{lot.status.replace('_', ' ')}</Badge>
                            </div>
                          </div>

                          <div className="space-y-1">
                            <div className="flex justify-between text-xs font-bold tabular-nums">
                              <span className="text-[#0B3B24]">
                                {lot.collectedQtl} / {lot.targetQtl} Qtl pooled ({lot.participatingFarmersCount} farmers)
                              </span>
                              <span className="text-emerald-700">
                                Target ₹{lot.targetPricePerQtl.toLocaleString('en-IN')}/Qtl
                              </span>
                            </div>
                            <div className="h-2 rounded-full bg-[#E5E0D3] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-emerald-600 transition-all"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            {canContributeToSelected && (
                              <button
                                type="button"
                                disabled={alreadyContributed}
                                onClick={() => {
                                  setContribVariety(lot.variety);
                                  setContribGrade(lot.grade);
                                  setContribExpectedPrice(String(lot.targetPricePerQtl));
                                  setSubmitContribLot(lot);
                                }}
                                className="min-h-[36px] px-3 rounded-xl bg-[#0B3B24] disabled:bg-[#B8C4BC] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Send className="h-3.5 w-3.5" />
                                <span>
                                  {alreadyContributed
                                    ? 'Already Contributed'
                                    : 'Contribute Produce'}
                                </span>
                              </button>
                            )}

                            {isSelectedManager && !lot.publishedToBuyers && (
                              <button
                                type="button"
                                onClick={() => handlePublishLot(lot)}
                                className="min-h-[36px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                              >
                                Publish to Buyer Marketplace
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Manager Approval Queue for Farmer Contributions */}
                {isSelectedManager && groupContributions.length > 0 && (
                  <div className="pt-2 space-y-2.5">
                    <h3 className="text-sm font-extrabold text-[#0B3B24]">
                      Farmer Contributions Approval Workflow ({groupContributions.length})
                    </h3>
                    <div className="space-y-2">
                      {groupContributions.map((c) => (
                        <div
                          key={c.id}
                          className="rounded-xl border border-[#EAE5D7] bg-white p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                        >
                          <div className="text-xs">
                            <div className="font-extrabold text-[#11241A]">
                              {c.farmerName} ({c.farmerVillage}) · {c.quantityQtl} Qtl {c.crop}
                            </div>
                            <div className="text-[#4A6355]">
                              {c.lotCode} · {c.variety} · Grade {c.grade} · Expected ₹
                              {c.expectedPricePerQtl.toLocaleString('en-IN')}/Qtl · Harvest {c.harvestDate}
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
                            <Badge
                              tone={
                                c.status === 'rejected'
                                  ? 'rose'
                                  : c.status === 'approved' || c.status === 'settled'
                                    ? 'emerald'
                                    : 'forest'
                              }
                            >
                              {c.status.replace('_', ' ')}
                            </Badge>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Incoming Buyer Orders for Manager */}
                {isSelectedManager &&
                  managerOrders.filter((o) => o.groupId === selectedGroup.id).length > 0 && (
                    <div className="pt-2 space-y-2.5">
                      <h3 className="text-sm font-extrabold text-[#0B3B24]">
                        Buyer Bids &amp; Orders
                      </h3>
                      {managerOrders
                        .filter((o) => o.groupId === selectedGroup.id)
                        .map((ord) => (
                          <div
                            key={ord.id}
                            className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                          >
                            <div>
                              <div className="font-extrabold text-[#11241A]">
                                {ord.orderCode} · {ord.buyerBusinessName}
                              </div>
                              <div className="text-[#354E40]">
                                {ord.lotCode} · {ord.quantityQtl} Qtl @ ₹
                                {ord.bidPricePerQtl.toLocaleString('en-IN')}/Qtl (Total ₹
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
                                  className="min-h-[34px] px-3 rounded-lg bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Truck className="h-3.5 w-3.5" /> Dispatch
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
              </div>

              {/* Group Members & Activity History */}
              <div className="lg:col-span-5 space-y-4">
                <div className="space-y-2.5">
                  <h3 className="text-sm font-extrabold text-[#0B3B24] flex items-center gap-1.5">
                    <Users className="h-4 w-4 text-emerald-700" />
                    <span>
                      Group Members ({selectedGroup.isSample ? selectedGroup.memberCount : groupMembers.length})
                    </span>
                  </h3>

                  {selectedGroup.isSample ? (
                    <p className="text-xs text-[#4A6355] rounded-xl bg-[#FAF8F2] border border-[#EAE5D7] p-3">
                      Sample showcase group with {selectedGroup.memberCount} simulated members. Create or join a real Firestore group to view live member rosters and approve requests.
                    </p>
                  ) : groupMembers.length === 0 ? (
                    <p className="text-xs text-[#5A7264]">No member records yet.</p>
                  ) : (
                    <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                      {groupMembers.map((m) => (
                        <div
                          key={m.uid}
                          className="rounded-xl border border-[#EAE5D7] bg-[#FAF9F5] p-2.5 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-[#11241A] truncate">
                              {m.name}{' '}
                              <span className="text-[10px] font-semibold text-[#5A7264]">
                                ({m.roleInGroup})
                              </span>
                            </div>
                            <div className="text-[11px] text-[#4A6355]">
                              {m.village} · {m.availableQtl ?? 0} Qtl {m.primaryCrop || ''}
                            </div>
                          </div>

                          {isSelectedManager && m.status === 'pending' ? (
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleReviewMember(m.uid, 'approved')}
                                className="min-h-[30px] px-2.5 rounded-lg bg-[#0B3B24] text-white text-[10px] font-bold cursor-pointer"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => handleReviewMember(m.uid, 'rejected')}
                                className="min-h-[30px] px-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[10px] font-bold cursor-pointer"
                              >
                                Reject
                              </button>
                            </div>
                          ) : (
                            <Badge
                              tone={
                                m.status === 'approved'
                                  ? 'emerald'
                                  : m.status === 'pending'
                                    ? 'amber'
                                    : 'rose'
                              }
                            >
                              {m.status}
                            </Badge>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Activity History */}
                <div className="space-y-2">
                  <h3 className="text-sm font-extrabold text-[#0B3B24] flex items-center gap-1.5">
                    <History className="h-4 w-4 text-emerald-700" />
                    <span>Group Activity History</span>
                  </h3>
                  {selectedGroup.isSample || groupActivity.length === 0 ? (
                    <p className="text-xs text-[#5A7264]">
                      Activity audit events will appear here for real group actions.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                      {groupActivity.map((act) => (
                        <div
                          key={act.id}
                          className="rounded-xl border border-[#EAE5D7] bg-white p-2.5 text-[11px] space-y-0.5"
                        >
                          <div className="font-semibold text-[#11241A]">{act.summary}</div>
                          <div className="text-[10px] text-[#5A7264] flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {new Date(act.createdAt).toLocaleString('en-IN')}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* Farmer's Own Contributed Quantity & Selling Status */}
      <Card padding="p-4 sm:p-5" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-[#0B3B24]">
            My Contributed Produce &amp; Selling Status
          </h2>
          <span className="text-xs font-bold text-emerald-800 tabular-nums">
            Total: {myTotalContributedQtl} Qtl ({myApprovedContributedQtl} Qtl approved)
          </span>
        </div>

        {myContributions.length === 0 ? (
          <EmptyState
            title="You have not contributed produce to any collective lot yet"
            description="Join or create a collective group above, then submit your crop quantity, variety, grade, and expected price to an open lot."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {myContributions.map((c) => (
              <div
                key={c.id}
                className="rounded-xl border border-[#EAE5D7] bg-[#FAF9F5] p-3.5 flex flex-col justify-between gap-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-extrabold text-[#11241A]">
                      {c.crop} · {c.variety} ({c.quantityQtl} Qtl)
                    </div>
                    <div className="text-xs text-[#4A6355]">
                      {c.groupName} · {c.lotCode} · Grade {c.grade}
                    </div>
                  </div>
                  <Badge
                    tone={
                      c.status === 'rejected'
                        ? 'rose'
                        : c.status === 'pending_approval'
                          ? 'amber'
                          : 'emerald'
                    }
                  >
                    {c.status.replace('_', ' ')}
                  </Badge>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5A7264] pt-1 border-t border-[#E6E1D3]">
                  <span>
                    Expected: <strong>₹{c.expectedPricePerQtl.toLocaleString('en-IN')}/Qtl</strong>
                  </span>
                  <span>Harvest: {c.harvestDate}</span>
                </div>
                {c.managerNote && (
                  <p className="text-[11px] font-semibold text-[#354E40]">
                    Manager Note: {c.managerNote}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Modal: Create Collective Group */}
      <Modal
        open={createGroupOpen}
        onClose={() => setCreateGroupOpen(false)}
        title="Create Farmer Collective Group"
        subtitle="Pool produce with nearby farmers and sell directly to institutional buyers."
      >
        <form onSubmit={handleCreateGroup} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-[#11241A] mb-1">Group Name *</label>
            <input
              type="text"
              required
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              placeholder="e.g., Niphad Onion Growers Collective"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">Village *</label>
              <input
                type="text"
                required
                value={newGroupVillage}
                onChange={(e) => setNewGroupVillage(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">District *</label>
              <input
                type="text"
                required
                value={newGroupDistrict}
                onChange={(e) => setNewGroupDistrict(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">State</label>
              <select
                value={newGroupState}
                onChange={(e) => setNewGroupState(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
              >
                {STATE_OPTIONS.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">
                Your Initial Qty (Qtl)
              </label>
              <input
                type="number"
                min={0}
                value={newGroupInitialQtl}
                onChange={(e) => setNewGroupInitialQtl(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#11241A] mb-1">Primary Crops</label>
            <div className="flex flex-wrap gap-1.5">
              {CROP_OPTIONS.map((crop) => {
                const active = newGroupCrops.includes(crop);
                return (
                  <button
                    key={crop}
                    type="button"
                    onClick={() =>
                      setNewGroupCrops((prev) =>
                        prev.includes(crop) ? prev.filter((c) => c !== crop) : [...prev, crop]
                      )
                    }
                    className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                      active
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-[#FAF9F5] text-[#354E40] border-[#D7D1C0]'
                    }`}
                  >
                    {crop}
                  </button>
                );
              })}
            </div>
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[46px] rounded-xl bg-[#0B3B24] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Create Group</span>
          </button>
        </form>
      </Modal>

      {/* Modal: Request Membership */}
      <Modal
        open={Boolean(joinTargetGroup)}
        onClose={() => setJoinTargetGroup(null)}
        title={`Request Membership · ${joinTargetGroup?.name ?? ''}`}
        subtitle="Declare your available harvest quantity for group manager review."
      >
        <form onSubmit={handleRequestJoin} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-[#11241A] mb-1">Primary Crop</label>
            <select
              value={joinCrop}
              onChange={(e) => setJoinCrop(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
            >
              {CROP_OPTIONS.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#11241A] mb-1">
              Available Harvest Quantity (Quintals)
            </label>
            <input
              type="number"
              min={1}
              required
              value={joinQty}
              onChange={(e) => setJoinQty(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-sm font-bold"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[46px] rounded-xl bg-[#0B3B24] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Submit Membership Request</span>
          </button>
        </form>
      </Modal>

      {/* Modal: Create Collective Lot (Group Manager) */}
      <Modal
        open={createLotOpen}
        onClose={() => setCreateLotOpen(false)}
        title="Create Collective Selling Lot"
        subtitle={selectedGroup?.name}
      >
        <form onSubmit={handleCreateLot} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">Crop *</label>
              <select
                value={lotCrop}
                onChange={(e) => setLotCrop(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
              >
                {CROP_OPTIONS.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">Variety *</label>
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
                min={10}
                required
                value={lotTargetQtl}
                onChange={(e) => setLotTargetQtl(e.target.value)}
                className="w-full min-h-[42px] px-2.5 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">Target ₹/Qtl</label>
              <input
                type="number"
                min={500}
                required
                value={lotTargetPrice}
                onChange={(e) => setLotTargetPrice(e.target.value)}
                className="w-full min-h-[42px] px-2.5 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#11241A] mb-1">Harvest Window</label>
            <input
              type="text"
              value={lotWindow}
              onChange={(e) => setLotWindow(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-[#354E40] cursor-pointer">
            <input
              type="checkbox"
              checked={lotPublishNow}
              onChange={(e) => setLotPublishNow(e.target.checked)}
              className="accent-[#0B3B24]"
            />
            <span>Publish selling opportunity to Verified Buyer Marketplace</span>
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

      {/* Modal: Contribute Produce to Lot */}
      <Modal
        open={Boolean(submitContribLot)}
        onClose={() => setSubmitContribLot(null)}
        title={`Contribute Produce · ${submitContribLot?.lotCode ?? ''}`}
        subtitle={`${submitContribLot?.crop ?? ''} · ${submitContribLot?.groupName ?? ''}`}
      >
        <form onSubmit={handleSubmitContribution} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">Variety *</label>
              <input
                type="text"
                required
                value={contribVariety}
                onChange={(e) => setContribVariety(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">Quality Grade *</label>
              <select
                value={contribGrade}
                onChange={(e) => setContribGrade(e.target.value as 'A' | 'B' | 'C')}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
              >
                <option value="A">Grade A</option>
                <option value="B">Grade B</option>
                <option value="C">Grade C</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">
                Available Quantity (Qtl) *
              </label>
              <input
                type="number"
                min={1}
                required
                value={contribQty}
                onChange={(e) => setContribQty(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">
                Expected Price (₹/Qtl) *
              </label>
              <input
                type="number"
                min={100}
                required
                value={contribExpectedPrice}
                onChange={(e) => setContribExpectedPrice(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-sm font-bold"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#11241A] mb-1">
              Harvest Availability Date *
            </label>
            <input
              type="date"
              required
              value={contribHarvestDate}
              onChange={(e) => setContribHarvestDate(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[46px] rounded-xl bg-[#0B3B24] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Submit for Manager Approval</span>
          </button>
        </form>
      </Modal>
    </div>
  );
}
