export type Language = 'en' | 'hi' | 'mr';

export type UserRole = 'farmer' | 'buyer' | 'fpo' | 'admin';

export type VerificationStatus = 'active' | 'pending' | 'verified' | 'rejected';

export type AppScreen =
  | 'landing'
  | 'auth'
  | 'farmer'
  | 'mandi'
  | 'finder'
  | 'collective'
  | 'marketplace'
  | 'orders'
  | 'advisor'
  | 'buyer'
  | 'fpo'
  | 'admin'
  | 'profile'
  | 'notifications'
  | 'settings';

export type AuthMode = 'login' | 'register';

export type AIRecommendation = 'pool' | 'sell_now' | 'hold';

export interface MarketPriceItem {
  id: string;
  cropId: string;
  cropName: Record<Language, string>;
  variety: string;
  mandiName: string;
  district: string;
  state: string;
  distanceKm: number;
  modalPrice: number; // INR per quintal
  mspPrice: number;
  poolTargetPrice: number;
  deltaPercent: number;
  recommendation: AIRecommendation;
  confidence: number;
  watched: boolean;
  alertThreshold?: number;
}

export interface FarmerCrop {
  id: string;
  name: Record<Language, string>;
  variety: string;
  acres: number;
  estimatedQtl: number;
  pooledQtl: number;
  stage: 'ready' | 'harvesting' | 'growing';
  expectedPricePerQtl: number;
  grade: 'A' | 'B';
}

export interface SellingActivity {
  id: string;
  lotCode: string;
  cropName: Record<Language, string>;
  quantityQtl: number;
  channel: 'fpo_pool' | 'direct_mandi';
  poolOrBuyerName: string;
  pricePerQtl: number;
  totalValue: number;
  status: 'settled' | 'in_pool' | 'pickup_scheduled' | 'grading';
  dateLabel: string;
}

export interface PriceForecastPoint {
  day: string;
  mandiSpot: number;
  aiForecast: number;
  collectivePool: number;
}

export interface CollectiveLot {
  id: string;
  lotCode: string;
  fpoName: string;
  district: string;
  cropName: Record<Language, string>;
  variety: string;
  quantityQtl: number;
  grade: 'A' | 'A+' | 'B';
  moisturePercent: number;
  askPricePerQtl: number;
  mandiBenchmark: number;
  farmersCount: number;
  status: 'open' | 'bid_placed' | 'locked' | 'dispatched';
  myBidPrice?: number;
}

export interface BuyerOrder {
  id: string;
  orderCode: string;
  fpoName: string;
  cropName: Record<Language, string>;
  quantityQtl: number;
  agreedPricePerQtl: number;
  totalAmount: number;
  status: 'escrow_funded' | 'in_transit' | 'delivered';
  etaLabel: string;
}

export interface FpoPool {
  id: string;
  code: string;
  title: string;
  cropName: Record<Language, string>;
  targetQtl: number;
  collectedQtl: number;
  memberCount: number;
  targetPricePerQtl: number;
  mandiPricePerQtl: number;
  closingInDays: number;
  status: 'collecting' | 'buyer_matched' | 'dispatched';
}

export interface FpoContribution {
  id: string;
  farmerName: string;
  village: string;
  cropName: Record<Language, string>;
  quantityQtl: number;
  grade: 'A' | 'B';
  status: 'verified' | 'pending';
}

export interface AdminVerificationItem {
  id: string;
  entityName: string;
  entityType: 'FPO' | 'Buyer';
  location: string;
  registrationId: string;
  submittedOn: string;
  memberOrVolumeMetric: string;
  status: 'pending' | 'approved' | 'info_requested';
}

export interface RegionalMandiAlert {
  id: string;
  mandi: string;
  crop: string;
  alertType: 'price_spike' | 'supply_glut' | 'msp_breach';
  deltaText: string;
  severity: 'high' | 'medium';
}

export interface AppNotification {
  id: string;
  category: 'price' | 'pool' | 'buyer' | 'system';
  title: Record<Language, string>;
  body: Record<Language, string>;
  timeAgo: string;
  read: boolean;
  targetScreen?: AppScreen;
}

export interface UserProfile {
  uid?: string;
  name: string;
  email?: string;
  phone: string;
  role: UserRole;
  preferredLanguage?: Language;
  verificationStatus?: VerificationStatus;
  accountStatus?: 'active' | 'suspended' | 'flagged';
  moderationNote?: string;
  village: string;
  district: string;
  state: string;
  fpoName: string;
  acreage: number;
  primaryCrops: string[];
  kycVerified: boolean;
  upiMasked: string;
  // Buyer-specific fields
  businessName?: string;
  contactName?: string;
  gstNumber?: string;
  apmcLicenseNumber?: string;
  verificationDocName?: string;
  // FPO-specific fields
  organizationName?: string;
  fpoRegistrationNumber?: string;
  representativeName?: string;
  memberCount?: number;
}

export interface AppSettings {
  sunlightContrast: boolean;
  smsWhatsappAlerts: boolean;
  offlineSyncPwa: boolean;
  priceAlertThresholdPercent: number;
  voiceAdvisoryHindiMarathi: boolean;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'info' | 'warning';
}

export type MarketSortField =
  | 'modalPrice'
  | 'minPrice'
  | 'maxPrice'
  | 'date'
  | 'commodity'
  | 'market';

export interface MandiPriceRecord {
  id: string;
  state: string;
  district: string;
  market: string;
  commodity: string;
  variety: string;
  grade: string;
  minPrice: number | null;
  maxPrice: number | null;
  modalPrice: number | null;
  unit: string;
  source: string;
  isLive: boolean;
  lastUpdatedDate: string;
  arrivalDateRaw: string;
  isDelayed: boolean;
  delayDays: number | null;
  freshnessLabel: string;
  priceIncomplete: boolean;
}

export interface MandiQueryFilters {
  state: string;
  district: string;
  mandi: string;
  commodity: string;
  variety: string;
  date: string;
  search: string;
  sortBy: MarketSortField;
  sortOrder: 'asc' | 'desc';
  page: number;
  pageSize: number;
  forceRefresh?: boolean;
  simulateError?: boolean;
}

export interface MandiPriceResponse {
  meta: {
    isLive: boolean;
    dataStatus: 'live' | 'rate_limited_demo' | 'fallback_demo' | 'offline_demo';
    source: string;
    statusReason: string;
    fetchedAt: string;
    apiUpdatedDate: string | null;
    cacheHit: boolean;
    delayedCount: number;
    termsAttribution: string;
  };
  items: MandiPriceRecord[];
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
  facets: {
    states: string[];
    districts: string[];
    mandis: string[];
    commodities: string[];
    varieties: string[];
    dates: string[];
  };
}

export interface MandiTrendPoint {
  date: string;
  label: string;
  minPrice: number | null;
  maxPrice: number | null;
  modalPrice: number;
  sampleMarkets: number;
}

export interface MandiTrendResponse {
  meta: {
    isLive: boolean;
    source: string;
    isSingleDayLive: boolean;
    note: string;
    fetchedAt: string;
  };
  points: MandiTrendPoint[];
}

export type QualityGrade = 'A' | 'B' | 'C';

export type TransportMode = 'per_km_qtl' | 'flat_total';

export interface OriginLocation {
  id: string;
  label: string;
  district: string;
  state: string;
  lat: number | null;
  lng: number | null;
}

export interface CostAssumptions {
  transportMode: TransportMode;
  transportRatePerKmQtl: number; // ₹ per km per quintal when distance known
  flatTransportExpense: number; // ₹ total trip transport if flat mode or distance unknown
  handlingPerQtl: number; // ₹ per quintal loading/unloading/hamali
  otherChargesTotal: number; // ₹ flat weighing/packaging/misc fees
  gradeAdjustmentEnabled: boolean;
  gradeAPremiumPct: number;
  gradeCDiscountPct: number;
}

export interface FinderInputs {
  commodity: string;
  variety: string; // '' means all varieties
  quantityQtl: number;
  grade: QualityGrade;
  originId: string;
}

export interface RankedMandiResult {
  record: MandiPriceRecord;
  rank: number;
  distanceKm: number | null;
  distanceSourceNote: string;
  applicablePricePerQtl: number;
  priceBasisLabel: string;
  grossAmount: number;
  transportExpense: number;
  handlingExpense: number;
  otherCharges: number;
  totalExpenses: number;
  estimatedNetRealization: number;
  estimatedNetPerQtl: number;
  compositeScore: number;
  factorScores: {
    netRealization: number;
    freshness: number;
    distance: number;
    suitability: number;
  };
  varietyExactMatch: boolean;
  reasons: string[];
  cautions: string[];
}

export interface SellingOpportunitySummary {
  topRanked: RankedMandiResult | null;
  highestModalMandi: RankedMandiResult | null;
  modalVsNetDiffers: boolean;
  netAdvantageOverHighestModal: number;
  totalCompared: number;
  freshCount: number;
  delayedCount: number;
  headline: string;
  advisoryNotes: string[];
}

export interface SavedComparison {
  id: string;
  title: string;
  savedAt: string;
  inputs: FinderInputs;
  costs: CostAssumptions;
  topMandiName: string;
  topNetRealization: number;
  topModalPrice: number;
  isLiveSource: boolean;
  recordsCompared: number;
}

export interface AdvisorCitation {
  market: string;
  commodity: string;
  date: string;
  source: string;
  isLive: boolean;
}

export interface AdvisorReplyPayload {
  summary: string;
  verifiedFacts: string[];
  calculations: string[];
  aiSuggestions: string[];
  citations: AdvisorCitation[];
}

export interface AdvisorApiResponse {
  meta: {
    isLiveMarketData: boolean;
    marketSource: string;
    fetchedAt: string;
    language: Language;
    advisorMode: 'gemini_live' | 'grounded_rule_fallback';
    providerNote: string;
  };
  reply: AdvisorReplyPayload;
}

export interface AdvisorChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  language: Language;
  structured?: AdvisorReplyPayload;
  meta?: AdvisorApiResponse['meta'];
}

export type CollectiveGroupKind = 'registered_fpo' | 'farmer_group';
export type MembershipStatus = 'pending' | 'approved' | 'rejected';
export type ContributionStatus =
  | 'pending_approval'
  | 'approved'
  | 'rejected'
  | 'pooled_locked'
  | 'dispatched'
  | 'settled';
export type CollectiveLotStatus =
  | 'collecting'
  | 'published'
  | 'buyer_bid'
  | 'locked'
  | 'dispatched'
  | 'settled';
export type MarketplaceOrderStatus =
  | 'bid_placed'
  | 'accepted_escrow'
  | 'in_transit'
  | 'delivered'
  | 'settled'
  | 'rejected';

export interface CollectiveGroup {
  id: string;
  name: string;
  kind: CollectiveGroupKind;
  isSample: boolean;
  registrationNumber?: string;
  managerUid: string;
  managerName: string;
  village: string;
  district: string;
  state: string;
  primaryCrops: string[];
  memberCount: number;
  combinedAvailableQtl: number;
  isVerified?: boolean;
  moderationNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface GroupMember {
  uid: string;
  groupId: string;
  name: string;
  phone: string;
  village: string;
  district: string;
  roleInGroup: 'manager' | 'member';
  status: MembershipStatus;
  availableQtl?: number;
  primaryCrop?: string;
  requestedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  reviewNote?: string;
}

export interface FirestoreCollectiveLot {
  id: string;
  lotCode: string;
  groupId: string;
  groupName: string;
  groupKind: CollectiveGroupKind;
  isSample: boolean;
  managerUid: string;
  district: string;
  state: string;
  crop: string;
  variety: string;
  grade: 'A' | 'B' | 'C';
  targetQtl: number;
  collectedQtl: number;
  participatingFarmersCount: number;
  targetPricePerQtl: number;
  publishedToBuyers: boolean;
  status: CollectiveLotStatus;
  harvestWindow: string;
  createdAt: string;
  updatedAt: string;
}

export interface LotContribution {
  id: string; // `${lotId}__${farmerUid}`
  lotId: string;
  lotCode: string;
  groupId: string;
  groupName: string;
  managerUid?: string;
  farmerUid: string;
  farmerName: string;
  farmerVillage: string;
  crop: string;
  variety: string;
  grade: 'A' | 'B' | 'C';
  quantityQtl: number;
  expectedPricePerQtl: number;
  harvestDate: string;
  status: ContributionStatus;
  managerNote?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  submittedAt: string;
  updatedAt: string;
}

export interface MarketplaceOrder {
  id: string;
  orderCode: string;
  lotId: string;
  lotCode: string;
  groupId: string;
  groupName: string;
  groupKind: CollectiveGroupKind;
  isSample: boolean;
  managerUid: string;
  buyerUid: string;
  buyerName: string;
  buyerBusinessName: string;
  crop: string;
  variety: string;
  grade: 'A' | 'B' | 'C';
  quantityQtl: number;
  bidPricePerQtl: number;
  totalAmount: number;
  status: MarketplaceOrderStatus;
  dispatchNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface GroupActivityItem {
  id: string;
  groupId: string;
  actorUid: string;
  actorName: string;
  actionType:
    | 'group_created'
    | 'membership_requested'
    | 'membership_approved'
    | 'membership_rejected'
    | 'lot_created'
    | 'lot_published'
    | 'contribution_submitted'
    | 'contribution_approved'
    | 'contribution_rejected'
    | 'order_bid_placed'
    | 'order_accepted'
    | 'order_dispatched'
    | 'order_delivered';
  summary: string;
  createdAt: string;
}

export interface FirestoreUserNotification {
  id: string;
  recipientUid: string;
  actorUid: string;
  category: 'pool' | 'buyer' | 'order' | 'system';
  title: string;
  body: string;
  read: boolean;
  targetScreen?: AppScreen;
  createdAt: string;
}

export interface BuyerPublicProfile {
  buyerUid: string;
  businessName: string;
  district: string;
  state: string;
  verificationStatus: VerificationStatus;
  preferredCommodities: string[];
  verifiedAt?: string;
  updatedAt: string;
}

export interface BuyerVerificationRequest {
  buyerUid: string;
  businessName: string;
  contactName: string;
  gstNumber: string;
  apmcLicenseNumber: string;
  verificationDocName: string;
  registeredAddress: string;
  district: string;
  state: string;
  preferredCommodities: string[];
  status: VerificationStatus;
  adminNote?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  submittedAt: string;
  updatedAt: string;
}

export type PurchaseRequirementStatus = 'open' | 'in_negotiation' | 'fulfilled' | 'closed';

export interface PurchaseRequirement {
  id: string;
  reqCode: string;
  buyerUid: string;
  buyerBusinessName: string;
  buyerDistrict: string;
  buyerState: string;
  buyerVerified: boolean;
  commodity: string;
  variety: string;
  grade: 'A' | 'B' | 'C';
  requiredQuantityQtl: number;
  agreedQuantityQtl: number;
  targetPricePerQtl: number;
  deliveryLocation: string;
  deadline: string;
  notes?: string;
  status: PurchaseRequirementStatus;
  createdAt: string;
  updatedAt: string;
}

export type SellingOfferStatus =
  | 'submitted'
  | 'negotiating'
  | 'accepted_pending_settlement'
  | 'rejected'
  | 'withdrawn';

export interface SellingOffer {
  id: string;
  offerCode: string;
  requirementId: string;
  reqCode: string;
  buyerUid: string;
  buyerBusinessName: string;
  sellerUid: string;
  sellerName: string;
  sellerRole: 'farmer' | 'fpo';
  sellerLocation: string; // District/State only — no personal phone/email
  groupId?: string;
  groupName?: string;
  lotId?: string;
  lotCode?: string;
  commodity: string;
  variety: string;
  grade: 'A' | 'B' | 'C';
  offeredQuantityQtl: number;
  offeredPricePerQtl: number;
  counterPricePerQtl?: number;
  counterQuantityQtl?: number;
  lastUpdatedByRole: 'farmer' | 'fpo' | 'buyer';
  status: SellingOfferStatus;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MarketplaceInquiry {
  id: string;
  requirementId: string;
  reqCode: string;
  offerId?: string;
  buyerUid: string;
  buyerBusinessName: string;
  sellerUid: string;
  sellerName: string;
  sellerLocation: string;
  commodity: string;
  lastMessagePreview: string;
  updatedAt: string;
  createdAt: string;
}

export interface InquiryMessage {
  id: string;
  inquiryId: string;
  senderUid: string;
  senderLabel: string; // Display name / business name only — no personal PII
  senderRole: UserRole;
  text: string;
  createdAt: string;
}

export type UnifiedOrderStatus =
  | 'request_submitted'
  | 'offer_received'
  | 'offer_accepted'
  | 'pickup_scheduled'
  | 'produce_collected'
  | 'delivery_confirmed'
  | 'transaction_completed'
  | 'cancelled'
  | 'disputed';

export type UnifiedOrderSource =
  | 'selling_request'
  | 'buyer_requirement_offer'
  | 'collective_lot';

export interface OrderStatusHistoryEntry {
  status: UnifiedOrderStatus;
  label: string;
  actorUid: string;
  actorName: string;
  actorRole: UserRole;
  note: string;
  timestamp: string;
}

export interface OrderCancellation {
  cancelledByUid: string;
  cancelledByName: string;
  cancelledByRole: UserRole;
  reason: string;
  cancelledAt: string;
}

export type OrderDisputeCategory =
  | 'quality_mismatch'
  | 'weight_shortage'
  | 'delayed_pickup'
  | 'settlement_delay'
  | 'other';

export interface OrderDispute {
  reportedByUid: string;
  reportedByName: string;
  reportedByRole: UserRole;
  category: OrderDisputeCategory;
  reason: string;
  description: string;
  reportedAt: string;
  resolutionStatus: 'open' | 'under_review' | 'resolved';
  resolutionNote?: string;
  resolvedByUid?: string;
  resolvedAt?: string;
}

export type OrderSettlementMethod =
  | 'bank_transfer'
  | 'upi'
  | 'fpo_settlement'
  | 'apmc_mandi_receipt'
  | 'other';

export interface OrderSettlementConfirmation {
  buyerConfirmedDeliveryAt?: string;
  buyerDeliveryNote?: string;
  sellerConfirmedSettlementAt?: string;
  sellerConfirmedByUid?: string;
  sellerConfirmedByName?: string;
  settlementReference?: string;
  settlementMethod?: OrderSettlementMethod;
  settlementNote?: string;
}

export interface UnifiedOrder {
  id: string;
  orderCode: string;
  sourceType: UnifiedOrderSource;
  sourceRefId?: string;
  sourceRefCode?: string;
  groupId?: string;
  groupName?: string;
  lotId?: string;
  lotCode?: string;
  sellerUid: string;
  sellerName: string;
  sellerRole: 'farmer' | 'fpo';
  sellerDistrict: string;
  sellerState: string;
  buyerUid?: string;
  buyerName?: string;
  buyerBusinessName?: string;
  fpoManagerUid?: string;
  fpoManagerName?: string;
  crop: string;
  variety: string;
  grade: 'A' | 'B' | 'C';
  quantityQtl: number;
  expectedPricePerQtl?: number;
  agreedPricePerQtl?: number;
  totalAmount?: number;
  marketOrDeliveryLocation: string;
  pickupScheduleDate?: string;
  pickupVehicleInfo?: string;
  collectionReceiptRef?: string;
  status: UnifiedOrderStatus;
  previousStatusBeforeDispute?: UnifiedOrderStatus;
  statusHistory: OrderStatusHistoryEntry[];
  cancellation?: OrderCancellation;
  dispute?: OrderDispute;
  settlementConfirmation?: OrderSettlementConfirmation;
  participantUids: string[];
  createdAt: string;
  updatedAt: string;
}

export type AccountModerationStatus = 'active' | 'suspended' | 'flagged';

export type ComplaintCategory =
  | 'price_manipulation'
  | 'buyer_payment_delay'
  | 'fpo_governance'
  | 'quality_dispute'
  | 'fake_listing'
  | 'app_issue'
  | 'other';

export type ComplaintStatus = 'open' | 'under_review' | 'resolved' | 'dismissed';

export interface PlatformComplaint {
  id: string;
  ticketCode: string;
  reporterUid: string;
  reporterName: string;
  reporterRole: UserRole;
  category: ComplaintCategory;
  subject: string;
  description: string;
  targetEntityType?: 'user' | 'buyer' | 'fpo' | 'listing' | 'order';
  targetEntityId?: string;
  status: ComplaintStatus;
  resolutionNote?: string;
  reviewedByUid?: string;
  reviewedByName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminAuditLogEntry {
  id: string;
  actorUid: string;
  actorName: string;
  actorEmail?: string;
  actionType:
    | 'user_moderation'
    | 'buyer_kyc_review'
    | 'listing_moderation'
    | 'order_dispute_moderation'
    | 'complaint_resolution'
    | 'report_export';
  targetCollection: string;
  targetId: string;
  summary: string;
  reason?: string;
  metadata?: Record<string, string | number | boolean | null>;
  timestamp: string;
}

export interface AdminOverviewStats {
  totalUsers: number;
  farmersCount: number;
  buyersCount: number;
  verifiedBuyersCount: number;
  fposCount: number;
  suspendedUsersCount: number;
  pendingKycCount: number;
  collectiveGroupsCount: number;
  collectiveLotsCount: number;
  openRequirementsCount: number;
  totalOrdersCount: number;
  activeOrdersCount: number;
  completedOrdersCount: number;
  disputedOrdersCount: number;
  openComplaintsCount: number;
  totalCompletedTradeValue: number;
}
