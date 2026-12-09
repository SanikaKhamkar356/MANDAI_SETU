import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  BookmarkCheck,
  Calculator,
  CheckCircle2,
  Clock,
  FlaskConical,
  Info,
  MapPin,
  Radio,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { NetRealizationChart } from '../components/charts/Charts';
import { Badge, Card, Modal } from '../components/ui/Primitives';
import { EmptyState, ErrorState } from '../components/ui/StateFeedback';
import { useApp } from '../context/AppContext';
import { MAHARASHTRA_ORIGINS } from '../data/maharashtraLocations';
import {
  deleteSavedComparison,
  loadSavedComparisons,
  saveComparisonSnapshot,
} from '../services/comparisonStorageService';
import {
  fetchMandiPrices,
  translateCommodity,
} from '../services/marketIntelligenceService';
import {
  DEFAULT_COST_ASSUMPTIONS,
  buildSellingOpportunitySummary,
  evaluateAndRankMandis,
} from '../services/netRealizationEngine';
import type {
  CostAssumptions,
  FinderInputs,
  MandiPriceResponse,
  QualityGrade,
  SavedComparison,
} from '../types/mandisetu';

const CROP_CHOICES = [
  'Onion',
  'Tomato',
  'Potato',
  'Soybean',
  'Cotton',
  'Wheat',
  'Tur (Arhar)',
  'Gram (Chana)',
];

function guessDefaultOriginId(district?: string): string {
  if (!district) return 'niphad';
  const d = district.toLowerCase();
  const match = MAHARASHTRA_ORIGINS.find((o) => o.district && o.district.toLowerCase() === d);
  return match?.id ?? 'niphad';
}

export function SmartMandiFinderScreen() {
  const { language, profile, pushToast } = useApp();

  const [inputs, setInputs] = useState<FinderInputs>(() => ({
    commodity: 'Onion',
    variety: '',
    quantityQtl: 25,
    grade: 'B',
    originId: guessDefaultOriginId(profile.district),
  }));

  const [costs, setCosts] = useState<CostAssumptions>(DEFAULT_COST_ASSUMPTIONS);
  const [showCostPanel, setShowCostPanel] = useState(true);
  const [includeOtherStates, setIncludeOtherStates] = useState(false);

  const [marketData, setMarketData] = useState<MandiPriceResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [savedList, setSavedList] = useState<SavedComparison[]>([]);
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [saveTitle, setSaveTitle] = useState('');

  const loadRates = useCallback(
    async (forceRefresh = false) => {
      if (forceRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);

      try {
        const res = await fetchMandiPrices({
          state: includeOtherStates ? 'all' : 'Maharashtra',
          commodity: inputs.commodity,
          page: 1,
          pageSize: 50,
          forceRefresh,
        });
        setMarketData(res);
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Unable to reach market data service.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [includeOtherStates, inputs.commodity]
  );

  useEffect(() => {
    loadRates(false);
  }, [loadRates]);

  useEffect(() => {
    loadSavedComparisons(profile.uid).then(setSavedList);
  }, [profile.uid]);

  const availableVarieties = useMemo(() => {
    const rows = marketData?.items ?? [];
    return Array.from(new Set(rows.map((r) => r.variety).filter(Boolean))).sort();
  }, [marketData]);

  const rankedResults = useMemo(() => {
    const rows = marketData?.items ?? [];
    return evaluateAndRankMandis(rows, inputs, costs);
  }, [marketData, inputs, costs]);

  const summary = useMemo(
    () => buildSellingOpportunitySummary(rankedResults, inputs.quantityQtl),
    [rankedResults, inputs.quantityQtl]
  );

  const openSaveModal = () => {
    const originLabel =
      MAHARASHTRA_ORIGINS.find((o) => o.id === inputs.originId)?.label.split(' (')[0] ??
      'Origin';
    setSaveTitle(
      `${inputs.quantityQtl} Qtl ${inputs.commodity} · ${originLabel}`
    );
    setSaveModalOpen(true);
  };

  const handleSaveComparison = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!summary.topRanked) return;

    const snapshot: SavedComparison = {
      id: `cmp-${Date.now()}`,
      title: saveTitle.trim() || `${inputs.quantityQtl} Qtl ${inputs.commodity}`,
      savedAt: new Date().toISOString(),
      inputs: { ...inputs },
      costs: { ...costs },
      topMandiName: summary.topRanked.record.market,
      topNetRealization: summary.topRanked.estimatedNetRealization,
      topModalPrice: summary.topRanked.record.modalPrice ?? summary.topRanked.applicablePricePerQtl,
      isLiveSource: summary.topRanked.record.isLive,
      recordsCompared: rankedResults.length,
    };

    const next = await saveComparisonSnapshot(snapshot, profile.uid);
    setSavedList(next);
    setSaveModalOpen(false);
    pushToast('Comparison Saved', `${snapshot.title} stored for quick reload.`);
  };

  const handleLoadSaved = (saved: SavedComparison) => {
    setInputs(saved.inputs);
    setCosts(saved.costs);
    pushToast('Saved Scenario Loaded', saved.title, 'info');
  };

  const handleDeleteSaved = async (id: string) => {
    const next = await deleteSavedComparison(id, profile.uid);
    setSavedList(next);
    pushToast('Comparison Removed', undefined, 'info');
  };

  const meta = marketData?.meta;

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#0B3B24]">
              Smart Mandi Finder &amp; Net Realization
            </h1>
            {meta && (
              <Badge tone={meta.isLive ? 'emerald' : 'demo'}>
                {meta.isLive ? (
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
          <p className="text-xs sm:text-sm text-[#4A6355] mt-0.5">
            Compare markets by estimated net realization after transport, handling, distance &amp; data freshness.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => loadRates(true)}
            disabled={refreshing || loading}
            className="min-h-[40px] px-3 rounded-xl border border-[#CFC9B8] bg-white text-xs font-bold text-[#0B3B24] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            disabled={!summary.topRanked}
            onClick={openSaveModal}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#0B3B24] hover:bg-[#14532D] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Bookmark className="h-3.5 w-3.5" />
            <span>Save Comparison</span>
          </button>
        </div>
      </div>

      {/* Inputs + Editable Cost Assumptions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card className="lg:col-span-7 space-y-4" padding="p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm sm:text-base font-extrabold text-[#0B3B24] flex items-center gap-2">
              <Calculator className="h-4 w-4 text-emerald-700" />
              1. Harvest Lot &amp; Origin Details
            </h2>
            <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#354E40] cursor-pointer">
              <input
                type="checkbox"
                checked={includeOtherStates}
                onChange={(e) => setIncludeOtherStates(e.target.checked)}
                className="accent-[#0B3B24]"
              />
              <span>Include nearby states</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Crop */}
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">Crop</label>
              <select
                value={inputs.commodity}
                onChange={(e) =>
                  setInputs((p) => ({ ...p, commodity: e.target.value, variety: '' }))
                }
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
              >
                {CROP_CHOICES.map((c) => (
                  <option key={c} value={c}>
                    {translateCommodity(c, language)} ({c})
                  </option>
                ))}
              </select>
            </div>

            {/* Variety */}
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">Variety</label>
              <select
                value={inputs.variety}
                onChange={(e) => setInputs((p) => ({ ...p, variety: e.target.value }))}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
              >
                <option value="">All Varieties (Compare All)</option>
                {availableVarieties.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Quantity */}
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">
                Quantity (Quintals)
              </label>
              <input
                type="number"
                min={1}
                max={1000}
                value={inputs.quantityQtl}
                onChange={(e) =>
                  setInputs((p) => ({
                    ...p,
                    quantityQtl: Math.max(1, Number(e.target.value) || 1),
                  }))
                }
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-sm font-extrabold text-[#0B3B24]"
              />
              <div className="flex gap-1 mt-1.5">
                {[10, 25, 50, 100].map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setInputs((p) => ({ ...p, quantityQtl: q }))}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer ${
                      inputs.quantityQtl === q
                        ? 'bg-[#0B3B24] text-white'
                        : 'bg-[#EFECE4] text-[#354E40]'
                    }`}
                  >
                    {q} Qtl
                  </button>
                ))}
              </div>
            </div>

            {/* Quality Grade */}
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">Quality Grade</label>
              <div className="grid grid-cols-3 gap-1">
                {(['A', 'B', 'C'] as QualityGrade[]).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setInputs((p) => ({ ...p, grade: g }))}
                    className={`min-h-[42px] rounded-xl text-xs font-extrabold border cursor-pointer ${
                      inputs.grade === g
                        ? 'bg-[#0B3B24] text-white border-[#0B3B24]'
                        : 'bg-[#FAF9F5] text-[#354E40] border-[#CFC9B8]'
                    }`}
                  >
                    Grade {g}
                  </button>
                ))}
              </div>
              <p className="text-[10px] text-[#5A7264] mt-1">
                {inputs.grade === 'B'
                  ? 'Uses reported Modal price'
                  : inputs.grade === 'A'
                    ? `Est. +${costs.gradeAPremiumPct}% (capped at Max)`
                    : `Est. -${costs.gradeCDiscountPct}% (floored at Min)`}
              </p>
            </div>

            {/* Origin Location */}
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">
                Origin Location
              </label>
              <select
                value={inputs.originId}
                onChange={(e) => setInputs((p) => ({ ...p, originId: e.target.value }))}
                className="w-full min-h-[42px] px-2.5 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
              >
                {MAHARASHTRA_ORIGINS.map((orig) => (
                  <option key={orig.id} value={orig.id}>
                    {orig.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </Card>

        {/* Cost Assumptions Panel */}
        <Card className="lg:col-span-5 space-y-3" padding="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowCostPanel((v) => !v)}
              className="text-sm sm:text-base font-extrabold text-[#0B3B24] flex items-center gap-2 cursor-pointer"
            >
              <SlidersHorizontal className="h-4 w-4 text-emerald-700" />
              <span>2. Cost Assumptions</span>
            </button>
            <button
              type="button"
              onClick={() => setCosts(DEFAULT_COST_ASSUMPTIONS)}
              className="text-[11px] font-bold text-[#4A6355] hover:text-[#0B3B24] inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" /> Reset
            </button>
          </div>

          {showCostPanel && (
            <div className="space-y-3">
              {/* Transport Mode */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#EFECE4]">
                <button
                  type="button"
                  onClick={() => setCosts((c) => ({ ...c, transportMode: 'per_km_qtl' }))}
                  className={`min-h-[34px] rounded-lg text-[11px] font-bold cursor-pointer ${
                    costs.transportMode === 'per_km_qtl'
                      ? 'bg-[#0B3B24] text-white'
                      : 'text-[#354E40]'
                  }`}
                >
                  ₹ / km / Qtl
                </button>
                <button
                  type="button"
                  onClick={() => setCosts((c) => ({ ...c, transportMode: 'flat_total' }))}
                  className={`min-h-[34px] rounded-lg text-[11px] font-bold cursor-pointer ${
                    costs.transportMode === 'flat_total'
                      ? 'bg-[#0B3B24] text-white'
                      : 'text-[#354E40]'
                  }`}
                >
                  Flat Trip Cost (₹)
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {costs.transportMode === 'per_km_qtl' ? (
                  <div>
                    <label className="block text-[11px] font-bold text-[#11241A] mb-1">
                      Transport (₹/km/Qtl)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={costs.transportRatePerKmQtl}
                      onChange={(e) =>
                        setCosts((c) => ({
                          ...c,
                          transportRatePerKmQtl: Math.max(0, Number(e.target.value) || 0),
                        }))
                      }
                      className="w-full min-h-[40px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-extrabold"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-[11px] font-bold text-[#11241A] mb-1">
                      Flat Transport (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="100"
                      value={costs.flatTransportExpense}
                      onChange={(e) =>
                        setCosts((c) => ({
                          ...c,
                          flatTransportExpense: Math.max(0, Number(e.target.value) || 0),
                        }))
                      }
                      className="w-full min-h-[40px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-extrabold"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-bold text-[#11241A] mb-1">
                    Handling (₹ / Qtl)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="5"
                    value={costs.handlingPerQtl}
                    onChange={(e) =>
                      setCosts((c) => ({
                        ...c,
                        handlingPerQtl: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-extrabold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-[#11241A] mb-1">
                    Other Charges (₹ total)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="50"
                    value={costs.otherChargesTotal}
                    onChange={(e) =>
                      setCosts((c) => ({
                        ...c,
                        otherChargesTotal: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-extrabold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#11241A] mb-1">
                    Fallback Flat (if dist N/A)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="100"
                    value={costs.flatTransportExpense}
                    onChange={(e) =>
                      setCosts((c) => ({
                        ...c,
                        flatTransportExpense: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-extrabold"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-[11px] font-semibold text-[#354E40] cursor-pointer">
                <input
                  type="checkbox"
                  checked={costs.gradeAdjustmentEnabled}
                  onChange={(e) =>
                    setCosts((c) => ({ ...c, gradeAdjustmentEnabled: e.target.checked }))
                  }
                  className="accent-[#0B3B24]"
                />
                <span>Apply Grade A/C price estimate within reported Min–Max band</span>
              </label>
            </div>
          )}
        </Card>
      </div>

      {/* Loading / Error / Results */}
      {errorMsg ? (
        <ErrorState
          title="Unable to Load Mandi Prices for Calculation"
          message={errorMsg}
          onRetry={() => loadRates(true)}
        />
      ) : loading ? (
        <div className="space-y-3" aria-busy="true">
          <div className="h-32 rounded-2xl skeleton-shimmer" />
          <div className="h-52 rounded-2xl skeleton-shimmer" />
        </div>
      ) : rankedResults.length === 0 ? (
        <EmptyState
          title={`No markets currently reporting ${inputs.commodity}`}
          description="Try enabling 'Include nearby states' or choosing another commodity."
          actionLabel="Include Nearby States"
          onAction={() => setIncludeOtherStates(true)}
        />
      ) : (
        <>
          {/* Selling Opportunity Summary + Honest Non-Guarantee Callout */}
          <Card
            className="bg-gradient-to-br from-[#0B3B24] to-[#14532D] text-white border-none space-y-4"
            padding="p-4 sm:p-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-emerald-300">
                  <TrendingUp className="h-3.5 w-3.5" />
                  <span>Selling Opportunity Summary</span>
                </div>
                <p className="text-sm sm:text-base font-bold leading-snug text-white">
                  {summary.headline}
                </p>
              </div>
              <Badge tone="forest" className="bg-white/10 border-white/20 text-emerald-100">
                {summary.totalCompared} markets compared
              </Badge>
            </div>

            {summary.topRanked && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="rounded-xl bg-white/10 p-3">
                  <div className="text-[10px] font-bold uppercase text-emerald-200/80">
                    #1 Recommended Rank
                  </div>
                  <div className="text-sm font-extrabold truncate mt-0.5">
                    {summary.topRanked.record.market}
                  </div>
                  <div className="text-[11px] text-emerald-200">
                    Score {summary.topRanked.compositeScore}/100
                  </div>
                </div>

                <div className="rounded-xl bg-white/10 p-3">
                  <div className="text-[10px] font-bold uppercase text-emerald-200/80">
                    Est. Net Realization
                  </div>
                  <div className="text-sm sm:text-base font-extrabold text-emerald-300 tabular-nums mt-0.5">
                    ₹{summary.topRanked.estimatedNetRealization.toLocaleString('en-IN')}
                  </div>
                  <div className="text-[11px] text-emerald-100 tabular-nums">
                    ₹{summary.topRanked.estimatedNetPerQtl.toLocaleString('en-IN')} / Qtl net
                  </div>
                </div>

                <div className="rounded-xl bg-white/10 p-3">
                  <div className="text-[10px] font-bold uppercase text-emerald-200/80">
                    Gross vs. Expenses
                  </div>
                  <div className="text-sm font-extrabold tabular-nums mt-0.5">
                    ₹{summary.topRanked.grossAmount.toLocaleString('en-IN')}
                  </div>
                  <div className="text-[11px] text-amber-200 tabular-nums">
                    -₹{summary.topRanked.totalExpenses.toLocaleString('en-IN')} est. costs
                  </div>
                </div>

                <div className="rounded-xl bg-white/10 p-3">
                  <div className="text-[10px] font-bold uppercase text-emerald-200/80">
                    Report Freshness
                  </div>
                  <div className="text-sm font-extrabold mt-0.5">
                    {summary.freshCount} Fresh
                  </div>
                  <div className="text-[11px] text-emerald-100">
                    {summary.delayedCount} delayed (&gt;2d)
                  </div>
                </div>
              </div>
            )}

            <div className="rounded-xl bg-black/20 border border-white/10 p-3 text-[11px] text-emerald-100/90 space-y-1">
              {summary.advisoryNotes.map((note) => (
                <div key={note} className="flex items-start gap-2">
                  <Info className="h-3.5 w-3.5 text-amber-300 shrink-0 mt-0.5" />
                  <span>{note}</span>
                </div>
              ))}
            </div>
          </Card>

          {/* Comparison Chart */}
          <Card className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm sm:text-base font-extrabold text-[#0B3B24]">
                  Net Realization vs. Expenses Comparison (Top 5)
                </h2>
                <p className="text-xs text-[#4A6355]">
                  Visualizes how transport &amp; handling charges impact gross mandi revenue.
                </p>
              </div>
              <Badge tone={meta?.isLive ? 'emerald' : 'demo'}>
                {meta?.isLive ? 'LIVE BASIS' : 'DEMO BASIS'}
              </Badge>
            </div>
            <NetRealizationChart results={rankedResults} />
          </Card>

          {/* Ranked Markets Detailed Breakdown */}
          <section className="space-y-3">
            <h2 className="text-base sm:text-lg font-extrabold text-[#0B3B24]">
              Ranked Mandis &amp; Transparent Cost Breakdown
            </h2>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {rankedResults.map((item) => (
                <Card
                  key={item.record.id}
                  padding="p-4 sm:p-5"
                  className={`flex flex-col justify-between gap-3.5 ${
                    item.rank === 1 ? 'border-emerald-600 ring-1 ring-emerald-500/30' : ''
                  }`}
                >
                  {/* Top Row: Rank, Market, Score */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-2 py-0.5 rounded-lg text-xs font-extrabold ${
                            item.rank === 1
                              ? 'bg-[#0B3B24] text-emerald-200'
                              : 'bg-[#EFECE4] text-[#354E40]'
                          }`}
                        >
                          Rank #{item.rank}
                        </span>
                        <h3 className="text-base font-extrabold text-[#11241A]">
                          {item.record.market}
                        </h3>
                        <Badge tone={item.record.isDelayed ? 'amber' : 'emerald'}>
                          {item.record.freshnessLabel}
                        </Badge>
                      </div>
                      <p className="text-xs text-[#4A6355] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3 text-emerald-700" />
                          {item.record.district}, {item.record.state}
                        </span>
                        <span>·</span>
                        <span>Variety: {item.record.variety}</span>
                      </p>
                      <p className="text-[11px] font-semibold text-[#5A7264]">
                        {item.distanceSourceNote}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-xs font-extrabold text-[#0B3B24] bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-xl tabular-nums">
                        Score {item.compositeScore}/100
                      </div>
                      <div className="text-[10px] font-semibold text-[#5A7264] mt-1">
                        {item.record.lastUpdatedDate}
                      </div>
                    </div>
                  </div>

                  {/* Separated Financial Ledger: Price vs Expenses vs Estimated Net */}
                  <div className="rounded-xl bg-[#FAF8F2] border border-[#E7E2D5] p-3.5 space-y-2 text-xs tabular-nums">
                    <div className="flex items-center justify-between text-[#4A6355]">
                      <span>
                        Market Rate Basis ({item.priceBasisLabel})
                      </span>
                      <span className="font-bold text-[#11241A]">
                        ₹{item.applicablePricePerQtl.toLocaleString('en-IN')} / Qtl
                      </span>
                    </div>
                    <div className="flex items-center justify-between font-bold text-[#11241A]">
                      <span>Gross Selling Amount ({inputs.quantityQtl} Qtl)</span>
                      <span>₹{item.grossAmount.toLocaleString('en-IN')}</span>
                    </div>
                    <div className="border-t border-dashed border-[#DAD4C3] pt-1.5 space-y-1 text-[11px]">
                      <div className="flex justify-between text-amber-900">
                        <span>Less: Est. Transport Expense</span>
                        <span>- ₹{item.transportExpense.toLocaleString('en-IN')}</span>
                      </div>
                      <div className="flex justify-between text-amber-900">
                        <span>
                          Less: Handling ({costs.handlingPerQtl} ₹/Qtl × {inputs.quantityQtl})
                        </span>
                        <span>- ₹{item.handlingExpense.toLocaleString('en-IN')}</span>
                      </div>
                      <div className="flex justify-between text-amber-900">
                        <span>Less: Other Entered Charges</span>
                        <span>- ₹{item.otherCharges.toLocaleString('en-IN')}</span>
                      </div>
                    </div>
                    <div className="border-t border-[#D6D0BE] pt-2 flex items-center justify-between">
                      <span className="font-extrabold text-[#0B3B24]">
                        Estimated Net Realization (Not Guaranteed)
                      </span>
                      <span className="text-base font-extrabold text-[#0B3B24]">
                        ₹{item.estimatedNetRealization.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="flex justify-between text-[11px] font-semibold text-[#5A7264]">
                      <span>Net per Quintal: ₹{item.estimatedNetPerQtl.toLocaleString('en-IN')}/Qtl</span>
                      <span>Source: {item.record.isLive ? 'AGMARKNET (Live)' : 'Demo Fallback'}</span>
                    </div>
                  </div>

                  {/* Factor Score Bars */}
                  <div className="grid grid-cols-4 gap-2 text-[10px] font-bold text-center">
                    {[
                      { label: 'Net (55%)', val: item.factorScores.netRealization },
                      { label: 'Fresh (20%)', val: item.factorScores.freshness },
                      { label: 'Dist (15%)', val: item.factorScores.distance },
                      { label: 'Suit (10%)', val: item.factorScores.suitability },
                    ].map((f) => (
                      <div key={f.label} className="rounded-lg bg-[#F4F1E9] p-1.5">
                        <div className="text-[#5A7264]">{f.label}</div>
                        <div className="text-xs font-extrabold text-[#0B3B24] tabular-nums">
                          {f.val}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Transparent Explanation */}
                  <div className="space-y-1 text-[11px]">
                    {item.reasons.map((r) => (
                      <div key={r} className="flex items-start gap-1.5 text-[#354E40]">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700 shrink-0 mt-0.5" />
                        <span>{r}</span>
                      </div>
                    ))}
                    {item.cautions.map((c) => (
                      <div key={c} className="flex items-start gap-1.5 text-amber-800">
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
                        <span>{c}</span>
                      </div>
                    ))}
                  </div>
                </Card>
              ))}
            </div>
          </section>
        </>
      )}

      {/* Saved Comparisons Section */}
      <Card className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-[#0B3B24] flex items-center gap-2">
            <BookmarkCheck className="h-4 w-4 text-emerald-700" />
            Saved Comparisons ({savedList.length})
          </h2>
          <span className="text-[11px] font-semibold text-[#5A7264]">
            Synced to account &amp; local storage
          </span>
        </div>

        {savedList.length === 0 ? (
          <p className="text-xs text-[#5A7264]">
            No saved comparisons yet. Click &ldquo;Save Comparison&rdquo; above to keep a snapshot
            of your crop, costs, and top ranked mandi.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {savedList.map((saved) => (
              <div
                key={saved.id}
                className="rounded-xl border border-[#EAE5D7] bg-[#FAF9F5] p-3.5 flex flex-col justify-between gap-2.5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#11241A] truncate">
                      {saved.title}
                    </span>
                    <Badge tone={saved.isLiveSource ? 'emerald' : 'demo'}>
                      {saved.isLiveSource ? 'Live' : 'Demo'}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-[#4A6355] mt-1">
                    Top: <strong>{saved.topMandiName}</strong> · Est. Net{' '}
                    <strong>₹{saved.topNetRealization.toLocaleString('en-IN')}</strong>
                  </p>
                  <p className="text-[10px] text-[#5A7264] mt-0.5 flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {new Date(saved.savedAt).toLocaleString('en-IN')}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleLoadSaved(saved)}
                    className="flex-1 min-h-[34px] rounded-lg bg-[#0B3B24] text-white text-[11px] font-bold cursor-pointer"
                  >
                    Load Scenario
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSaved(saved.id)}
                    aria-label="Delete saved comparison"
                    className="min-h-[34px] px-2.5 rounded-lg border border-[#D7D1C0] bg-white text-rose-700 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Save Comparison Modal */}
      <Modal
        open={saveModalOpen}
        onClose={() => setSaveModalOpen(false)}
        title="Save Mandi Comparison"
        subtitle="Store your crop parameters, cost assumptions, and ranked market snapshot."
      >
        <form onSubmit={handleSaveComparison} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#11241A] mb-1.5">
              Comparison Label
            </label>
            <input
              type="text"
              required
              value={saveTitle}
              onChange={(e) => setSaveTitle(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-sm font-semibold"
            />
          </div>
          {summary.topRanked && (
            <div className="rounded-xl bg-[#F5F2EA] p-3 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-[#4A6355]">Top Ranked Market:</span>
                <span className="font-bold text-[#11241A]">{summary.topRanked.record.market}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4A6355]">Est. Net Realization:</span>
                <span className="font-extrabold text-[#0B3B24]">
                  ₹{summary.topRanked.estimatedNetRealization.toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          )}
          <button
            type="submit"
            className="w-full min-h-[46px] rounded-xl bg-[#0B3B24] text-white text-sm font-bold cursor-pointer"
          >
            Save Snapshot
          </button>
        </form>
      </Modal>
    </div>
  );
}
