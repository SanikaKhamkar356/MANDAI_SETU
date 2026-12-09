import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BadgeCheck,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  FlaskConical,
  Gavel,
  Info,
  Loader2,
  MessageSquare,
  PackageCheck,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShoppingBag,
  Truck,
  Users,
  XCircle,
} from 'lucide-react';
import { ComparisonBarChart } from '../components/charts/Charts';
import { InquiryModal } from '../components/marketplace/InquiryModal';
import { Badge, Card, DemoBanner, Modal, StatCard } from '../components/ui/Primitives';
import { EmptyState } from '../components/ui/StateFeedback';
import { useApp } from '../context/AppContext';
import { SAMPLE_COLLECTIVE_LOTS } from '../data/sampleCollectiveData';
import {
  getMyBuyerVerification,
  listBuyerIncomingOffers,
  listBuyerRequirements,
  openInquiryForOffer,
  publishPurchaseRequirement,
  respondToSellingOffer,
  submitBuyerVerificationDetails,
  updateRequirementStatus,
} from '../services/buyerMarketplaceService';
import {
  advanceMarketplaceOrder,
  listBuyerOrders,
  listPublishedMarketplaceLots,
  placeMarketplaceBid,
} from '../services/collectiveService';
import type {
  BuyerVerificationRequest,
  FirestoreCollectiveLot,
  MarketplaceInquiry,
  MarketplaceOrder,
  PurchaseRequirement,
  SellingOffer,
} from '../types/mandisetu';

const CROP_OPTIONS = ['Onion', 'Tomato', 'Potato', 'Soybean', 'Cotton', 'Wheat', 'Tur (Arhar)', 'Gram (Chana)'];

export function BuyerDashboard() {
  const { t, profile, pushToast, navigate } = useApp();

  const [loading, setLoading] = useState(true);
  const [verificationReq, setVerificationReq] = useState<BuyerVerificationRequest | null>(null);
  const [myRequirements, setMyRequirements] = useState<PurchaseRequirement[]>([]);
  const [incomingOffers, setIncomingOffers] = useState<SellingOffer[]>([]);
  const [liveLots, setLiveLots] = useState<FirestoreCollectiveLot[]>([]);
  const [liveOrders, setLiveOrders] = useState<MarketplaceOrder[]>([]);
  const [gradeFilter, setGradeFilter] = useState<'ALL' | 'A' | 'B'>('ALL');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'live' | 'sample'>('all');

  // Modals
  const [verifyModalOpen, setVerifyModalOpen] = useState(false);
  const [reqModalOpen, setReqModalOpen] = useState(false);
  const [counterOffer, setCounterOffer] = useState<SellingOffer | null>(null);
  const [activeInquiry, setActiveInquiry] = useState<MarketplaceInquiry | null>(null);
  const [biddingLot, setBiddingLot] = useState<FirestoreCollectiveLot | null>(null);
  const [bidPrice, setBidPrice] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Business verification form
  const [bizName, setBizName] = useState(profile.businessName || profile.fpoName || '');
  const [bizContact, setBizContact] = useState(profile.contactName || profile.name || '');
  const [bizGst, setBizGst] = useState(profile.gstNumber || '');
  const [bizApmc, setBizApmc] = useState(profile.apmcLicenseNumber || '');
  const [bizDoc, setBizDoc] = useState(profile.verificationDocName || 'GST_APMC_KYC.pdf');
  const [bizAddress, setBizAddress] = useState('APMC Market Yard, Plot 14');
  const [bizDistrict, setBizDistrict] = useState(profile.district || 'Navi Mumbai');
  const [bizState, setBizState] = useState(profile.state || 'Maharashtra');
  const [bizCrops, setBizCrops] = useState<string[]>(profile.primaryCrops || ['Onion', 'Soybean']);

  // Publish Purchase Requirement form
  const [reqCommodity, setReqCommodity] = useState('Onion');
  const [reqVariety, setReqVariety] = useState('Red');
  const [reqGrade, setReqGrade] = useState<'A' | 'B' | 'C'>('A');
  const [reqQty, setReqQty] = useState('150');
  const [reqPrice, setReqPrice] = useState('2750');
  const [reqDelivery, setReqDelivery] = useState(`${profile.district || 'Navi Mumbai'} APMC Hub`);
  const [reqDeadline, setReqDeadline] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 10);
    return d.toISOString().slice(0, 10);
  });
  const [reqNotes, setReqNotes] = useState('');

  // Counter-offer form
  const [counterPrice, setCounterPrice] = useState('');
  const [counterQty, setCounterQty] = useState('');
  const [counterNote, setCounterNote] = useState('');

  const loadBuyerWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      const [verReq, reqList, offList, lots, orders] = await Promise.all([
        profile.uid ? getMyBuyerVerification(profile.uid) : Promise.resolve(null),
        profile.uid ? listBuyerRequirements(profile.uid) : Promise.resolve([]),
        profile.uid ? listBuyerIncomingOffers(profile.uid) : Promise.resolve([]),
        listPublishedMarketplaceLots(),
        profile.uid ? listBuyerOrders(profile.uid) : Promise.resolve([]),
      ]);
      setVerificationReq(verReq);
      setMyRequirements(reqList);
      setIncomingOffers(offList);
      setLiveLots(lots);
      setLiveOrders(orders);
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
    loadBuyerWorkspace();
  }, [loadBuyerWorkspace]);

  const isVerifiedBuyer =
    profile.verificationStatus === 'verified' || verificationReq?.status === 'verified';

  const combinedLots = useMemo(() => {
    return [...liveLots, ...SAMPLE_COLLECTIVE_LOTS].filter((l) => {
      if (sourceFilter === 'live' && l.isSample) return false;
      if (sourceFilter === 'sample' && !l.isSample) return false;
      if (gradeFilter !== 'ALL' && l.grade !== gradeFilter) return false;
      return true;
    });
  }, [liveLots, sourceFilter, gradeFilter]);

  const handleSubmitVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const saved = await submitBuyerVerificationDetails(
        {
          businessName: bizName,
          contactName: bizContact,
          gstNumber: bizGst,
          apmcLicenseNumber: bizApmc,
          verificationDocName: bizDoc,
          registeredAddress: bizAddress,
          district: bizDistrict,
          state: bizState,
          preferredCommodities: bizCrops,
        },
        profile
      );
      setVerificationReq(saved);
      setVerifyModalOpen(false);
      pushToast('Verification Submitted', 'Sent to Admin KYC queue for review.');
    } catch (err) {
      pushToast('Submission Failed', err instanceof Error ? err.message : 'Error', 'warning');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePublishRequirement = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const created = await publishPurchaseRequirement(
        {
          commodity: reqCommodity,
          variety: reqVariety,
          grade: reqGrade,
          requiredQuantityQtl: Number(reqQty) || 100,
          targetPricePerQtl: Number(reqPrice) || 2500,
          deliveryLocation: reqDelivery,
          deadline: reqDeadline,
          notes: reqNotes,
        },
        { ...profile, verificationStatus: isVerifiedBuyer ? 'verified' : 'pending' }
      );
      setReqModalOpen(false);
      setReqNotes('');
      pushToast('Purchase Requirement Published', `${created.reqCode} is now visible to Farmers & FPOs.`);
      await loadBuyerWorkspace();
    } catch (err) {
      pushToast('Validation Error', err instanceof Error ? err.message : 'Error', 'warning');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOfferAction = async (
    offer: SellingOffer,
    action: 'accept' | 'reject'
  ) => {
    try {
      await respondToSellingOffer(offer, action, profile);
      pushToast(
        action === 'accept' ? 'Offer Agreed (External Settlement)' : 'Offer Declined'
      );
      await loadBuyerWorkspace();
    } catch (err) {
      pushToast('Action Failed', err instanceof Error ? err.message : 'Error', 'warning');
    }
  };

  const handleCounterSubmit = async (e: React.FormEvent) => {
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
      await loadBuyerWorkspace();
    } catch (err) {
      pushToast('Counter Failed', err instanceof Error ? err.message : 'Error', 'warning');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenInquiry = async (offer: SellingOffer) => {
    try {
      const thread = await openInquiryForOffer(offer);
      setActiveInquiry(thread);
    } catch (err) {
      pushToast('Inquiry Error', err instanceof Error ? err.message : 'Error', 'warning');
    }
  };

  const openBidModal = (lot: FirestoreCollectiveLot) => {
    if (lot.isSample) {
      pushToast(
        'Sample Showcase Lot',
        'Sample Showcase lots are read-only. Place bids on Live Published FPO / Farmer Group lots.',
        'info'
      );
      return;
    }
    setBiddingLot(lot);
    setBidPrice(String(lot.targetPricePerQtl));
  };

  const submitBid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!biddingLot) return;
    setSubmitting(true);
    try {
      const ord = await placeMarketplaceBid(
        biddingLot,
        Math.max(500, Number(bidPrice) || biddingLot.targetPricePerQtl),
        profile
      );
      setBiddingLot(null);
      pushToast('Bid Placed', `${ord.orderCode} sent to ${biddingLot.groupName}.`);
      await loadBuyerWorkspace();
    } catch (err) {
      pushToast('Bid Failed', err instanceof Error ? err.message : 'Error', 'warning');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelivery = async (order: MarketplaceOrder) => {
    try {
      await advanceMarketplaceOrder(order, 'delivered', profile);
      pushToast('Delivery Confirmed', `${order.orderCode} marked as delivered.`);
      await loadBuyerWorkspace();
    } catch (err) {
      pushToast('Update Failed', err instanceof Error ? err.message : 'Error', 'warning');
    }
  };

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#0B3B24]">{t.buyer.title}</h1>
            {isVerifiedBuyer ? (
              <Badge tone="emerald">
                <BadgeCheck className="h-3.5 w-3.5" /> Verified Buyer
              </Badge>
            ) : (
              <Badge tone="amber">Pending Admin Verification</Badge>
            )}
          </div>
          <p className="text-xs sm:text-sm text-[#4A6355] mt-0.5">{t.buyer.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadBuyerWorkspace}
            disabled={loading}
            className="min-h-[40px] px-3 rounded-xl border border-[#CFC9B8] bg-white text-xs font-bold text-[#0B3B24] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('orders')}
            className="min-h-[40px] px-3 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-xs font-bold text-amber-950 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>Orders &amp; Delivery</span>
          </button>

          <button
            type="button"
            onClick={() => setVerifyModalOpen(true)}
            className="min-h-[40px] px-3 rounded-xl border border-[#CFC9B8] bg-white text-xs font-bold text-[#0B3B24] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ClipboardCheck className="h-3.5 w-3.5" />
            <span>{verificationReq ? 'Business KYC Details' : 'Submit Business KYC'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!isVerifiedBuyer) {
                pushToast(
                  'Admin Verification Required',
                  'Submit business details and await Admin approval before publishing purchase requirements.',
                  'warning'
                );
                setVerifyModalOpen(true);
                return;
              }
              setReqModalOpen(true);
            }}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#0B3B24] hover:bg-[#14532D] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Publish Requirement</span>
          </button>
        </div>
      </div>

      {/* Verification Gate Banner */}
      {!isVerifiedBuyer && (
        <Card className="border-amber-300 bg-amber-50/85 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-amber-950">
            <ShieldAlert className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-extrabold">
                {verificationReq
                  ? `Admin Verification Status: ${verificationReq.status.toUpperCase()}`
                  : 'Complete Business Verification to Unlock Requirement Publishing'}
              </p>
              <p className="mt-0.5 text-amber-900">
                Verification badges and publishing crop purchase requirements unlock only after an Administrator reviews and approves your GSTIN &amp; APMC License.
                {verificationReq?.adminNote ? ` Admin note: ${verificationReq.adminNote}` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('orders')}
            className="min-h-[40px] px-3 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-xs font-bold text-amber-950 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>Orders &amp; Delivery</span>
          </button>

          <button
            type="button"
            onClick={() => setVerifyModalOpen(true)}
            className="min-h-[38px] px-3.5 rounded-xl bg-[#0B3B24] text-white text-xs font-bold shrink-0 cursor-pointer"
          >
            {verificationReq ? 'Update KYC' : 'Submit Business Details'}
          </button>
        </Card>
      )}

      {/* Buyer KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="My Purchase Demands"
          value={`${myRequirements.length}`}
          sublabel={`${myRequirements.filter((r) => r.status === 'open').length} open`}
          icon={<ShoppingBag className="h-4 w-4" />}
          tone="forest"
        />
        <StatCard
          label="Incoming Selling Offers"
          value={`${incomingOffers.length}`}
          trend={`${incomingOffers.filter((o) => o.status === 'negotiating').length} negotiating`}
          sublabel="From Farmers & FPOs"
          icon={<ArrowLeftRight className="h-4 w-4" />}
        />
        <StatCard
          label="Published Group Lots"
          value={`${liveLots.length}`}
          sublabel={`${SAMPLE_COLLECTIVE_LOTS.length} sample showcase`}
          icon={<PackageCheck className="h-4 w-4" />}
        />
        <StatCard
          label="Active Collective Orders"
          value={`${liveOrders.length}`}
          sublabel="Tracked in Firestore"
          icon={<Truck className="h-4 w-4" />}
          tone="amber"
        />
      </div>

      {/* Published Purchase Requirements + Incoming Selling Offers */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-[#0B3B24]">
              My Purchase Requirements ({myRequirements.length})
            </h2>
          </div>

          {myRequirements.length === 0 ? (
            <EmptyState
              title="No purchase requirements published"
              description={
                isVerifiedBuyer
                  ? 'Publish your commodity, variety, grade, required quintals, target price, and delivery deadline.'
                  : 'Get Admin-verified first, then publish purchase requirements for Farmers and FPOs.'
              }
              actionLabel={isVerifiedBuyer ? 'Publish Requirement' : 'Submit Business KYC'}
              onAction={() => (isVerifiedBuyer ? setReqModalOpen(true) : setVerifyModalOpen(true))}
            />
          ) : (
            <div className="space-y-2.5">
              {myRequirements.map((req) => (
                <div
                  key={req.id}
                  className="rounded-xl border border-[#EAE5D7] bg-[#FAF9F5] p-3.5 space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-[#0B3B24]">{req.reqCode}</span>
                    <Badge tone={req.status === 'fulfilled' ? 'emerald' : 'forest'}>
                      {req.status.replace('_', ' ')}
                    </Badge>
                  </div>
                  <div className="font-extrabold text-sm text-[#11241A]">
                    {req.commodity} · {req.variety} (Grade {req.grade})
                  </div>
                  <div className="text-[#4A6355]">
                    {req.agreedQuantityQtl}/{req.requiredQuantityQtl} Qtl agreed · Target ₹
                    {req.targetPricePerQtl.toLocaleString('en-IN')}/Qtl
                  </div>
                  <div className="text-[11px] text-[#5A7264]">
                    Delivery: {req.deliveryLocation} · Deadline: {req.deadline}
                  </div>
                  {req.status === 'open' && (
                    <button
                      type="button"
                      onClick={() => updateRequirementStatus(req.id, 'closed').then(loadBuyerWorkspace)}
                      className="text-[11px] font-bold text-rose-700 hover:underline cursor-pointer"
                    >
                      Close Requirement
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="lg:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-extrabold text-[#0B3B24]">
              Incoming Farmer &amp; FPO Selling Offers ({incomingOffers.length})
            </h2>
            <span className="text-[11px] font-semibold text-[#5A7264]">
              No online payment processed
            </span>
          </div>

          {incomingOffers.length === 0 ? (
            <EmptyState
              title="No incoming selling offers yet"
              description="Once you publish a purchase requirement, Farmers and FPO managers can submit offers and start inquiries."
            />
          ) : (
            <div className="space-y-2.5">
              {incomingOffers.map((off) => (
                <div
                  key={off.id}
                  className="rounded-xl border border-[#EAE5D7] bg-[#FAF9F5] p-3.5 space-y-2 text-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-extrabold text-[#0B3B24]">{off.offerCode}</span>
                        <span className="font-extrabold text-sm text-[#11241A]">
                          {off.commodity} · {off.variety} (Grade {off.grade})
                        </span>
                        {off.groupName && <Badge tone="forest">{off.groupName}</Badge>}
                      </div>
                      <p className="text-[#4A6355] mt-0.5">
                        From: <strong>{off.sellerName}</strong> ({off.sellerRole.toUpperCase()} ·{' '}
                        {off.sellerLocation}) · {off.reqCode}
                      </p>
                      <p className="font-bold text-[#11241A] mt-0.5 tabular-nums">
                        Offer: {off.offeredQuantityQtl} Qtl @ ₹
                        {off.offeredPricePerQtl.toLocaleString('en-IN')}/Qtl
                      </p>
                      {off.status === 'negotiating' && off.counterPricePerQtl && (
                        <p className="font-bold text-amber-800">
                          Counter ({off.lastUpdatedByRole.toUpperCase()}): {off.counterQuantityQtl}{' '}
                          Qtl @ ₹{off.counterPricePerQtl.toLocaleString('en-IN')}/Qtl
                        </p>
                      )}
                      {off.notes && <p className="text-[11px] text-[#5A7264] mt-0.5">{off.notes}</p>}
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
                    {(off.status === 'submitted' ||
                      (off.status === 'negotiating' && off.lastUpdatedByRole !== 'buyer')) && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleOfferAction(off, 'accept')}
                          className="min-h-[34px] px-3 rounded-lg bg-[#0B3B24] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Accept Offer
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCounterOffer(off);
                            setCounterPrice(
                              String(off.counterPricePerQtl || off.offeredPricePerQtl)
                            );
                            setCounterQty(
                              String(off.counterQuantityQtl || off.offeredQuantityQtl)
                            );
                            setCounterNote('');
                          }}
                          className="min-h-[34px] px-3 rounded-lg bg-amber-100 text-amber-950 text-[11px] font-bold cursor-pointer"
                        >
                          Counter-Offer
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOfferAction(off, 'reject')}
                          className="min-h-[34px] px-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Reject
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => handleOpenInquiry(off)}
                      className="min-h-[34px] px-3 rounded-lg border border-[#CFC9B8] bg-white text-[11px] font-bold text-[#0B3B24] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <MessageSquare className="h-3.5 w-3.5" /> Inquiry Chat
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Published Collective Lots (from Farmers & FPOs) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base sm:text-lg font-extrabold text-[#0B3B24]">
            {t.buyer.availableLots}
          </h2>
          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', 'live', 'sample'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSourceFilter(s)}
                className={`min-h-[34px] px-3 rounded-xl text-xs font-bold cursor-pointer ${
                  sourceFilter === s
                    ? 'bg-[#0B3B24] text-white'
                    : 'bg-white border border-[#D7D1C0] text-[#354E40]'
                }`}
              >
                {s === 'all' ? 'All Sources' : s === 'live' ? 'Live Registered' : 'Sample Showcase'}
              </button>
            ))}
            {(['ALL', 'A', 'B'] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGradeFilter(g)}
                className={`min-h-[34px] px-3 rounded-xl text-xs font-bold cursor-pointer ${
                  gradeFilter === g
                    ? 'bg-emerald-700 text-white'
                    : 'bg-white border border-[#D7D1C0] text-[#354E40]'
                }`}
              >
                {g === 'ALL' ? 'All Grades' : `Grade ${g}`}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {combinedLots.map((lot) => {
            const qtyAvailable = lot.collectedQtl > 0 ? lot.collectedQtl : lot.targetQtl;
            return (
              <Card key={lot.id} className="flex flex-col justify-between gap-3.5" padding="p-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-[11px] font-extrabold text-[#0B3B24] bg-[#EFECE4] px-2 py-0.5 rounded-md tabular-nums">
                      {lot.lotCode}
                    </span>
                    {lot.isSample ? (
                      <Badge tone="demo">
                        <FlaskConical className="h-3 w-3" /> SAMPLE SHOWCASE
                      </Badge>
                    ) : (
                      <Badge tone="emerald">
                        <Building2 className="h-3 w-3" />{' '}
                        {lot.groupKind === 'registered_fpo' ? 'REGISTERED FPO' : 'FARMER GROUP'}
                      </Badge>
                    )}
                  </div>

                  <div>
                    <h3 className="text-base font-extrabold text-[#11241A]">
                      {lot.crop} · {qtyAvailable} Qtl (Grade {lot.grade})
                    </h3>
                    <p className="text-xs font-semibold text-[#4A6355]">{lot.variety}</p>
                    <p className="text-[11px] text-[#5A7264] mt-0.5">
                      {lot.groupName} · {lot.district}, {lot.state}
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#FAF8F2] border border-[#EAE5D7] p-2.5 text-center">
                    <div>
                      <div className="text-[10px] font-bold text-[#5A7264]">Ask Price</div>
                      <div className="text-xs font-extrabold text-[#0B3B24] tabular-nums">
                        ₹{lot.targetPricePerQtl.toLocaleString('en-IN')}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold text-[#5A7264]">Pooled</div>
                      <div className="text-xs font-extrabold text-[#11241A] tabular-nums">
                        {lot.collectedQtl} Qtl
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold text-[#5A7264] flex items-center justify-center gap-0.5">
                        <Users className="h-3 w-3" /> Farmers
                      </div>
                      <div className="text-xs font-extrabold text-[#11241A] tabular-nums">
                        {lot.participatingFarmersCount}
                      </div>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openBidModal(lot)}
                  className={`w-full min-h-[44px] rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer ${
                    lot.isSample
                      ? 'bg-[#EFECE4] text-[#5A7264] hover:bg-[#E4DFD2]'
                      : 'bg-[#0B3B24] text-white hover:bg-[#14532D]'
                  }`}
                >
                  <Gavel className="h-4 w-4" />
                  <span>{lot.isSample ? 'Sample Preview Only' : t.buyer.placeBid}</span>
                </button>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Live Order Tracking + Benchmark Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card className="lg:col-span-6 space-y-3">
          <h2 className="text-base font-extrabold text-[#0B3B24]">
            Live Marketplace Order Tracking ({liveOrders.length})
          </h2>
          {liveOrders.length === 0 ? (
            <EmptyState
              title="No collective lot bids placed yet"
              description="Place a bid on any Live Registered FPO or Farmer Group lot above to track dispatch and delivery."
            />
          ) : (
            <div className="space-y-2.5">
              {liveOrders.map((ord) => (
                <div
                  key={ord.id}
                  className="rounded-xl border border-[#EAE5D7] bg-[#FAF9F5] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-extrabold text-[#0B3B24]">{ord.orderCode}</span>
                      <span className="text-sm font-bold text-[#11241A]">
                        {ord.crop} ({ord.quantityQtl} Qtl)
                      </span>
                    </div>
                    <p className="text-xs text-[#4A6355]">
                      {ord.groupName} · ₹{ord.bidPricePerQtl.toLocaleString('en-IN')}/Qtl
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-sm font-extrabold text-[#11241A] tabular-nums">
                      ₹{ord.totalAmount.toLocaleString('en-IN')}
                    </span>
                    <Badge tone={ord.status === 'delivered' || ord.status === 'settled' ? 'emerald' : 'amber'}>
                      <CheckCircle2 className="h-3 w-3" />
                      {ord.status.replace('_', ' ')}
                    </Badge>
                    {ord.status === 'in_transit' && (
                      <button
                        type="button"
                        onClick={() => handleConfirmDelivery(ord)}
                        className="min-h-[32px] px-2.5 rounded-lg bg-[#0B3B24] text-white text-[11px] font-bold cursor-pointer"
                      >
                        Confirm Delivery
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="lg:col-span-6 space-y-3">
          <DemoBanner compact />
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-[#0B3B24]">{t.buyer.procurementChart}</h2>
            <Badge tone="demo">{t.demoBadge}</Badge>
          </div>
          <ComparisonBarChart
            primaryLabel="Direct FPO Contract (₹/Qtl)"
            secondaryLabel="Traditional Multi-Layer Mandi Landed Cost"
            data={[
              { label: 'Onion (Nashik)', primary: 2890, secondary: 3040, unit: '₹' },
              { label: 'Soybean (Latur)', primary: 5150, secondary: 5380, unit: '₹' },
              { label: 'Wheat (Pune)', primary: 2920, secondary: 3110, unit: '₹' },
              { label: 'Tur (Akola)', primary: 8120, secondary: 8490, unit: '₹' },
            ]}
          />
        </Card>
      </div>

      {/* Modal: Submit Business Verification Details */}
      <Modal
        open={verifyModalOpen}
        onClose={() => setVerifyModalOpen(false)}
        title="Buyer Business Verification (Admin Review)"
        subtitle="Only Admin-verified buyers display verified badges and publish purchase requirements."
      >
        <form onSubmit={handleSubmitVerification} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">Business Name *</label>
              <input
                type="text"
                required
                value={bizName}
                onChange={(e) => setBizName(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">Contact Name *</label>
              <input
                type="text"
                required
                value={bizContact}
                onChange={(e) => setBizContact(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">GSTIN *</label>
              <input
                type="text"
                required
                value={bizGst}
                onChange={(e) => setBizGst(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">APMC License *</label>
              <input
                type="text"
                required
                value={bizApmc}
                onChange={(e) => setBizApmc(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold uppercase"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#11241A] mb-1">Registered Address *</label>
            <input
              type="text"
              required
              value={bizAddress}
              onChange={(e) => setBizAddress(e.target.value)}
              className="w-full min-h-[40px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">District *</label>
              <input
                type="text"
                required
                value={bizDistrict}
                onChange={(e) => setBizDistrict(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">State *</label>
              <input
                type="text"
                required
                value={bizState}
                onChange={(e) => setBizState(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#11241A] mb-1">Document Reference</label>
            <input
              type="text"
              value={bizDoc}
              onChange={(e) => setBizDoc(e.target.value)}
              className="w-full min-h-[40px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#11241A] mb-1">Preferred Commodities</label>
            <div className="flex flex-wrap gap-1.5">
              {CROP_OPTIONS.map((c) => {
                const active = bizCrops.includes(c);
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() =>
                      setBizCrops((prev) =>
                        prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]
                      )
                    }
                    className={`min-h-[30px] px-2.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                      active
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-[#FAF9F5] text-[#354E40] border-[#D7D1C0]'
                    }`}
                  >
                    {c}
                  </button>
                );
              })}
            </div>
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[44px] rounded-xl bg-[#0B3B24] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Submit for Admin Verification</span>
          </button>
        </form>
      </Modal>

      {/* Modal: Publish Crop Purchase Requirement */}
      <Modal
        open={reqModalOpen}
        onClose={() => setReqModalOpen(false)}
        title="Publish Crop Purchase Requirement"
        subtitle="Backend-validated demand visible to Farmers & FPOs."
      >
        <form onSubmit={handlePublishRequirement} className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">Commodity *</label>
              <select
                value={reqCommodity}
                onChange={(e) => setReqCommodity(e.target.value)}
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
                value={reqVariety}
                onChange={(e) => setReqVariety(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">Grade *</label>
              <select
                value={reqGrade}
                onChange={(e) => setReqGrade(e.target.value as 'A' | 'B' | 'C')}
                className="w-full min-h-[42px] px-2.5 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
              >
                <option value="A">Grade A</option>
                <option value="B">Grade B</option>
                <option value="C">Grade C</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">Required Qtl *</label>
              <input
                type="number"
                min={1}
                required
                value={reqQty}
                onChange={(e) => setReqQty(e.target.value)}
                className="w-full min-h-[42px] px-2.5 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">Target ₹/Qtl *</label>
              <input
                type="number"
                min={100}
                required
                value={reqPrice}
                onChange={(e) => setReqPrice(e.target.value)}
                className="w-full min-h-[42px] px-2.5 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">
                Delivery Location *
              </label>
              <input
                type="text"
                required
                value={reqDelivery}
                onChange={(e) => setReqDelivery(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">Deadline *</label>
              <input
                type="date"
                required
                value={reqDeadline}
                onChange={(e) => setReqDeadline(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#11241A] mb-1">Quality / Delivery Notes</label>
            <input
              type="text"
              value={reqNotes}
              onChange={(e) => setReqNotes(e.target.value)}
              placeholder="Moisture < 11%, 50kg mesh bags..."
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
            />
          </div>

          <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5 text-[11px] text-amber-950 flex items-start gap-2">
            <Info className="h-3.5 w-3.5 text-amber-700 shrink-0 mt-0.5" />
            <span>
              Settlement occurs externally after physical inspection; MANDISETU does not process online payments.
            </span>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[46px] rounded-xl bg-[#0B3B24] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Publish Purchase Requirement</span>
          </button>
        </form>
      </Modal>

      {/* Modal: Buyer Counter-Offer */}
      <Modal
        open={Boolean(counterOffer)}
        onClose={() => setCounterOffer(null)}
        title={`Counter-Offer · ${counterOffer?.offerCode ?? ''}`}
      >
        <form onSubmit={handleCounterSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">Counter Price (₹/Qtl)</label>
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
              <label className="block text-xs font-bold text-[#11241A] mb-1">Counter Qty (Qtl)</label>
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
            <label className="block text-xs font-bold text-[#11241A] mb-1">Note</label>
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
            Send Counter-Offer
          </button>
        </form>
      </Modal>

      {/* Modal: Bid on Collective Lot */}
      <Modal
        open={Boolean(biddingLot)}
        onClose={() => setBiddingLot(null)}
        title={`Place Bid · ${biddingLot?.lotCode ?? ''}`}
        subtitle={`${biddingLot?.groupName ?? ''} · ${biddingLot?.crop ?? ''}`}
      >
        <form onSubmit={submitBid} className="space-y-4">
          <div className="rounded-xl bg-[#F7F5EF] p-3 text-xs space-y-1">
            <div className="flex justify-between">
              <span className="text-[#4A6355]">Group Target Price:</span>
              <span className="font-bold text-[#11241A]">
                ₹{biddingLot?.targetPricePerQtl.toLocaleString('en-IN')}/Qtl
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#4A6355]">Lot Quantity:</span>
              <span className="font-bold text-[#11241A]">
                {(biddingLot?.collectedQtl || biddingLot?.targetQtl || 0)} Qtl
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#11241A] mb-1.5">
              Your Offer Price (₹ / Quintal)
            </label>
            <input
              type="number"
              min={500}
              required
              value={bidPrice}
              onChange={(e) => setBidPrice(e.target.value)}
              className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#CFC9B8] bg-white text-base font-extrabold text-[#0B3B24]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[46px] rounded-xl bg-[#0B3B24] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Submit Marketplace Bid</span>
          </button>
        </form>
      </Modal>

      {/* Secure 1-to-1 Inquiry Modal */}
      <InquiryModal inquiry={activeInquiry} onClose={() => setActiveInquiry(null)} />
    </div>
  );
}
