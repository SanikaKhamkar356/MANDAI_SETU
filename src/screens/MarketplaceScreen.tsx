import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BadgeCheck,
  Building2,
  Calendar,
  CheckCircle2,
  Info,
  Loader2,
  MapPin,
  MessageSquare,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { InquiryModal } from '../components/marketplace/InquiryModal';
import { Badge, Card, Modal, StatCard } from '../components/ui/Primitives';
import { EmptyState } from '../components/ui/StateFeedback';
import { useApp } from '../context/AppContext';
import {
  listBuyerPublicDirectory,
  listPurchaseRequirements,
  listSellerOffers,
  openInquiryForOffer,
  openOrGetInquiryThread,
  respondToSellingOffer,
  submitSellingOffer,
} from '../services/buyerMarketplaceService';
import {
  listCollectiveGroups,
  listCollectiveLots,
} from '../services/collectiveService';
import type {
  BuyerPublicProfile,
  CollectiveGroup,
  FirestoreCollectiveLot,
  MarketplaceInquiry,
  PurchaseRequirement,
  SellingOffer,
} from '../types/mandisetu';

export function MarketplaceScreen() {
  const { profile, pushToast } = useApp();

  const [loading, setLoading] = useState(true);
  const [buyers, setBuyers] = useState<BuyerPublicProfile[]>([]);
  const [requirements, setRequirements] = useState<PurchaseRequirement[]>([]);
  const [myOffers, setMyOffers] = useState<SellingOffer[]>([]);
  const [myGroups, setMyGroups] = useState<CollectiveGroup[]>([]);
  const [myLots, setMyLots] = useState<FirestoreCollectiveLot[]>([]);

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [commodityFilter, setCommodityFilter] = useState('');
  const [gradeFilter, setGradeFilter] = useState<'ALL' | 'A' | 'B' | 'C'>('ALL');
  const [verifiedOnly, setVerifiedOnly] = useState(false);

  // Modals
  const [offerReq, setOfferReq] = useState<PurchaseRequirement | null>(null);
  const [offerVariety, setOfferVariety] = useState('');
  const [offerGrade, setOfferGrade] = useState<'A' | 'B' | 'C'>('A');
  const [offerQty, setOfferQty] = useState('25');
  const [offerPrice, setOfferPrice] = useState('');
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [selectedLotId, setSelectedLotId] = useState('');
  const [offerNotes, setOfferNotes] = useState('');

  // Counter-offer Modal
  const [counterOffer, setCounterOffer] = useState<SellingOffer | null>(null);
  const [counterPrice, setCounterPrice] = useState('');
  const [counterQty, setCounterQty] = useState('');
  const [counterNote, setCounterNote] = useState('');

  // Active Inquiry Modal
  const [activeInquiry, setActiveInquiry] = useState<MarketplaceInquiry | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadMarketplace = useCallback(async () => {
    setLoading(true);
    try {
      const [buyerDir, reqList, offerList, groupList, lotList] = await Promise.all([
        listBuyerPublicDirectory(),
        listPurchaseRequirements(),
        profile.uid ? listSellerOffers(profile.uid) : Promise.resolve([]),
        listCollectiveGroups(),
        listCollectiveLots(),
      ]);
      setBuyers(buyerDir);
      setRequirements(reqList);
      setMyOffers(offerList);
      setMyGroups(groupList.filter((g) => !g.isSample));
      setMyLots(lotList.filter((l) => !l.isSample));
    } catch (err) {
      pushToast(
        'Marketplace sync warning',
        err instanceof Error ? err.message : 'Check Firestore connection',
        'warning'
      );
    } finally {
      setLoading(false);
    }
  }, [profile.uid, pushToast]);

  useEffect(() => {
    loadMarketplace();
  }, [loadMarketplace]);

  const buyerStatusMap = useMemo(() => {
    const map: Record<string, BuyerPublicProfile> = {};
    for (const b of buyers) map[b.buyerUid] = b;
    return map;
  }, [buyers]);

  const filteredRequirements = useMemo(() => {
    return requirements.filter((req) => {
      if (commodityFilter && req.commodity.toLowerCase() !== commodityFilter.toLowerCase()) {
        return false;
      }
      if (gradeFilter !== 'ALL' && req.grade !== gradeFilter) return false;
      const buyerProfile = buyerStatusMap[req.buyerUid];
      const isVerified =
        buyerProfile ? buyerProfile.verificationStatus === 'verified' : req.buyerVerified;
      if (verifiedOnly && !isVerified) return false;
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        req.commodity.toLowerCase().includes(q) ||
        req.variety.toLowerCase().includes(q) ||
        req.buyerBusinessName.toLowerCase().includes(q) ||
        req.deliveryLocation.toLowerCase().includes(q) ||
        req.reqCode.toLowerCase().includes(q)
      );
    });
  }, [requirements, commodityFilter, gradeFilter, verifiedOnly, buyerStatusMap, searchQuery]);

  const filteredBuyers = useMemo(() => {
    return buyers.filter((b) => {
      if (verifiedOnly && b.verificationStatus !== 'verified') return false;
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        b.businessName.toLowerCase().includes(q) ||
        b.district.toLowerCase().includes(q) ||
        b.preferredCommodities.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [buyers, verifiedOnly, searchQuery]);

  const openSubmitOffer = (req: PurchaseRequirement) => {
    setOfferReq(req);
    setOfferVariety(req.variety);
    setOfferGrade(req.grade);
    setOfferQty(String(Math.min(50, req.requiredQuantityQtl)));
    setOfferPrice(String(req.targetPricePerQtl));
    setSelectedGroupId('');
    setSelectedLotId('');
    setOfferNotes('');
  };

  const handleSubmitOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offerReq) return;
    setSubmitting(true);
    try {
      const grp = myGroups.find((g) => g.id === selectedGroupId);
      const lot = myLots.find((l) => l.id === selectedLotId);
      const created = await submitSellingOffer(
        {
          variety: offerVariety,
          grade: offerGrade,
          offeredQuantityQtl: Number(offerQty) || 10,
          offeredPricePerQtl: Number(offerPrice) || offerReq.targetPricePerQtl,
          groupId: grp?.id,
          groupName: grp?.name,
          lotId: lot?.id,
          lotCode: lot?.lotCode,
          notes: offerNotes,
        },
        offerReq,
        profile
      );
      setOfferReq(null);
      pushToast('Selling Offer Submitted', `${created.offerCode} sent to ${offerReq.buyerBusinessName}.`);
      await loadMarketplace();
    } catch (err) {
      pushToast('Offer Validation Error', err instanceof Error ? err.message : 'Error', 'warning');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSellerCounter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!counterOffer) return;
    setSubmitting(true);
    try {
      await respondToSellingOffer(counterOffer, 'counter', profile, {
        pricePerQtl: Number(counterPrice) || counterOffer.offeredPricePerQtl,
        quantityQtl: Number(counterQty) || counterOffer.offeredQuantityQtl,
        note: counterNote,
      });
      setCounterOffer(null);
      pushToast('Counter-Offer Sent', `${counterOffer.offerCode} updated.`);
      await loadMarketplace();
    } catch (err) {
      pushToast('Negotiation Error', err instanceof Error ? err.message : 'Error', 'warning');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOfferAction = async (
    offer: SellingOffer,
    action: 'accept' | 'reject' | 'withdraw'
  ) => {
    try {
      await respondToSellingOffer(offer, action, profile);
      pushToast(
        action === 'accept'
          ? 'Counter-Offer Accepted'
          : action === 'withdraw'
            ? 'Offer Withdrawn'
            : 'Offer Updated'
      );
      await loadMarketplace();
    } catch (err) {
      pushToast('Action Failed', err instanceof Error ? err.message : 'Error', 'warning');
    }
  };

  const handleOpenInquiryForReq = async (req: PurchaseRequirement) => {
    try {
      const thread = await openOrGetInquiryThread(req, profile);
      setActiveInquiry(thread);
    } catch (err) {
      pushToast('Inquiry Error', err instanceof Error ? err.message : 'Error', 'warning');
    }
  };

  const handleOpenInquiryForOffer = async (offer: SellingOffer) => {
    try {
      const thread = await openInquiryForOffer(offer);
      setActiveInquiry(thread);
    } catch (err) {
      pushToast('Inquiry Error', err instanceof Error ? err.message : 'Error', 'warning');
    }
  };

  const availableLotsForSelectedGroup = useMemo(
    () =>
      selectedGroupId
        ? myLots.filter((l) => l.groupId === selectedGroupId)
        : myLots,
    [myLots, selectedGroupId]
  );

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#0B3B24]">
              Buyer Purchase Requirements Marketplace
            </h1>
            <Badge tone="emerald">VERIFIED B2B DEMAND</Badge>
          </div>
          <p className="text-xs sm:text-sm text-[#4A6355] mt-0.5">
            Browse verified buyer crop demands, submit individual or collective group offers, and negotiate securely.
          </p>
        </div>

        <button
          type="button"
          onClick={loadMarketplace}
          disabled={loading}
          className="min-h-[40px] px-3.5 rounded-xl border border-[#CFC9B8] bg-white text-xs font-bold text-[#0B3B24] inline-flex items-center gap-1.5 self-start sm:self-center cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Open Purchase Demands"
          value={`${requirements.filter((r) => r.status === 'open' || r.status === 'in_negotiation').length}`}
          sublabel={`${requirements.length} total posted`}
          icon={<Building2 className="h-4 w-4" />}
          tone="forest"
        />
        <StatCard
          label="Admin-Verified Buyers"
          value={`${buyers.filter((b) => b.verificationStatus === 'verified').length}`}
          sublabel={`${buyers.length} directory profiles`}
          icon={<BadgeCheck className="h-4 w-4" />}
        />
        <StatCard
          label="My Submitted Offers"
          value={`${myOffers.length}`}
          sublabel={`${myOffers.filter((o) => o.status === 'negotiating').length} in negotiation`}
          icon={<ArrowLeftRight className="h-4 w-4" />}
        />
        <StatCard
          label="Agreed (External Settle)"
          value={`${myOffers.filter((o) => o.status === 'accepted_pending_settlement').length}`}
          sublabel="No online payment processed"
          icon={<ShieldCheck className="h-4 w-4" />}
          tone="amber"
        />
      </div>

      {/* Non-payment & Privacy Notice */}
      <div className="rounded-2xl bg-amber-50/90 border border-amber-200 px-4 py-2.5 text-xs text-amber-950 flex items-start gap-2">
        <Info className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
        <span>
          Buyer verification badges appear only after Admin approval. MANDISETU records offer agreements and does not process real payments—settlement happens externally upon delivery.
        </span>
      </div>

      {/* Search & Filter Bar */}
      <Card padding="p-4" className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-[#5A7264] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search buyer business, commodity, variety, or delivery location..."
              className="w-full min-h-[42px] pl-10 pr-4 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs sm:text-sm font-semibold"
            />
          </div>

          <select
            aria-label="Filter by commodity"
            value={commodityFilter}
            onChange={(e) => setCommodityFilter(e.target.value)}
            className="min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-white text-xs font-bold"
          >
            <option value="">All Commodities</option>
            {['Onion', 'Tomato', 'Potato', 'Soybean', 'Cotton', 'Wheat', 'Tur (Arhar)', 'Gram (Chana)'].map(
              (c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              )
            )}
          </select>

          <select
            aria-label="Filter by grade"
            value={gradeFilter}
            onChange={(e) => setGradeFilter(e.target.value as typeof gradeFilter)}
            className="min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-white text-xs font-bold"
          >
            <option value="ALL">All Grades</option>
            <option value="A">Grade A</option>
            <option value="B">Grade B</option>
            <option value="C">Grade C</option>
          </select>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-bold text-[#354E40] cursor-pointer">
          <input
            type="checkbox"
            checked={verifiedOnly}
            onChange={(e) => setVerifiedOnly(e.target.checked)}
            className="accent-[#0B3B24]"
          />
          <span>Show Admin-Verified Buyers Only</span>
        </label>
      </Card>

      {/* Buyer Public Directory Strip (Privacy-Safe: Business Name, District, Verification Status Only) */}
      {filteredBuyers.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-sm sm:text-base font-extrabold text-[#0B3B24]">
            Registered Buyers Directory ({filteredBuyers.length})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredBuyers.map((b) => (
              <Card key={b.buyerUid} padding="p-3.5" className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-[#11241A]">{b.businessName}</h3>
                  {b.verificationStatus === 'verified' ? (
                    <Badge tone="emerald">
                      <BadgeCheck className="h-3 w-3" /> Verified Buyer
                    </Badge>
                  ) : (
                    <Badge tone="amber">Pending Admin Verification</Badge>
                  )}
                </div>
                <p className="text-xs text-[#4A6355] flex items-center gap-1">
                  <MapPin className="h-3 w-3 text-emerald-700" />
                  {b.district}, {b.state}
                </p>
                <div className="text-[11px] font-semibold text-[#5A7264]">
                  Buys: {b.preferredCommodities.join(', ')}
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}

      {/* Open Purchase Requirements */}
      <section className="space-y-3">
        <h2 className="text-base sm:text-lg font-extrabold text-[#0B3B24]">
          Published Crop Purchase Requirements ({filteredRequirements.length})
        </h2>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {[1, 2].map((i) => (
              <div key={i} className="h-44 rounded-2xl skeleton-shimmer" />
            ))}
          </div>
        ) : filteredRequirements.length === 0 ? (
          <EmptyState
            title="No purchase requirements match your filters"
            description="Verified buyers publish crop purchase requirements from the Buyer Dashboard."
            actionLabel="Clear Filters"
            onAction={() => {
              setSearchQuery('');
              setCommodityFilter('');
              setGradeFilter('ALL');
              setVerifiedOnly(false);
            }}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredRequirements.map((req) => {
              const pub = buyerStatusMap[req.buyerUid];
              const isVerified = pub ? pub.verificationStatus === 'verified' : req.buyerVerified;

              return (
                <Card key={req.id} padding="p-4 sm:p-5" className="flex flex-col justify-between gap-3.5">
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-extrabold bg-[#EFECE4] text-[#0B3B24] px-2 py-0.5 rounded-md">
                          {req.reqCode}
                        </span>
                        {isVerified ? (
                          <Badge tone="emerald">
                            <BadgeCheck className="h-3 w-3" /> Verified Buyer
                          </Badge>
                        ) : (
                          <Badge tone="amber">Verification Pending</Badge>
                        )}
                      </div>
                      <Badge tone={req.status === 'fulfilled' ? 'emerald' : 'forest'}>
                        {req.status.replace('_', ' ')}
                      </Badge>
                    </div>

                    <div>
                      <h3 className="text-base font-extrabold text-[#11241A]">
                        {req.commodity} · {req.variety} (Grade {req.grade})
                      </h3>
                      <p className="text-xs font-bold text-[#354E40]">{req.buyerBusinessName}</p>
                      <p className="text-xs text-[#4A6355] mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3 text-emerald-700" /> Delivery: {req.deliveryLocation}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3 text-emerald-700" /> Deadline: {req.deadline}
                        </span>
                      </p>
                    </div>

                    <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#FAF8F2] border border-[#EAE5D7] p-3 text-center tabular-nums">
                      <div>
                        <div className="text-[10px] font-bold uppercase text-[#5A7264]">Required</div>
                        <div className="text-sm font-extrabold text-[#11241A]">
                          {req.requiredQuantityQtl} Qtl
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] font-bold uppercase text-[#5A7264]">Target Rate</div>
                        <div className="text-sm font-extrabold text-[#0B3B24]">
                          ₹{req.targetPricePerQtl.toLocaleString('en-IN')}/Qtl
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] font-bold uppercase text-[#5A7264]">Agreed</div>
                        <div className="text-sm font-extrabold text-emerald-700">
                          {req.agreedQuantityQtl} Qtl
                        </div>
                      </div>
                    </div>

                    {req.notes && <p className="text-xs text-[#4A6355]">{req.notes}</p>}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={req.status === 'closed' || req.status === 'fulfilled'}
                      onClick={() => openSubmitOffer(req)}
                      className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-[#0B3B24] hover:bg-[#14532D] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Submit Selling Offer</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenInquiryForReq(req)}
                      className="min-h-[42px] px-3.5 rounded-xl border border-[#CFC9B8] bg-white hover:bg-emerald-50 text-xs font-bold text-[#0B3B24] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>Inquire</span>
                    </button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* My Selling Offers & Negotiation Status */}
      <Card padding="p-4 sm:p-5" className="space-y-3">
        <h2 className="text-base font-extrabold text-[#0B3B24]">
          My Selling Offers &amp; Negotiations ({myOffers.length})
        </h2>

        {myOffers.length === 0 ? (
          <EmptyState
            title="No selling offers submitted yet"
            description="Select any open purchase requirement above to submit an individual or collective group offer."
          />
        ) : (
          <div className="space-y-2.5">
            {myOffers.map((off) => {
              const buyerRespondedCounter =
                off.status === 'negotiating' && off.lastUpdatedByRole === 'buyer';

              return (
                <div
                  key={off.id}
                  className="rounded-xl border border-[#EAE5D7] bg-[#FAF9F5] p-3.5 space-y-2"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-extrabold bg-[#EFECE4] text-[#0B3B24] px-2 py-0.5 rounded-md">
                          {off.offerCode}
                        </span>
                        <span className="text-sm font-extrabold text-[#11241A]">
                          {off.commodity} · {off.variety} (Grade {off.grade})
                        </span>
                        {off.groupName && (
                          <Badge tone="forest">
                            <Users className="h-3 w-3" /> {off.groupName}
                            {off.lotCode ? ` · ${off.lotCode}` : ''}
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-[#4A6355] mt-0.5">
                        To: <strong>{off.buyerBusinessName}</strong> ({off.reqCode}) · Offered{' '}
                        <strong>{off.offeredQuantityQtl} Qtl</strong> @{' '}
                        <strong>₹{off.offeredPricePerQtl.toLocaleString('en-IN')}/Qtl</strong>
                      </p>
                      {off.status === 'negotiating' && off.counterPricePerQtl && (
                        <p className="text-xs font-bold text-amber-800 mt-0.5">
                          Counter Terms ({off.lastUpdatedByRole.toUpperCase()}):{' '}
                          {off.counterQuantityQtl} Qtl @ ₹
                          {off.counterPricePerQtl.toLocaleString('en-IN')}/Qtl
                        </p>
                      )}
                      {off.status === 'accepted_pending_settlement' && (
                        <p className="text-[11px] font-semibold text-emerald-800 mt-0.5">
                          Agreement confirmed — coordinate physical delivery &amp; external settlement (no online payment processed).
                        </p>
                      )}
                    </div>

                    <Badge
                      tone={
                        off.status === 'accepted_pending_settlement'
                          ? 'emerald'
                          : off.status === 'rejected' || off.status === 'withdrawn'
                            ? 'rose'
                            : 'amber'
                      }
                    >
                      {off.status.replace(/_/g, ' ')}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {buyerRespondedCounter && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleOfferAction(off, 'accept')}
                          className="min-h-[34px] px-3 rounded-lg bg-[#0B3B24] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Accept Counter
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCounterOffer(off);
                            setCounterPrice(String(off.counterPricePerQtl || off.offeredPricePerQtl));
                            setCounterQty(String(off.counterQuantityQtl || off.offeredQuantityQtl));
                            setCounterNote('');
                          }}
                          className="min-h-[34px] px-3 rounded-lg bg-amber-100 text-amber-950 text-[11px] font-bold cursor-pointer"
                        >
                          Counter Back
                        </button>
                      </>
                    )}

                    {(off.status === 'submitted' || off.status === 'negotiating') && (
                      <button
                        type="button"
                        onClick={() => handleOfferAction(off, 'withdraw')}
                        className="min-h-[34px] px-2.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Withdraw
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleOpenInquiryForOffer(off)}
                      className="min-h-[34px] px-3 rounded-lg border border-[#CFC9B8] bg-white text-[11px] font-bold text-[#0B3B24] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <MessageSquare className="h-3.5 w-3.5" /> Inquiry Chat
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Modal: Submit Selling Offer */}
      <Modal
        open={Boolean(offerReq)}
        onClose={() => setOfferReq(null)}
        title={`Submit Selling Offer · ${offerReq?.reqCode ?? ''}`}
        subtitle={`${offerReq?.buyerBusinessName ?? ''} · Wants ${offerReq?.requiredQuantityQtl ?? 0} Qtl ${offerReq?.commodity ?? ''}`}
      >
        <form onSubmit={handleSubmitOffer} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">Variety *</label>
              <input
                type="text"
                required
                value={offerVariety}
                onChange={(e) => setOfferVariety(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">Grade *</label>
              <select
                value={offerGrade}
                onChange={(e) => setOfferGrade(e.target.value as 'A' | 'B' | 'C')}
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
                Offered Quantity (Qtl) *
              </label>
              <input
                type="number"
                min={1}
                required
                value={offerQty}
                onChange={(e) => setOfferQty(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">
                Offered Price (₹/Qtl) *
              </label>
              <input
                type="number"
                min={100}
                required
                value={offerPrice}
                onChange={(e) => setOfferPrice(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-sm font-bold"
              />
            </div>
          </div>

          {/* Connect Offer to Collective Group / Lot */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">
                Link Collective Group (Optional)
              </label>
              <select
                value={selectedGroupId}
                onChange={(e) => {
                  setSelectedGroupId(e.target.value);
                  setSelectedLotId('');
                }}
                className="w-full min-h-[42px] px-2.5 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
              >
                <option value="">Individual / Direct Offer</option>
                {myGroups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} ({g.combinedAvailableQtl} Qtl)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">
                Link Collective Lot (Optional)
              </label>
              <select
                value={selectedLotId}
                onChange={(e) => setSelectedLotId(e.target.value)}
                className="w-full min-h-[42px] px-2.5 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
              >
                <option value="">None</option>
                {availableLotsForSelectedGroup.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.lotCode} · {l.crop} ({l.collectedQtl} Qtl)
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#11241A] mb-1">Notes (Optional)</label>
            <input
              type="text"
              maxLength={400}
              value={offerNotes}
              onChange={(e) => setOfferNotes(e.target.value)}
              placeholder="Ready for pickup, moisture < 11%, packing details..."
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[46px] rounded-xl bg-[#0B3B24] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Submit Offer</span>
          </button>
        </form>
      </Modal>

      {/* Modal: Counter-Offer */}
      <Modal
        open={Boolean(counterOffer)}
        onClose={() => setCounterOffer(null)}
        title={`Send Counter-Offer · ${counterOffer?.offerCode ?? ''}`}
      >
        <form onSubmit={handleSellerCounter} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">Price (₹/Qtl)</label>
              <input
                type="number"
                min={100}
                required
                value={counterPrice}
                onChange={(e) => setCounterPrice(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">Quantity (Qtl)</label>
              <input
                type="number"
                min={1}
                required
                value={counterQty}
                onChange={(e) => setCounterQty(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-sm font-bold"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#11241A] mb-1">Negotiation Note</label>
            <input
              type="text"
              value={counterNote}
              onChange={(e) => setCounterNote(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[44px] rounded-xl bg-[#0B3B24] text-white text-sm font-bold cursor-pointer"
          >
            Send Counter Terms
          </button>
        </form>
      </Modal>

      {/* Secure 1-to-1 Inquiry Modal */}
      <InquiryModal inquiry={activeInquiry} onClose={() => setActiveInquiry(null)} />
    </div>
  );
}
