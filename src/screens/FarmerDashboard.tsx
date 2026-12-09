import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  Bell,
  BellOff,
  Calculator,
  CalendarClock,
  FlaskConical,
  Layers,
  MapPin,
  Mic,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Sparkles,
  Sprout,
  TrendingDown,
  TrendingUp,
  Truck,
  Users,
  Wallet,
} from 'lucide-react';
import { PriceForecastChart, RevenueDonutChart } from '../components/charts/Charts';
import { Badge, Card, DemoBanner, Modal, StatCard } from '../components/ui/Primitives';
import { DashboardSkeleton, EmptyState, ErrorState } from '../components/ui/StateFeedback';
import { useApp } from '../context/AppContext';
import { PRICE_FORECAST_SERIES } from '../data/demoData';
import { fetchMandiPrices, translateCommodity } from '../services/marketIntelligenceService';
import { SUGGESTED_ADVISOR_QUESTIONS } from '../services/aiAdvisorService';
import { listFarmerContributions } from '../services/collectiveService';
import type { LotContribution, MandiPriceResponse } from '../types/mandisetu';

export function FarmerDashboard() {
  const {
    t,
    language,
    setLanguage,
    profile,
    marketPrices,
    toggleWatchMandi,
    farmerCrops,
    addFarmerCrop,
    sellingActivities,
    joinFpoPoolAction,
    bookTransportAction,
    fpoPools,
    simulateLoading,
    triggerSkeletonDemo,
    simulateError,
    setSimulateError,
    navigate,
    openAiAdvisor,
  } = useApp();

  const [mandiSnapshot, setMandiSnapshot] = useState<MandiPriceResponse | null>(null);
  const [mandiLoading, setMandiLoading] = useState(true);
  const [mandiError, setMandiError] = useState<string | null>(null);
  const [myRealContribs, setMyRealContribs] = useState<LotContribution[]>([]);

  const loadMandiSnapshot = useCallback(async (forceRefresh = false) => {
    setMandiLoading(true);
    setMandiError(null);
    try {
      const res = await fetchMandiPrices({
        state: 'Maharashtra',
        sortBy: 'date',
        sortOrder: 'desc',
        page: 1,
        pageSize: 4,
        forceRefresh,
      });
      setMandiSnapshot(res);
    } catch (err) {
      setMandiError(err instanceof Error ? err.message : 'Unable to reach market data service.');
    } finally {
      setMandiLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMandiSnapshot(false);
  }, [loadMandiSnapshot]);

  useEffect(() => {
    if (profile.uid) {
      listFarmerContributions(profile.uid).then(setMyRealContribs).catch(() => undefined);
    }
  }, [profile.uid]);

  const [forecastCrop, setForecastCrop] = useState<'onion' | 'soybean' | 'tur'>('onion');
  const [activityFilter, setActivityFilter] = useState<'all' | 'fpo_pool' | 'direct_mandi' | 'settled'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals for quick actions
  const [poolModalOpen, setPoolModalOpen] = useState(false);
  const [transportModalOpen, setTransportModalOpen] = useState(false);
  const [addCropModalOpen, setAddCropModalOpen] = useState(false);

  // Pool Modal form
  const [poolQty, setPoolQty] = useState('15');
  const [selectedPoolId, setSelectedPoolId] = useState(fpoPools[0]?.id ?? '');

  // Transport Modal form
  const [transportMandi, setTransportMandi] = useState('Lasalgaon APMC');
  const [transportQty, setTransportQty] = useState('25');

  // Add Crop Modal form
  const [newCropName, setNewCropName] = useState('Cotton');
  const [newCropVariety, setNewCropVariety] = useState('Bt Bunny');
  const [newCropAcres, setNewCropAcres] = useState('2');
  const [newCropQtl, setNewCropQtl] = useState('18');

  const totalQtl = useMemo(
    () => farmerCrops.reduce((sum, c) => sum + c.estimatedQtl, 0),
    [farmerCrops]
  );
  const pooledQtl = useMemo(
    () => farmerCrops.reduce((sum, c) => sum + c.pooledQtl, 0),
    [farmerCrops]
  );
  const expectedRevenue = useMemo(
    () => farmerCrops.reduce((sum, c) => sum + c.estimatedQtl * c.expectedPricePerQtl, 0),
    [farmerCrops]
  );

  const filteredActivities = useMemo(() => {
    return sellingActivities.filter((item) => {
      const matchesTab =
        activityFilter === 'all'
          ? true
          : activityFilter === 'settled'
            ? item.status === 'settled'
            : item.channel === activityFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        item.cropName[language].toLowerCase().includes(q) ||
        item.lotCode.toLowerCase().includes(q) ||
        item.poolOrBuyerName.toLowerCase().includes(q);
      return matchesTab && matchesSearch;
    });
  }, [sellingActivities, activityFilter, searchQuery, language]);

  const donutSlices = useMemo(() => {
    const colors = ['#0B3B24', '#10B981', '#D97706', '#65A30D'];
    return farmerCrops.slice(0, 4).map((c, idx) => ({
      label: c.name[language],
      value: c.estimatedQtl * c.expectedPricePerQtl,
      color: colors[idx % colors.length],
    }));
  }, [farmerCrops, language]);

  if (simulateError) {
    return (
      <div className="space-y-4">
        <DemoBanner />
        <ErrorState onRetry={() => setSimulateError(false)} />
      </div>
    );
  }

  if (simulateLoading) {
    return (
      <div className="space-y-4">
        <DemoBanner />
        <DashboardSkeleton />
      </div>
    );
  }

  const handleJoinPoolSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetPool = fpoPools.find((p) => p.id === selectedPoolId) ?? fpoPools[0];
    if (!targetPool) return;
    joinFpoPoolAction(
      targetPool.cropName.en,
      Math.max(1, Number(poolQty) || 10),
      targetPool.title,
      targetPool.targetPricePerQtl
    );
    setPoolModalOpen(false);
  };

  const handleTransportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    bookTransportAction(transportMandi, Math.max(1, Number(transportQty) || 10));
    setTransportModalOpen(false);
  };

  const handleAddCropSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    addFarmerCrop({
      name: { en: newCropName, hi: newCropName, mr: newCropName },
      variety: newCropVariety || 'Standard',
      acres: Math.max(0.5, Number(newCropAcres) || 1),
      estimatedQtl: Math.max(1, Number(newCropQtl) || 10),
      pooledQtl: 0,
      stage: 'growing',
      expectedPricePerQtl: 4850,
      grade: 'A',
    });
    setAddCropModalOpen(false);
  };

  return (
    <div className="space-y-5 animate-fade-up">
      <DemoBanner />

      {/* Hero Greeting + State Preview Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#0B3B24]">
              {t.farmer.greeting}, {profile.name.split(' ')[0]}
            </h1>
            <Badge tone="emerald">{profile.fpoName.split(' ')[0]} FPO</Badge>
          </div>
          <p className="text-xs sm:text-sm text-[#4A6355] mt-0.5 flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
            <span>
              {profile.village}, {profile.district} · {profile.acreage} {t.common.acres}
            </span>
          </p>
        </div>

        {/* Helpful State Preview Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={triggerSkeletonDemo}
            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white border border-[#D7D1C0] text-[11px] font-bold text-[#354E40] hover:bg-[#F3F0E8] cursor-pointer"
          >
            {t.common.simulateSkeleton}
          </button>
          <button
            type="button"
            onClick={() => setSimulateError(true)}
            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white border border-[#D7D1C0] text-[11px] font-bold text-rose-700 hover:bg-rose-50 cursor-pointer"
          >
            {t.common.simulateError}
          </button>
        </div>
      </div>

      {/* KPI Stat Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label={
            language === 'mr'
              ? 'अंदाजे पीक मूल्य (डेमो)'
              : language === 'hi'
                ? 'अनुमानित फसल मूल्य (डेमो)'
                : 'Est. Harvest Value (Demo)'
          }
          value={`₹${(expectedRevenue / 100000).toFixed(2)}L`}
          trend={
            language === 'mr'
              ? '+15.2% पूलद्वारे'
              : language === 'hi'
                ? '+15.2% पूल से'
                : '+15.2% via Pool'
          }
          sublabel={`${totalQtl} ${t.common.quintals}`}
          icon={<Wallet className="h-4 w-4" />}
          tone="forest"
        />
        <StatCard
          label={
            language === 'mr'
              ? 'सामूहिक पूलमधील माल'
              : language === 'hi'
                ? 'सामूहिक पूल में उपज'
                : 'Pooled in Collective'
          }
          value={`${pooledQtl} ${t.common.quintals}`}
          trend={`${Math.round((pooledQtl / Math.max(1, totalQtl)) * 100)}% ${
            language === 'mr' ? 'पूल झाले' : language === 'hi' ? 'पूल में' : 'pooled'
          }`}
          sublabel={
            language === 'mr'
              ? 'एफपीओ ग्रेडिंग लॉट'
              : language === 'hi'
                ? 'एफपीओ ग्रेड लॉट'
                : 'FPO graded lots'
          }
          icon={<Layers className="h-4 w-4" />}
        />
        <StatCard
          label={
            language === 'mr'
              ? 'आजचा सर्वोत्तम एआय दर'
              : language === 'hi'
                ? 'आज का सर्वोत्तम एआई भाव'
                : 'Best AI Signal Today'
          }
          value="₹2,890"
          trend={`+₹410 ${t.common.perQuintal}`}
          sublabel={
            language === 'mr'
              ? 'लाल कांदा · पूल #18'
              : language === 'hi'
                ? 'लाल प्याज़ · पूल #18'
                : 'Red Onion · Pool #18'
          }
          icon={<Sparkles className="h-4 w-4" />}
        />
        <StatCard
          label={
            language === 'mr'
              ? 'माझी सक्रिय पिके'
              : language === 'hi'
                ? 'सक्रिय फसलें'
                : 'Active Crops'
          }
          value={`${farmerCrops.length}`}
          sublabel={`${profile.acreage} ${t.common.acres}`}
          icon={<Sprout className="h-4 w-4" />}
          tone="amber"
        />
      </div>

      {/* Marathi & Multilingual Voice Help Card (Large Low-Literacy Accessible Controls) */}
      <Card
        padding="p-4 sm:p-5"
        className="border-amber-300 bg-gradient-to-r from-amber-50 via-[#FFFBF0] to-emerald-50 space-y-3"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-base sm:text-lg font-extrabold text-[#0B3B24] flex items-center gap-2">
              <Mic className="h-5 w-5 text-amber-700 shrink-0" />
              <span>{t.voice.marathiQuickBtn}</span>
            </h2>
            <p className="text-xs sm:text-sm text-[#354E40] font-medium">
              {t.voice.marathiQuickDesc}
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setLanguage('mr');
                openAiAdvisor();
              }}
              className="min-h-[52px] px-5 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-[#0B3B24] text-sm font-extrabold inline-flex items-center gap-2 shadow-sm cursor-pointer"
            >
              <Mic className="h-5 w-5" />
              <span>मराठीत विचारा (Speak Marathi)</span>
            </button>
            <button
              type="button"
              onClick={() => openAiAdvisor(SUGGESTED_ADVISOR_QUESTIONS[language][0])}
              className="min-h-[52px] px-4 py-3 rounded-2xl bg-[#0B3B24] hover:bg-[#14532D] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <Sparkles className="h-4 w-4 text-emerald-300" />
              <span>{t.voice.askByVoice}</span>
            </button>
          </div>
        </div>
      </Card>

      {/* Quick Field Actions */}
      <Card padding="p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-extrabold text-[#0B3B24]">{t.farmer.quickActions}</h2>
          <Badge tone="demo">{t.demoBadge}</Badge>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <button
            type="button"
            onClick={() => setPoolModalOpen(true)}
            className="min-h-[52px] px-3.5 py-3 rounded-2xl bg-[#0B3B24] hover:bg-[#14532D] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-xs cursor-pointer"
          >
            <Layers className="h-4 w-4 text-emerald-300 shrink-0" />
            <span>{t.farmer.actionSellPool}</span>
          </button>
          <button
            type="button"
            onClick={() => setTransportModalOpen(true)}
            className="min-h-[52px] px-3.5 py-3 rounded-2xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[#0B3B24] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Truck className="h-4 w-4 text-emerald-700 shrink-0" />
            <span>{t.farmer.actionBookTransport}</span>
          </button>
          <button
            type="button"
            onClick={() => setAddCropModalOpen(true)}
            className="min-h-[52px] px-3.5 py-3 rounded-2xl bg-[#FAF8F2] hover:bg-[#EFECE4] border border-[#DBD5C5] text-[#11241A] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Plus className="h-4 w-4 text-[#0B3B24] shrink-0" />
            <span>{t.farmer.actionAddCrop}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('finder')}
            className="min-h-[52px] px-3.5 py-3 rounded-2xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-[#11241A] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Calculator className="h-4 w-4 text-amber-700 shrink-0" />
            <span>Net Realization Finder</span>
          </button>
        </div>
      </Card>

      {/* Smart Mandi Finder & Net Realization CTA Strip */}
      <Card
        padding="p-4"
        className="bg-gradient-to-r from-[#0B3B24] to-[#14532D] text-white border-none flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="space-y-1">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
            <Calculator className="h-3.5 w-3.5" />
            <span>Smart Mandi Finder &amp; Net Realization Calculator</span>
          </div>
          <p className="text-xs sm:text-sm text-emerald-50 font-medium">
            Compare mandis by estimated net realization after transport, handling, distance &amp; report freshness — never rely on modal price alone.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('finder')}
          className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#052012] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
        >
          <span>Compare Net Realization</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </Card>

      {/* Collective Groups & My Contributions Integration Card */}
      <Card padding="p-4" className="border-emerald-200 bg-white space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-[#0B3B24] flex items-center gap-1.5">
              <Users className="h-4 w-4 text-emerald-700" />
              <span>Collective Selling &amp; FPO Groups</span>
              <Badge tone="emerald">FIRESTORE LIVE</Badge>
            </h2>
            <p className="text-xs text-[#4A6355] mt-0.5">
              {myRealContribs.length > 0
                ? `You have ${myRealContribs.length} active collective lot submission(s) totaling ${myRealContribs.reduce((s, c) => s + c.quantityQtl, 0)} Qtl.`
                : 'Search registered FPOs, create farmer collective groups, and pool your harvest for direct buyer bids.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('collective')}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#0B3B24] hover:bg-[#14532D] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <span>Open Collective Groups</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            onClick={() => navigate('marketplace')}
            className="min-h-[36px] px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-xs font-bold text-[#0B3B24] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>Browse Verified Buyer Demands &amp; Submit Offers</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => navigate('orders')}
            className="min-h-[36px] px-3 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-xs font-bold text-amber-950 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>Orders &amp; Selling Requests</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </Card>

      {/* Ask AI Market Advisor Quick Widget */}
      <Card padding="p-4" className="border-emerald-200 bg-emerald-50/45 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-[#0B3B24] flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-emerald-700" />
              <span>AI Market Advisor (EN · हिं · मरा)</span>
            </h2>
            <p className="text-xs text-[#4A6355]">
              Ask questions grounded strictly in verified market prices and net realization math.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openAiAdvisor()}
            className="min-h-[38px] px-3.5 rounded-xl bg-[#0B3B24] text-white text-xs font-bold inline-flex items-center gap-1.5 self-start sm:self-center cursor-pointer"
          >
            <span>Open AI Advisor</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {SUGGESTED_ADVISOR_QUESTIONS[language].slice(0, 2).map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => openAiAdvisor(q)}
              className="text-left min-h-[36px] px-3 py-1.5 rounded-xl bg-white hover:bg-emerald-50 border border-[#D4CEBE] text-xs font-semibold text-[#0B3B24] cursor-pointer"
            >
              {q}
            </button>
          ))}
        </div>
      </Card>

      {/* Connected Maharashtra Mandi Price Intelligence Snapshot */}
      <Card padding="p-4 sm:p-5" className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm sm:text-base font-extrabold text-[#0B3B24]">
                Maharashtra Mandi Price Feed
              </h2>
              {mandiSnapshot && (
                <Badge tone={mandiSnapshot.meta.isLive ? 'emerald' : 'demo'}>
                  {mandiSnapshot.meta.isLive ? (
                    <>
                      <Radio className="h-3 w-3" /> LIVE · AGMARKNET
                    </>
                  ) : (
                    <>
                      <FlaskConical className="h-3 w-3" /> DEMO FALLBACK · NOT LIVE
                    </>
                  )}
                </Badge>
              )}
            </div>
            <p className="text-[11px] text-[#4A6355] mt-0.5">
              {mandiSnapshot
                ? mandiSnapshot.meta.statusReason
                : 'Connecting to MANDISETU Market Data Service...'}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => loadMandiSnapshot(true)}
              disabled={mandiLoading}
              className="min-h-[36px] px-3 rounded-xl border border-[#CFC9B8] bg-white text-xs font-bold text-[#0B3B24] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${mandiLoading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('mandi')}
              className="min-h-[36px] px-3.5 rounded-xl bg-[#0B3B24] hover:bg-[#14532D] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>All Mandis &amp; Filters</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {mandiError ? (
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-800">
            <span className="font-semibold">{mandiError}</span>
            <button
              type="button"
              onClick={() => loadMandiSnapshot(true)}
              className="font-extrabold underline cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : mandiLoading && !mandiSnapshot ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {[1, 2, 3, 4].map((k) => (
              <div key={k} className="h-20 rounded-xl skeleton-shimmer" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {(mandiSnapshot?.items ?? []).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate('mandi')}
                className="text-left rounded-xl border border-[#EAE5D7] hover:border-emerald-600 bg-[#FAF9F5] p-3 space-y-1 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-extrabold text-[#11241A] truncate">
                    {translateCommodity(item.commodity, language)} · {item.variety}
                  </span>
                  <span className="text-[10px] font-bold text-[#5A7264] shrink-0">
                    {item.freshnessLabel}
                  </span>
                </div>
                <div className="text-[11px] text-[#4A6355] truncate">
                  {item.market}, {item.district}
                </div>
                <div className="flex items-baseline justify-between pt-0.5 tabular-nums">
                  <span className="text-sm font-extrabold text-[#0B3B24]">
                    {item.modalPrice !== null
                      ? `₹${item.modalPrice.toLocaleString('en-IN')}`
                      : 'N/A'}
                  </span>
                  <span className="text-[10px] font-semibold text-[#5A7264]">
                    Min ₹{item.minPrice ?? '-'} · Max ₹{item.maxPrice ?? '-'}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </Card>

      {/* Market Price Cards */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base sm:text-lg font-extrabold text-[#0B3B24]">
            {t.farmer.marketRates}
          </h2>
          <span className="text-[11px] font-semibold text-[#5A7264]">APMC + AI Signals</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {marketPrices.map((mp) => {
            const isUp = mp.deltaPercent >= 0;
            const recBadge =
              mp.recommendation === 'pool'
                ? { text: t.farmer.recPool, tone: 'forest' as const }
                : mp.recommendation === 'sell_now'
                  ? { text: t.farmer.recSellNow, tone: 'emerald' as const }
                  : { text: t.farmer.recHold, tone: 'amber' as const };

            return (
              <Card key={mp.id} className="flex flex-col justify-between gap-3" padding="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-extrabold text-[#11241A]">
                        {mp.cropName[language]}
                      </h3>
                      <Badge tone={recBadge.tone}>{recBadge.text}</Badge>
                    </div>
                    <p className="text-xs text-[#4A6355] mt-0.5 truncate">
                      {mp.mandiName} · {mp.distanceKm} km · {mp.variety}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleWatchMandi(mp.id)}
                    aria-label={mp.watched ? 'Remove price alert' : 'Watch price alert'}
                    className={`h-9 w-9 rounded-xl border flex items-center justify-center shrink-0 cursor-pointer ${
                      mp.watched
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                        : 'bg-[#FAF8F2] border-[#DED8C8] text-[#5A7264]'
                    }`}
                  >
                    {mp.watched ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#FAF8F2] border border-[#EAE5D7] p-3">
                  <div>
                    <div className="text-[10px] font-bold uppercase text-[#5A7264]">Mandi Spot</div>
                    <div className="text-sm sm:text-base font-extrabold text-[#11241A] tabular-nums">
                      ₹{mp.modalPrice.toLocaleString('en-IN')}
                    </div>
                    <div
                      className={`text-[11px] font-bold inline-flex items-center gap-0.5 tabular-nums ${
                        isUp ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {isUp ? (
                        <TrendingUp className="h-3 w-3" />
                      ) : (
                        <TrendingDown className="h-3 w-3" />
                      )}
                      {isUp ? '+' : ''}
                      {mp.deltaPercent}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase text-[#5A7264]">FPO Pool Est.</div>
                    <div className="text-sm sm:text-base font-extrabold text-emerald-700 tabular-nums">
                      ₹{mp.poolTargetPrice.toLocaleString('en-IN')}
                    </div>
                    <div className="text-[11px] font-semibold text-emerald-800 tabular-nums">
                      +₹{(mp.poolTargetPrice - mp.modalPrice).toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase text-[#5A7264]">MSP / Conf.</div>
                    <div className="text-sm font-bold text-[#354E40] tabular-nums">
                      ₹{mp.mspPrice.toLocaleString('en-IN')}
                    </div>
                    <div className="text-[11px] font-semibold text-[#4A6355] tabular-nums">
                      AI {mp.confidence}%
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Charts Row: Price Forecast + Revenue Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card className="lg:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-[#0B3B24]">
                {t.farmer.priceForecast}
              </h2>
              <p className="text-xs text-[#4A6355]">Tap or hover points to inspect daily ₹/Qtl</p>
            </div>
            <div className="flex items-center gap-1">
              {(['onion', 'soybean', 'tur'] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setForecastCrop(key)}
                  className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                    forecastCrop === key
                      ? 'bg-[#0B3B24] text-white'
                      : 'bg-[#F3F0E8] text-[#354E40]'
                  }`}
                >
                  {key === 'onion' ? 'Onion' : key === 'soybean' ? 'Soybean' : 'Tur'}
                </button>
              ))}
            </div>
          </div>
          <PriceForecastChart data={PRICE_FORECAST_SERIES[forecastCrop]} />
        </Card>

        <Card className="lg:col-span-5 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-[#0B3B24]">
              {t.farmer.revenueSplit}
            </h2>
            <p className="text-xs text-[#4A6355]">Estimated crop-wise realization (Demo)</p>
          </div>
          <RevenueDonutChart
            slices={donutSlices}
            centerTitle="Total Est."
            centerValue={`₹${(expectedRevenue / 100000).toFixed(2)}L`}
          />
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-900 flex items-start gap-2">
            <AlertCircle className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
            <span>
              Pooling your remaining <strong>{totalQtl - pooledQtl} Qtl</strong> could unlock an estimated{' '}
              <strong>+₹14,800</strong> vs spot mandi rates.
            </span>
          </div>
        </Card>
      </div>

      {/* Crop Overview + Selling Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Crop Overview */}
        <Card className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-[#0B3B24]">{t.farmer.cropOverview}</h2>
            <button
              type="button"
              onClick={() => setAddCropModalOpen(true)}
              className="text-xs font-bold text-emerald-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </div>
          <div className="space-y-2.5">
            {farmerCrops.map((crop) => {
              const pct = Math.min(100, Math.round((crop.pooledQtl / Math.max(1, crop.estimatedQtl)) * 100));
              return (
                <div
                  key={crop.id}
                  className="rounded-xl border border-[#EAE5D7] bg-[#FAF9F5] p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-[#11241A]">
                        {crop.name[language]}{' '}
                        <span className="text-xs font-medium text-[#5A7264]">· {crop.variety}</span>
                      </div>
                      <div className="text-[11px] text-[#4A6355]">
                        {crop.acres} {t.common.acres} · Grade {crop.grade} · ₹
                        {crop.expectedPricePerQtl.toLocaleString('en-IN')}/Qtl
                      </div>
                    </div>
                    <Badge
                      tone={
                        crop.stage === 'ready'
                          ? 'emerald'
                          : crop.stage === 'harvesting'
                            ? 'amber'
                            : 'neutral'
                      }
                    >
                      {crop.stage === 'ready'
                        ? 'Harvest Ready'
                        : crop.stage === 'harvesting'
                          ? 'Harvesting'
                          : 'Growing'}
                    </Badge>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-semibold text-[#354E40] tabular-nums">
                      <span>Pooled: {crop.pooledQtl} Qtl</span>
                      <span>Est. Total: {crop.estimatedQtl} Qtl</span>
                    </div>
                    <div className="h-2 rounded-full bg-[#E5E0D3] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-600 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        {/* Selling Activity */}
        <Card className="lg:col-span-7 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <h2 className="text-base font-extrabold text-[#0B3B24]">{t.farmer.sellingActivity}</h2>
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-[#5A7264] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search lot or crop..."
                className="w-full sm:w-48 min-h-[36px] pl-8 pr-3 rounded-xl border border-[#D7D1C0] bg-[#FAF9F5] text-xs font-medium"
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {[
              { id: 'all', label: t.common.all },
              { id: 'fpo_pool', label: 'FPO Pool' },
              { id: 'direct_mandi', label: 'Direct Mandi' },
              { id: 'settled', label: 'Settled' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActivityFilter(tab.id as typeof activityFilter)}
                className={`min-h-[34px] px-3 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
                  activityFilter === tab.id
                    ? 'bg-[#0B3B24] text-white'
                    : 'bg-[#F3F0E8] text-[#354E40]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {filteredActivities.length === 0 ? (
            <EmptyState
              title={t.farmer.noActivities}
              description="Try clearing the search query or switching to All activities."
              actionLabel={t.common.clearFilters}
              onAction={() => {
                setActivityFilter('all');
                setSearchQuery('');
              }}
            />
          ) : (
            <div className="space-y-2.5">
              {filteredActivities.map((act) => (
                <div
                  key={act.id}
                  className="rounded-xl border border-[#EAE5D7] bg-white p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-extrabold text-[#0B3B24] bg-[#EFECE4] px-2 py-0.5 rounded-md tabular-nums">
                        {act.lotCode}
                      </span>
                      <span className="text-sm font-bold text-[#11241A]">
                        {act.cropName[language]} · {act.quantityQtl} Qtl
                      </span>
                    </div>
                    <p className="text-xs text-[#4A6355] truncate">
                      {act.poolOrBuyerName} · <CalendarClock className="inline h-3 w-3 mr-0.5" />
                      {act.dateLabel}
                    </p>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 shrink-0">
                    <div className="text-sm font-extrabold text-[#11241A] tabular-nums">
                      ₹{act.totalValue.toLocaleString('en-IN')}
                    </div>
                    <Badge
                      tone={
                        act.status === 'settled'
                          ? 'emerald'
                          : act.status === 'in_pool'
                            ? 'forest'
                            : 'amber'
                      }
                    >
                      {act.status.replace('_', ' ')}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Modals */}
      <Modal
        open={poolModalOpen}
        onClose={() => setPoolModalOpen(false)}
        title="Commit Harvest to FPO Pool (Demo)"
        subtitle="Lock your quintals into a collective grade-verified lot for institutional buyer bids."
      >
        <form onSubmit={handleJoinPoolSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#11241A] mb-1.5">
              Select Active FPO Pool
            </label>
            <select
              value={selectedPoolId}
              onChange={(e) => setSelectedPoolId(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
            >
              {fpoPools.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} (Target ₹{p.targetPricePerQtl}/Qtl)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#11241A] mb-1.5">
              Quantity to Commit (Quintals)
            </label>
            <input
              type="number"
              min={1}
              max={200}
              value={poolQty}
              onChange={(e) => setPoolQty(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-sm font-bold"
            />
          </div>
          <button
            type="submit"
            className="w-full min-h-[46px] rounded-xl bg-[#0B3B24] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>Confirm Pool Commitment</span>
            <ArrowUpRight className="h-4 w-4" />
          </button>
        </form>
      </Modal>

      <Modal
        open={transportModalOpen}
        onClose={() => setTransportModalOpen(false)}
        title="Book Shared Krishi Transport (Demo)"
        subtitle="Split logistics cost with nearby FPO farmers heading to the same mandi."
      >
        <form onSubmit={handleTransportSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#11241A] mb-1.5">
              Destination Collection Hub / APMC
            </label>
            <select
              value={transportMandi}
              onChange={(e) => setTransportMandi(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
            >
              <option>Lasalgaon APMC</option>
              <option>Nashik Collection Center</option>
              <option>Latur Soy Hub</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#11241A] mb-1.5">
              Load Weight (Quintals)
            </label>
            <input
              type="number"
              min={1}
              value={transportQty}
              onChange={(e) => setTransportQty(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-sm font-bold"
            />
          </div>
          <button
            type="submit"
            className="w-full min-h-[46px] rounded-xl bg-[#0B3B24] text-white text-sm font-bold cursor-pointer"
          >
            Request Shared Pickup Slot
          </button>
        </form>
      </Modal>

      <Modal
        open={addCropModalOpen}
        onClose={() => setAddCropModalOpen(false)}
        title="Add Harvest Crop Estimate (Demo)"
      >
        <form onSubmit={handleAddCropSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-[#11241A] mb-1">Crop Name</label>
            <select
              value={newCropName}
              onChange={(e) => setNewCropName(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
            >
              <option>Cotton</option>
              <option>Red Onion</option>
              <option>Soybean</option>
              <option>Sharbati Wheat</option>
              <option>Tur Dal</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">Variety</label>
              <input
                type="text"
                value={newCropVariety}
                onChange={(e) => setNewCropVariety(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">Acres</label>
              <input
                type="number"
                step="0.5"
                value={newCropAcres}
                onChange={(e) => setNewCropAcres(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#11241A] mb-1">Estimated Quintals</label>
            <input
              type="number"
              value={newCropQtl}
              onChange={(e) => setNewCropQtl(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-sm font-bold"
            />
          </div>
          <button
            type="submit"
            className="w-full min-h-[46px] rounded-xl bg-[#0B3B24] text-white text-sm font-bold cursor-pointer"
          >
            Save to Crop Overview
          </button>
        </form>
      </Modal>
    </div>
  );
}
