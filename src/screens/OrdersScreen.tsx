import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  FileText,
  Handshake,
  MapPin,
  PackageCheck,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  acceptUnifiedOrderOffer,
  cancelUnifiedOrder,
  confirmOrderDelivery,
  confirmTransactionCompleted,
  createSellingRequestOrder,
  downloadOrderReceipt,
  getStatusLabel,
  listOpenSellingRequests,
  listOrdersForUser,
  markProduceCollected,
  ORDER_TIMELINE_STEPS,
  reportOrderDispute,
  resolveOrderDispute,
  scheduleUnifiedOrderPickup,
  submitOfferOnSellingRequest,
} from '../services/orderManagementService';
import type {
  OrderDisputeCategory,
  OrderSettlementMethod,
  UnifiedOrder,
  UnifiedOrderStatus,
} from '../types/mandisetu';

type StatusFilter = 'all' | 'active' | 'completed' | 'disputed' | 'cancelled';
type ViewTab = 'my_orders' | 'open_requests';

const STATUS_BADGE_STYLES: Record<UnifiedOrderStatus, string> = {
  request_submitted: 'bg-sky-50 text-sky-800 border-sky-200',
  offer_received: 'bg-amber-50 text-amber-800 border-amber-200',
  offer_accepted: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  pickup_scheduled: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  produce_collected: 'bg-violet-50 text-violet-800 border-violet-200',
  delivery_confirmed: 'bg-teal-50 text-teal-800 border-teal-200',
  transaction_completed: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  cancelled: 'bg-stone-100 text-stone-700 border-stone-300',
  disputed: 'bg-rose-50 text-rose-800 border-rose-300',
};

const SOURCE_LABELS: Record<UnifiedOrder['sourceType'], string> = {
  selling_request: 'Direct Selling Request',
  buyer_requirement_offer: 'Buyer Requirement Offer',
  collective_lot: 'Collective FPO Lot',
};

export const OrdersScreen: React.FC = () => {
  const { t, profile, isAuthenticated, navigate } = useApp();
  const user = isAuthenticated ? profile : null;
  const setScreen = navigate;

  const [orders, setOrders] = useState<UnifiedOrder[]>([]);
  const [openRequests, setOpenRequests] = useState<UnifiedOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [busyAction, setBusyAction] = useState(false);

  const [viewTab, setViewTab] = useState<ViewTab>('my_orders');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  // New Selling Request Modal state
  const [showNewRequestModal, setShowNewRequestModal] = useState(false);
  const [reqCrop, setReqCrop] = useState('Onion');
  const [reqVariety, setReqVariety] = useState('Bhima Shakti Red');
  const [reqGrade, setReqGrade] = useState<'A' | 'B' | 'C'>('A');
  const [reqQty, setReqQty] = useState('45');
  const [reqPrice, setReqPrice] = useState('2350');
  const [reqLocation, setReqLocation] = useState(
    profile?.district ? `${profile.district} APMC Yard` : 'Lasalgaon, Nashik'
  );
  const [reqNote, setReqNote] = useState('');

  // Action Inputs
  const [offerPriceInput, setOfferPriceInput] = useState('');
  const [offerNoteInput, setOfferNoteInput] = useState('');
  const [pickupDate, setPickupDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [pickupVehicle, setPickupVehicle] = useState('');
  const [pickupNote, setPickupNote] = useState('');
  const [collectionRef, setCollectionRef] = useState('');
  const [collectionNote, setCollectionNote] = useState('');
  const [deliveryNote, setDeliveryNote] = useState('');
  const [settlementRef, setSettlementRef] = useState('');
  const [settlementMethod, setSettlementMethod] = useState<OrderSettlementMethod>('bank_transfer');
  const [settlementNote, setSettlementNote] = useState('');

  // Cancel & Dispute Modals
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [showDisputeModal, setShowDisputeModal] = useState(false);
  const [disputeCategory, setDisputeCategory] = useState<OrderDisputeCategory>('quality_mismatch');
  const [disputeReason, setDisputeReason] = useState('');
  const [disputeDescription, setDisputeDescription] = useState('');
  const [resolveNote, setResolveNote] = useState('');
  const [resolveStatus, setResolveStatus] = useState<UnifiedOrderStatus>('offer_accepted');

  const canBrowseOpenRequests =
    user?.role === 'fpo' || (user?.role === 'buyer' && user?.verificationStatus === 'verified');

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const myList = await listOrdersForUser(user);
      setOrders(myList);

      if (canBrowseOpenRequests) {
        const openList = await listOpenSellingRequests();
        setOpenRequests(openList.filter((o) => o.sellerUid !== user.uid));
      } else {
        setOpenRequests([]);
      }

      setSelectedOrderId((prev) => {
        const activePool = viewTab === 'open_requests' && canBrowseOpenRequests ? openRequests : myList;
        if (prev && myList.some((o) => o.id === prev)) return prev;
        if (prev && activePool.some((o) => o.id === prev)) return prev;
        return myList[0]?.id || null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load orders.');
    } finally {
      setLoading(false);
    }
  }, [user, canBrowseOpenRequests]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeList = useMemo(() => {
    const source = viewTab === 'open_requests' && canBrowseOpenRequests ? openRequests : orders;
    return source.filter((ord) => {
      if (statusFilter === 'completed' && ord.status !== 'transaction_completed') return false;
      if (statusFilter === 'disputed' && ord.status !== 'disputed') return false;
      if (statusFilter === 'cancelled' && ord.status !== 'cancelled') return false;
      if (
        statusFilter === 'active' &&
        (ord.status === 'transaction_completed' ||
          ord.status === 'cancelled' ||
          ord.status === 'disputed')
      ) {
        return false;
      }

      if (searchTerm.trim()) {
        const q = searchTerm.trim().toLowerCase();
        const hay = [
          ord.orderCode,
          ord.crop,
          ord.variety,
          ord.sellerName,
          ord.buyerBusinessName || '',
          ord.buyerName || '',
          ord.marketOrDeliveryLocation,
          ord.groupName || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, openRequests, viewTab, canBrowseOpenRequests, statusFilter, searchTerm]);

  const selectedOrder = useMemo(() => {
    return (
      orders.find((o) => o.id === selectedOrderId) ||
      openRequests.find((o) => o.id === selectedOrderId) ||
      activeList[0] ||
      null
    );
  }, [orders, openRequests, activeList, selectedOrderId]);

  useEffect(() => {
    if (selectedOrder?.status === 'disputed') {
      setResolveStatus(selectedOrder.previousStatusBeforeDispute || 'offer_accepted');
    }
    if (selectedOrder && !offerPriceInput) {
      setOfferPriceInput(String(selectedOrder.expectedPricePerQtl || 2200));
    }
  }, [selectedOrder?.id]);

  const stats = useMemo(() => {
    const total = orders.length;
    const active = orders.filter(
      (o) =>
        o.status !== 'transaction_completed' &&
        o.status !== 'cancelled' &&
        o.status !== 'disputed'
    ).length;
    const completed = orders.filter((o) => o.status === 'transaction_completed').length;
    const exceptions = orders.filter(
      (o) => o.status === 'disputed' || o.status === 'cancelled'
    ).length;
    return { total, active, completed, exceptions };
  }, [orders]);

  const handleCreateSellingRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setBusyAction(true);
    setError('');
    setFeedback('');
    try {
      const created = await createSellingRequestOrder(user, {
        crop: reqCrop,
        variety: reqVariety,
        grade: reqGrade,
        quantityQtl: Number(reqQty),
        expectedPricePerQtl: Number(reqPrice),
        marketOrDeliveryLocation: reqLocation,
        note: reqNote,
      });
      setShowNewRequestModal(false);
      setReqNote('');
      setViewTab('my_orders');
      setSelectedOrderId(created.id);
      setFeedback(`Selling Request ${created.orderCode} created.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create selling request.');
    } finally {
      setBusyAction(false);
    }
  };

  const runOrderMutation = async (
    action: () => Promise<UnifiedOrder>,
    successMsg: (updated: UnifiedOrder) => string
  ) => {
    setBusyAction(true);
    setError('');
    setFeedback('');
    try {
      const updated = await action();
      setFeedback(successMsg(updated));
      await loadData();
      setViewTab('my_orders');
      setSelectedOrderId(updated.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Order update failed.');
    } finally {
      setBusyAction(false);
    }
  };

  if (!user) {
    return (
      <div className="bg-white rounded-2xl border border-stone-200 p-8 text-center">
        <ClipboardList className="h-10 w-10 text-emerald-700 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-stone-900">Sign In Required</h2>
        <p className="text-sm text-stone-600 mt-1 mb-4">
          Sign in as a Farmer, Buyer, FPO Manager, or Admin to manage orders and receipts.
        </p>
        <button
          type="button"
          onClick={() => setScreen('auth')}
          className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800"
        >
          Go to Login
        </button>
      </div>
    );
  }

  const getStepIndex = (status: UnifiedOrderStatus): number => {
    if (status === 'cancelled' || status === 'disputed') return -1;
    return ORDER_TIMELINE_STEPS.findIndex((s) => s.status === status);
  };

  const renderActions = (order: UnifiedOrder) => {
    const isSellerOrFpo =
      user.uid === order.sellerUid ||
      (order.fpoManagerUid ? user.uid === order.fpoManagerUid : false);
    const isBuyer = user.uid === order.buyerUid;
    const isAdmin = user.role === 'admin';
    const isParticipant =
      Boolean(user.uid && order.participantUids.includes(user.uid)) || isAdmin;

    const canSubmitInitialOffer =
      order.status === 'request_submitted' &&
      order.sellerUid !== user.uid &&
      canBrowseOpenRequests;

    const canAcceptOffer =
      order.status === 'offer_received' &&
      (isSellerOrFpo ||
        (order.sourceType === 'buyer_requirement_offer' && isBuyer) ||
        isAdmin);

    const canSchedulePickup = order.status === 'offer_accepted' && isParticipant;
    const canMarkCollected = order.status === 'pickup_scheduled' && isParticipant;
    const canConfirmDelivery =
      order.status === 'produce_collected' && (isBuyer || isAdmin);
    const canCompleteTransaction =
      order.status === 'delivery_confirmed' && (isSellerOrFpo || isAdmin);

    const canCancel =
      isParticipant &&
      ['request_submitted', 'offer_received', 'offer_accepted', 'pickup_scheduled'].includes(
        order.status
      );
    const canReportDispute =
      isParticipant && order.status !== 'cancelled' && order.status !== 'disputed';

    return (
      <div className="space-y-4">
        {canSubmitInitialOffer && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 space-y-3">
            <h4 className="text-sm font-bold text-amber-950 flex items-center gap-2">
              <Send className="h-4 w-4 text-amber-700" />
              Place Verified Purchase Offer
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Offer Price (Rs / Qtl)
                </label>
                <input
                  type="number"
                  min={100}
                  value={offerPriceInput}
                  onChange={(e) => setOfferPriceInput(e.target.value)}
                  placeholder="e.g. 2400"
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Offer Note (Optional)
                </label>
                <input
                  type="text"
                  value={offerNoteInput}
                  onChange={(e) => setOfferNoteInput(e.target.value)}
                  placeholder="Pickup terms or moisture spec"
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white text-sm"
                />
              </div>
            </div>
            <button
              type="button"
              disabled={busyAction}
              onClick={() =>
                runOrderMutation(
                  () =>
                    submitOfferOnSellingRequest(user, order.id, {
                      offerPricePerQtl: Number(offerPriceInput),
                      note: offerNoteInput,
                    }),
                  (u) => `Offer placed on ${u.orderCode} at Rs ${u.agreedPricePerQtl}/Qtl.`
                )
              }
              className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 disabled:opacity-50"
            >
              Submit Purchase Offer
            </button>
          </div>
        )}

        {canAcceptOffer && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-bold text-emerald-950 flex items-center gap-2">
                <Handshake className="h-4 w-4 text-emerald-700" />
                Offer Pending Acceptance
              </h4>
              <p className="text-xs text-emerald-800 mt-0.5">
                Agreed amount estimate: Rs{' '}
                {(
                  order.totalAmount ??
                  Math.round(order.quantityQtl * (order.agreedPricePerQtl || order.expectedPricePerQtl || 0))
                ).toLocaleString('en-IN')}{' '}
                for {order.quantityQtl} Qtl.
              </p>
            </div>
            <button
              type="button"
              disabled={busyAction}
              onClick={() =>
                runOrderMutation(
                  () => acceptUnifiedOrderOffer(user, order.id),
                  (u) => `Offer accepted for ${u.orderCode}. Proceed to schedule pickup.`
                )
              }
              className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 disabled:opacity-50 shrink-0"
            >
              Accept Offer
            </button>
          </div>
        )}

        {canSchedulePickup && (
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 space-y-3">
            <h4 className="text-sm font-bold text-indigo-950 flex items-center gap-2">
              <Calendar className="h-4 w-4 text-indigo-700" />
              Schedule Produce Pickup
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Pickup Date
                </label>
                <input
                  type="date"
                  value={pickupDate}
                  onChange={(e) => setPickupDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Vehicle / Transporter
                </label>
                <input
                  type="text"
                  value={pickupVehicle}
                  onChange={(e) => setPickupVehicle(e.target.value)}
                  placeholder="MH-15-TR-4421 / Eicher"
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Dispatch Note
                </label>
                <input
                  type="text"
                  value={pickupNote}
                  onChange={(e) => setPickupNote(e.target.value)}
                  placeholder="Morning slot 8 AM"
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white text-sm"
                />
              </div>
            </div>
            <button
              type="button"
              disabled={busyAction}
              onClick={() =>
                runOrderMutation(
                  () =>
                    scheduleUnifiedOrderPickup(user, order.id, {
                      pickupScheduleDate: pickupDate,
                      pickupVehicleInfo: pickupVehicle,
                      note: pickupNote,
                    }),
                  (u) => `Pickup scheduled on ${u.pickupScheduleDate} for ${u.orderCode}.`
                )
              }
              className="px-4 py-2 rounded-xl bg-indigo-700 text-white text-sm font-semibold hover:bg-indigo-800 disabled:opacity-50"
            >
              Confirm Pickup Schedule
            </button>
          </div>
        )}

        {canMarkCollected && (
          <div className="rounded-xl border border-violet-200 bg-violet-50/60 p-4 space-y-3">
            <h4 className="text-sm font-bold text-violet-950 flex items-center gap-2">
              <Truck className="h-4 w-4 text-violet-700" />
              Record Produce Collection
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Weighbridge / Collection Slip Ref
                </label>
                <input
                  type="text"
                  value={collectionRef}
                  onChange={(e) => setCollectionRef(e.target.value)}
                  placeholder="WB-2026-9912"
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Collection & Weight Note
                </label>
                <input
                  type="text"
                  value={collectionNote}
                  onChange={(e) => setCollectionNote(e.target.value)}
                  placeholder="Net weight verified"
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white text-sm"
                />
              </div>
            </div>
            <button
              type="button"
              disabled={busyAction}
              onClick={() =>
                runOrderMutation(
                  () =>
                    markProduceCollected(user, order.id, {
                      collectionReceiptRef: collectionRef,
                      note: collectionNote,
                    }),
                  (u) => `Produce marked collected for ${u.orderCode}.`
                )
              }
              className="px-4 py-2 rounded-xl bg-violet-700 text-white text-sm font-semibold hover:bg-violet-800 disabled:opacity-50"
            >
              Mark Produce Collected
            </button>
          </div>
        )}

        {order.status === 'produce_collected' && !canConfirmDelivery && (
          <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs text-stone-700 flex items-center gap-2">
            <Clock className="h-4 w-4 text-amber-600 shrink-0" />
            Waiting for Buyer ({order.buyerBusinessName || order.buyerName}) to inspect and confirm delivery receipt.
          </div>
        )}

        {canConfirmDelivery && (
          <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-4 space-y-3">
            <h4 className="text-sm font-bold text-teal-950 flex items-center gap-2">
              <PackageCheck className="h-4 w-4 text-teal-700" />
              Buyer Delivery Confirmation
            </h4>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Inspection & Receipt Note
              </label>
              <input
                type="text"
                value={deliveryNote}
                onChange={(e) => setDeliveryNote(e.target.value)}
                placeholder="Received full quantity in good Grade A condition"
                className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white text-sm"
              />
            </div>
            <button
              type="button"
              disabled={busyAction}
              onClick={() =>
                runOrderMutation(
                  () => confirmOrderDelivery(user, order.id, deliveryNote),
                  (u) => `Delivery confirmed for ${u.orderCode}. Seller/FPO can now verify settlement.`
                )
              }
              className="px-4 py-2 rounded-xl bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 disabled:opacity-50"
            >
              Confirm Delivery Receipt
            </button>
          </div>
        )}

        {order.status === 'delivery_confirmed' && !canCompleteTransaction && (
          <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs text-stone-700 flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0" />
            Delivery confirmed. Waiting for Seller / FPO Manager ({order.sellerName}) to verify external settlement receipt before completing transaction.
          </div>
        )}

        {canCompleteTransaction && (
          <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 space-y-3">
            <h4 className="text-sm font-bold text-emerald-950 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-700" />
              Confirm Verified Settlement & Complete Transaction
            </h4>
            <p className="text-xs text-emerald-900">
              MANDISETU does not auto-process online payments. Enter the verified UTR, NEFT, UPI, or APMC settlement reference only after funds are received.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Settlement Method
                </label>
                <select
                  value={settlementMethod}
                  onChange={(e) => setSettlementMethod(e.target.value as OrderSettlementMethod)}
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white text-sm"
                >
                  <option value="bank_transfer">Bank Transfer (NEFT/RTGS/IMPS)</option>
                  <option value="upi">UPI Reference</option>
                  <option value="fpo_settlement">FPO Settlement Batch</option>
                  <option value="apmc_mandi_receipt">APMC Mandi Patti</option>
                  <option value="other">Other Verified Mode</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Settlement Reference / UTR *
                </label>
                <input
                  type="text"
                  value={settlementRef}
                  onChange={(e) => setSettlementRef(e.target.value)}
                  placeholder="e.g. UTR-HDFC202699182"
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Verification Note
                </label>
                <input
                  type="text"
                  value={settlementNote}
                  onChange={(e) => setSettlementNote(e.target.value)}
                  placeholder="Funds credited to account"
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white text-sm"
                />
              </div>
            </div>
            <button
              type="button"
              disabled={busyAction}
              onClick={() =>
                runOrderMutation(
                  () =>
                    confirmTransactionCompleted(user, order.id, {
                      settlementReference: settlementRef,
                      settlementMethod,
                      settlementNote,
                    }),
                  (u) => `Transaction ${u.orderCode} verified and completed!`
                )
              }
              className="px-4 py-2 rounded-xl bg-emerald-800 text-white text-sm font-semibold hover:bg-emerald-900 disabled:opacity-50"
            >
              Verify Settlement & Complete Order
            </button>
          </div>
        )}

        {order.status === 'disputed' && isAdmin && (
          <div className="rounded-xl border border-rose-300 bg-rose-50 p-4 space-y-3">
            <h4 className="text-sm font-bold text-rose-950 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-rose-700" />
              Admin Dispute Resolution
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Restore / Set Order Status
                </label>
                <select
                  value={resolveStatus}
                  onChange={(e) => setResolveStatus(e.target.value as UnifiedOrderStatus)}
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white text-sm"
                >
                  <option value="offer_accepted">Offer Accepted</option>
                  <option value="pickup_scheduled">Pickup Scheduled</option>
                  <option value="produce_collected">Produce Collected</option>
                  <option value="delivery_confirmed">Delivery Confirmed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Admin Resolution Summary *
                </label>
                <input
                  type="text"
                  value={resolveNote}
                  onChange={(e) => setResolveNote(e.target.value)}
                  placeholder="Mediation decision recorded"
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white text-sm"
                />
              </div>
            </div>
            <button
              type="button"
              disabled={busyAction}
              onClick={() =>
                runOrderMutation(
                  () =>
                    resolveOrderDispute(user, order.id, {
                      resolutionNote: resolveNote,
                      nextStatus: resolveStatus,
                    }),
                  (u) => `Dispute resolved for ${u.orderCode}.`
                )
              }
              className="px-4 py-2 rounded-xl bg-rose-700 text-white text-sm font-semibold hover:bg-rose-800 disabled:opacity-50"
            >
              Resolve Dispute
            </button>
          </div>
        )}

        {/* Secondary Cancel / Dispute / Receipt Controls */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-stone-200">
          <button
            type="button"
            onClick={() => downloadOrderReceipt(order)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-stone-900 text-white text-xs font-semibold hover:bg-stone-800"
          >
            <Download className="h-3.5 w-3.5" />
            {order.status === 'transaction_completed'
              ? t.ordersUi.downloadVerified
              : t.ordersUi.downloadSummary}
          </button>

          {canCancel && (
            <button
              type="button"
              onClick={() => {
                setCancelReason('');
                setShowCancelModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-300 bg-white text-stone-700 text-xs font-semibold hover:bg-stone-100 cursor-pointer"
            >
              <XCircle className="h-3.5 w-3.5" />
              {t.ordersUi.cancelOrder}
            </button>
          )}

          {canReportDispute && (
            <button
              type="button"
              onClick={() => {
                setDisputeReason('');
                setDisputeDescription('');
                setShowDisputeModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-300 bg-rose-50 text-rose-800 text-xs font-semibold hover:bg-rose-100 cursor-pointer"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              {t.ordersUi.reportDispute}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5 pb-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-br from-emerald-950 via-emerald-900 to-green-900 rounded-2xl p-5 text-white shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-white/10 text-emerald-100 text-[11px] font-semibold mb-2">
              <ClipboardList className="h-3.5 w-3.5" />
              {t.ordersUi.badge}
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
              {t.ordersUi.title}
            </h1>
            <p className="text-xs sm:text-sm text-emerald-100/90 mt-1">
              {t.ordersUi.subtitle}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={loadData}
              disabled={loading}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              {t.ordersUi.refresh}
            </button>
            {(user.role === 'farmer' || user.role === 'fpo') && (
              <button
                type="button"
                onClick={() => setShowNewRequestModal(true)}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 text-xs font-bold shadow-sm cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                {t.ordersUi.newRequestBtn}
              </button>
            )}
          </div>
        </div>

        {/* Metrics Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4">
          <div className="rounded-xl bg-white/10 px-3.5 py-2.5">
            <div className="text-[11px] text-emerald-200 font-medium">{t.ordersUi.totalOrders}</div>
            <div className="text-lg font-bold">{stats.total}</div>
          </div>
          <div className="rounded-xl bg-white/10 px-3.5 py-2.5">
            <div className="text-[11px] text-emerald-200 font-medium">{t.ordersUi.activePipeline}</div>
            <div className="text-lg font-bold">{stats.active}</div>
          </div>
          <div className="rounded-xl bg-white/10 px-3.5 py-2.5">
            <div className="text-[11px] text-emerald-200 font-medium">{t.ordersUi.completed}</div>
            <div className="text-lg font-bold">{stats.completed}</div>
          </div>
          <div className="rounded-xl bg-white/10 px-3.5 py-2.5">
            <div className="text-[11px] text-emerald-200 font-medium">{t.ordersUi.disputedCancelled}</div>
            <div className="text-lg font-bold">{stats.exceptions}</div>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 flex items-center justify-between gap-2">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')} aria-label="Dismiss error">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 flex items-center justify-between gap-2">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback('')} aria-label="Dismiss notice">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Navigation Tabs + Filters */}
      <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setViewTab('my_orders')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                viewTab === 'my_orders'
                  ? 'bg-emerald-800 text-white'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              {t.ordersUi.myOrders} ({orders.length})
            </button>
            {canBrowseOpenRequests && (
              <button
                type="button"
                onClick={() => setViewTab('open_requests')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  viewTab === 'open_requests'
                    ? 'bg-emerald-800 text-white'
                    : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                }`}
              >
                {t.ordersUi.openRequests} ({openRequests.length})
              </button>
            )}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="h-4 w-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t.ordersUi.searchPlaceholder}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-200 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>
        </div>

        {viewTab === 'my_orders' && (
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', t.ordersUi.filterAll],
                ['active', t.ordersUi.filterActive],
                ['completed', t.ordersUi.filterCompleted],
                ['disputed', t.ordersUi.filterDisputed],
                ['cancelled', t.ordersUi.filterCancelled],
              ] as [StatusFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                  statusFilter === key
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main Split View */}
      {loading && orders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-stone-200 p-8 text-center text-sm text-stone-500">
          Loading...
        </div>
      ) : activeList.length === 0 ? (
        <div className="bg-white rounded-2xl border border-stone-200 p-8 text-center space-y-3">
          <ClipboardList className="h-10 w-10 text-stone-300 mx-auto" />
          <div className="text-sm font-bold text-stone-800">
            {t.ordersUi.emptyTitle}
          </div>
          <p className="text-xs text-stone-500 max-w-md mx-auto">
            {t.ordersUi.emptyDesc}
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            {(user.role === 'farmer' || user.role === 'fpo') && (
              <button
                type="button"
                onClick={() => setShowNewRequestModal(true)}
                className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer"
              >
                {t.ordersUi.newRequestBtn}
              </button>
            )}
            <button
              type="button"
              onClick={() => setScreen('marketplace')}
              className="px-4 py-2 rounded-xl border border-stone-300 bg-white text-stone-700 text-xs font-semibold hover:bg-stone-50"
            >
              Browse Buyer Demands
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left Order Cards List */}
          <div className="lg:col-span-5 space-y-2.5">
            {activeList.map((ord) => {
              const isSelected = selectedOrder?.id === ord.id;
              const pricePerQtl = ord.agreedPricePerQtl || ord.expectedPricePerQtl || 0;
              const total = ord.totalAmount ?? Math.round(ord.quantityQtl * pricePerQtl);

              return (
                <button
                  key={ord.id}
                  type="button"
                  onClick={() => {
                    setSelectedOrderId(ord.id);
                    setOfferPriceInput(String(ord.expectedPricePerQtl || 2200));
                  }}
                  className={`w-full text-left rounded-2xl border p-4 transition ${
                    isSelected
                      ? 'bg-emerald-50/60 border-emerald-500 shadow-sm ring-1 ring-emerald-500'
                      : 'bg-white border-stone-200 hover:border-emerald-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] font-mono font-bold text-emerald-800 truncate">
                        {ord.orderCode}
                      </div>
                      <div className="text-sm font-bold text-stone-900 mt-0.5 truncate">
                        {ord.crop} · {ord.variety} (Grade {ord.grade})
                      </div>
                    </div>
                    <span
                      className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                        STATUS_BADGE_STYLES[ord.status]
                      }`}
                    >
                      {getStatusLabel(ord.status)}
                    </span>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600">
                    <span>
                      <strong>{ord.quantityQtl} Qtl</strong> @ Rs{' '}
                      {pricePerQtl.toLocaleString('en-IN')}/Qtl
                    </span>
                    <span className="font-bold text-stone-900">
                      Rs {total.toLocaleString('en-IN')}
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-stone-500">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3" />
                      {ord.marketOrDeliveryLocation}
                    </span>
                    <span>· {SOURCE_LABELS[ord.sourceType]}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Order Inspector */}
          {selectedOrder && (
            <div className="lg:col-span-7 bg-white rounded-2xl border border-stone-200 p-4 sm:p-5 space-y-5">
              {/* Top Details */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-stone-100 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded-md bg-stone-100 text-stone-800">
                      {selectedOrder.orderCode}
                    </span>
                    <span className="text-xs text-stone-500">
                      {SOURCE_LABELS[selectedOrder.sourceType]}
                    </span>
                    {selectedOrder.sourceRefCode && (
                      <span className="text-xs text-emerald-700 font-medium">
                        Ref: {selectedOrder.sourceRefCode}
                      </span>
                    )}
                  </div>
                  <h2 className="text-lg font-bold text-stone-900 mt-1.5">
                    {selectedOrder.crop} — {selectedOrder.variety} (Grade {selectedOrder.grade})
                  </h2>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Location: {selectedOrder.marketOrDeliveryLocation} · Updated{' '}
                    {new Date(selectedOrder.updatedAt).toLocaleString('en-IN')}
                  </p>
                </div>

                <span
                  className={`self-start px-3 py-1.5 rounded-full text-xs font-bold border ${
                    STATUS_BADGE_STYLES[selectedOrder.status]
                  }`}
                >
                  {getStatusLabel(selectedOrder.status)}
                </span>
              </div>

              {/* Exception Banners */}
              {selectedOrder.status === 'cancelled' && selectedOrder.cancellation && (
                <div className="rounded-xl border border-stone-300 bg-stone-100 p-4 text-xs text-stone-800 space-y-1">
                  <div className="font-bold flex items-center gap-1.5 text-stone-900">
                    <XCircle className="h-4 w-4 text-stone-700" />
                    Order Cancelled by {selectedOrder.cancellation.cancelledByName} (
                    {selectedOrder.cancellation.cancelledByRole.toUpperCase()})
                  </div>
                  <p>Reason: {selectedOrder.cancellation.reason}</p>
                  <p className="text-stone-500">
                    {new Date(selectedOrder.cancellation.cancelledAt).toLocaleString('en-IN')}
                  </p>
                </div>
              )}

              {selectedOrder.status === 'disputed' && selectedOrder.dispute && (
                <div className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-xs text-rose-900 space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4 text-rose-700" />
                    Dispute Open ({selectedOrder.dispute.category.replace('_', ' ').toUpperCase()})
                  </div>
                  <p className="font-semibold">{selectedOrder.dispute.reason}</p>
                  <p>{selectedOrder.dispute.description}</p>
                  <p className="text-rose-700">
                    Reported by {selectedOrder.dispute.reportedByName} on{' '}
                    {new Date(selectedOrder.dispute.reportedAt).toLocaleString('en-IN')}
                  </p>
                </div>
              )}

              {/* Financial & Participant Summary */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl bg-stone-50 border border-stone-200 p-3">
                  <div className="text-[11px] font-semibold text-stone-500">Quantity</div>
                  <div className="text-sm font-bold text-stone-900 mt-0.5">
                    {selectedOrder.quantityQtl} Qtl
                  </div>
                </div>
                <div className="rounded-xl bg-stone-50 border border-stone-200 p-3">
                  <div className="text-[11px] font-semibold text-stone-500">
                    {selectedOrder.agreedPricePerQtl ? 'Agreed Price' : 'Expected Price'}
                  </div>
                  <div className="text-sm font-bold text-stone-900 mt-0.5">
                    Rs{' '}
                    {(
                      selectedOrder.agreedPricePerQtl ||
                      selectedOrder.expectedPricePerQtl ||
                      0
                    ).toLocaleString('en-IN')}
                    /Qtl
                  </div>
                </div>
                <div className="rounded-xl bg-stone-50 border border-stone-200 p-3">
                  <div className="text-[11px] font-semibold text-stone-500">Order Value</div>
                  <div className="text-sm font-bold text-emerald-800 mt-0.5">
                    Rs{' '}
                    {(
                      selectedOrder.totalAmount ??
                      Math.round(
                        selectedOrder.quantityQtl *
                          (selectedOrder.agreedPricePerQtl ||
                            selectedOrder.expectedPricePerQtl ||
                            0)
                      )
                    ).toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="rounded-xl bg-stone-50 border border-stone-200 p-3">
                  <div className="text-[11px] font-semibold text-stone-500">Settlement Status</div>
                  <div className="text-xs font-bold text-stone-900 mt-1">
                    {selectedOrder.status === 'transaction_completed'
                      ? 'Verified Completed'
                      : 'Pending Verification'}
                  </div>
                </div>
              </div>

              {/* Role-Aware Participant Cards (No private phone/email exposed) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-stone-200 p-3 space-y-1">
                  <div className="text-[11px] uppercase tracking-wider font-bold text-stone-500">
                    Seller / Producer ({selectedOrder.sellerRole.toUpperCase()})
                  </div>
                  <div className="font-bold text-stone-900 text-sm">{selectedOrder.sellerName}</div>
                  <div className="text-stone-600">
                    {selectedOrder.sellerDistrict}, {selectedOrder.sellerState}
                  </div>
                  {selectedOrder.groupName && (
                    <div className="text-emerald-700 font-medium">
                      Group: {selectedOrder.groupName}
                      {selectedOrder.lotCode ? ` (${selectedOrder.lotCode})` : ''}
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-stone-200 p-3 space-y-1">
                  <div className="text-[11px] uppercase tracking-wider font-bold text-stone-500">
                    Buyer
                  </div>
                  <div className="font-bold text-stone-900 text-sm">
                    {selectedOrder.buyerBusinessName ||
                      selectedOrder.buyerName ||
                      'Awaiting Buyer Offer'}
                  </div>
                  <div className="text-stone-600">
                    Delivery / Yard: {selectedOrder.marketOrDeliveryLocation}
                  </div>
                  {selectedOrder.pickupScheduleDate && (
                    <div className="text-indigo-700 font-medium">
                      Pickup: {selectedOrder.pickupScheduleDate}
                      {selectedOrder.pickupVehicleInfo
                        ? ` · ${selectedOrder.pickupVehicleInfo}`
                        : ''}
                    </div>
                  )}
                </div>
              </div>

              {/* 7-Step Order Timeline */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                  Order Fulfillment Timeline
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-7 gap-2">
                  {ORDER_TIMELINE_STEPS.map((step, idx) => {
                    const currentIdx = getStepIndex(selectedOrder.status);
                    const reachedInHistory = selectedOrder.statusHistory.some(
                      (h) => h.status === step.status
                    );
                    const isCompleted =
                      currentIdx >= 0 ? idx <= currentIdx : reachedInHistory;
                    const isCurrent = selectedOrder.status === step.status;

                    return (
                      <div
                        key={step.status}
                        className={`rounded-xl border p-2.5 text-center sm:text-left transition ${
                          isCurrent
                            ? 'bg-emerald-700 border-emerald-800 text-white shadow-sm'
                            : isCompleted
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                              : 'bg-stone-50 border-stone-200 text-stone-400'
                        }`}
                      >
                        <div className="flex items-center justify-center sm:justify-between gap-1">
                          <span className="text-[10px] font-bold">0{idx + 1}</span>
                          {isCompleted && (
                            <CheckCircle2
                              className={`h-3.5 w-3.5 ${
                                isCurrent ? 'text-amber-300' : 'text-emerald-600'
                              }`}
                            />
                          )}
                        </div>
                        <div className="text-[11px] font-bold mt-1 leading-tight">
                          {step.label}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Role Action Controls */}
              {renderActions(selectedOrder)}

              {/* Dual Settlement Confirmation Card */}
              {selectedOrder.settlementConfirmation && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-1.5 text-xs">
                  <div className="font-bold text-emerald-950 flex items-center gap-1.5">
                    <FileText className="h-4 w-4 text-emerald-700" />
                    Dual-Confirmation Settlement Record
                  </div>
                  <div className="text-stone-700">
                    Buyer Delivery Confirmed:{' '}
                    <strong>
                      {selectedOrder.settlementConfirmation.buyerConfirmedDeliveryAt
                        ? new Date(
                            selectedOrder.settlementConfirmation.buyerConfirmedDeliveryAt
                          ).toLocaleString('en-IN')
                        : 'Pending'}
                    </strong>
                  </div>
                  <div className="text-stone-700">
                    Seller / FPO Settlement Confirmed:{' '}
                    <strong>
                      {selectedOrder.settlementConfirmation.sellerConfirmedSettlementAt
                        ? new Date(
                            selectedOrder.settlementConfirmation.sellerConfirmedSettlementAt
                          ).toLocaleString('en-IN')
                        : 'Pending'}
                    </strong>
                  </div>
                  {selectedOrder.settlementConfirmation.settlementReference && (
                    <div className="text-emerald-900 font-semibold">
                      Reference: {selectedOrder.settlementConfirmation.settlementReference} (
                      {(
                        selectedOrder.settlementConfirmation.settlementMethod || 'other'
                      ).toUpperCase()}
                      )
                    </div>
                  )}
                </div>
              )}

              {/* Auditable Status History */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                  Auditable Status History ({selectedOrder.statusHistory.length})
                </h3>
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {[...selectedOrder.statusHistory].reverse().map((item, idx) => (
                    <div
                      key={`${item.timestamp}-${idx}`}
                      className="rounded-xl border border-stone-200 bg-stone-50/70 p-3 text-xs space-y-1"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-stone-900">{item.label}</span>
                        <span className="text-[11px] text-stone-500">
                          {new Date(item.timestamp).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="text-stone-700">{item.note}</div>
                      <div className="text-[11px] text-stone-500">
                        Actor: {item.actorName} ({item.actorRole.toUpperCase()})
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* New Selling Request Modal */}
      {showNewRequestModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-stone-900">Submit New Selling Request</h3>
              <button
                type="button"
                onClick={() => setShowNewRequestModal(false)}
                aria-label="Close modal"
              >
                <X className="h-5 w-5 text-stone-500" />
              </button>
            </div>
            <form onSubmit={handleCreateSellingRequest} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Crop *</label>
                  <input
                    required
                    value={reqCrop}
                    onChange={(e) => setReqCrop(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Variety *
                  </label>
                  <input
                    required
                    value={reqVariety}
                    onChange={(e) => setReqVariety(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Grade</label>
                  <select
                    value={reqGrade}
                    onChange={(e) => setReqGrade(e.target.value as 'A' | 'B' | 'C')}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                  >
                    <option value="A">Grade A</option>
                    <option value="B">Grade B</option>
                    <option value="C">Grade C</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Qty (Qtl) *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={reqQty}
                    onChange={(e) => setReqQty(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Expected Rs/Qtl *
                  </label>
                  <input
                    type="number"
                    required
                    min={100}
                    value={reqPrice}
                    onChange={(e) => setReqPrice(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Pickup / Market Location *
                </label>
                <input
                  required
                  value={reqLocation}
                  onChange={(e) => setReqLocation(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Notes</label>
                <input
                  value={reqNote}
                  onChange={(e) => setReqNote(e.target.value)}
                  placeholder="Harvest readiness, curing status, packaging..."
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewRequestModal(false)}
                  className="px-4 py-2 rounded-xl border border-stone-300 text-xs font-semibold text-stone-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyAction}
                  className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50"
                >
                  Submit Selling Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Cancel Order Modal */}
      {showCancelModal && selectedOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-stone-900">
              Cancel Order {selectedOrder.orderCode}
            </h3>
            <p className="text-xs text-stone-600">
              Cancellations are permanently logged in the auditable status history. Provide a clear reason.
            </p>
            <textarea
              rows={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Explain why this order is being cancelled..."
              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCancelModal(false)}
                className="px-4 py-2 rounded-xl border border-stone-300 text-xs font-semibold text-stone-700"
              >
                Keep Order
              </button>
              <button
                type="button"
                disabled={busyAction}
                onClick={() => {
                  setShowCancelModal(false);
                  runOrderMutation(
                    () => cancelUnifiedOrder(user, selectedOrder.id, cancelReason),
                    (u) => `Order ${u.orderCode} cancelled and recorded in audit trail.`
                  );
                }}
                className="px-4 py-2 rounded-xl bg-stone-900 text-white text-xs font-semibold hover:bg-stone-800"
              >
                Confirm Cancellation
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report Dispute Modal */}
      {showDisputeModal && selectedOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3 shadow-xl">
            <h3 className="text-base font-bold text-rose-900 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-rose-700" />
              Report Dispute — {selectedOrder.orderCode}
            </h3>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Category</label>
              <select
                value={disputeCategory}
                onChange={(e) => setDisputeCategory(e.target.value as OrderDisputeCategory)}
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
              >
                <option value="quality_mismatch">Quality / Grade Mismatch</option>
                <option value="weight_shortage">Weight Shortage</option>
                <option value="delayed_pickup">Delayed Pickup / Dispatch</option>
                <option value="settlement_delay">Settlement Verification Delay</option>
                <option value="other">Other Issue</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Short Reason *
              </label>
              <input
                value={disputeReason}
                onChange={(e) => setDisputeReason(e.target.value)}
                placeholder="e.g. Weighbridge mismatch of 1.5 Qtl"
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Detailed Description *
              </label>
              <textarea
                rows={3}
                value={disputeDescription}
                onChange={(e) => setDisputeDescription(e.target.value)}
                placeholder="Include slip references, weighment difference, or timeline details..."
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowDisputeModal(false)}
                className="px-4 py-2 rounded-xl border border-stone-300 text-xs font-semibold text-stone-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyAction}
                onClick={() => {
                  setShowDisputeModal(false);
                  runOrderMutation(
                    () =>
                      reportOrderDispute(user, selectedOrder.id, {
                        category: disputeCategory,
                        reason: disputeReason,
                        description: disputeDescription,
                      }),
                    (u) => `Dispute logged on ${u.orderCode}. Counterparty & Admin notified.`
                  );
                }}
                className="px-4 py-2 rounded-xl bg-rose-700 text-white text-xs font-semibold hover:bg-rose-800"
              >
                Submit Dispute
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
