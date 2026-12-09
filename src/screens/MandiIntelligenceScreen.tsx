import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownUp,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Database,
  Filter,
  FlaskConical,
  MapPin,
  Radio,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { MandiMinMaxTrendChart } from '../components/charts/Charts';
import { Badge, Card } from '../components/ui/Primitives';
import { EmptyState, ErrorState } from '../components/ui/StateFeedback';
import { useApp } from '../context/AppContext';
import {
  fetchMandiPrices,
  fetchMandiPriceTrends,
  translateCommodity,
} from '../services/marketIntelligenceService';
import type {
  MandiPriceResponse,
  MandiQueryFilters,
  MandiTrendResponse,
  MarketSortField,
} from '../types/mandisetu';

const QUICK_COMMODITIES = [
  '',
  'Onion',
  'Tomato',
  'Potato',
  'Soybean',
  'Cotton',
  'Wheat',
  'Tur (Arhar)',
  'Gram (Chana)',
];

function formatPrice(val: number | null): string {
  if (val === null) return 'N/A';
  return `₹${val.toLocaleString('en-IN')}`;
}

export function MandiIntelligenceScreen() {
  const { language, pushToast } = useApp();

  const [filters, setFilters] = useState<MandiQueryFilters>({
    state: 'Maharashtra',
    district: '',
    mandi: '',
    commodity: '',
    variety: '',
    date: '',
    search: '',
    sortBy: 'modalPrice',
    sortOrder: 'desc',
    page: 1,
    pageSize: 6,
  });

  const [searchInput, setSearchInput] = useState('');
  const [filtersExpanded, setFiltersExpanded] = useState(true);
  const [simulateOutage, setSimulateOutage] = useState(false);

  const [data, setData] = useState<MandiPriceResponse | null>(null);
  const [trendData, setTrendData] = useState<MandiTrendResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadIntelligence = useCallback(
    async (
      activeFilters: MandiQueryFilters,
      forceRefresh = false,
      simulateErrorOverride?: boolean
    ) => {
      if (forceRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);

      try {
        const trendCommodity = activeFilters.commodity || 'Onion';
        const shouldSimulateError =
          simulateErrorOverride !== undefined ? simulateErrorOverride : simulateOutage;
        const [priceRes, trendRes] = await Promise.all([
          fetchMandiPrices({
            ...activeFilters,
            forceRefresh,
            simulateError: shouldSimulateError,
          }),
          fetchMandiPriceTrends({
            state: activeFilters.state,
            district: activeFilters.district,
            mandi: activeFilters.mandi,
            commodity: trendCommodity,
            variety: activeFilters.variety,
            forceRefresh,
          }),
        ]);
        setData(priceRes);
        setTrendData(trendRes);
        if (forceRefresh) {
          pushToast(
            priceRes.meta.isLive ? 'Live AGMARKNET Refreshed' : 'Market Snapshot Refreshed (Demo)',
            priceRes.meta.source,
            priceRes.meta.isLive ? 'success' : 'info'
          );
        }
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Unable to reach MANDISETU Market Data Service.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [simulateOutage, pushToast]
  );

  useEffect(() => {
    loadIntelligence(filters, false);
  }, [filters, loadIntelligence]);

  // Debounced search sync
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setFilters((prev) =>
        prev.search === searchInput ? prev : { ...prev, search: searchInput, page: 1 }
      );
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const updateFilter = (patch: Partial<MandiQueryFilters>) => {
    setFilters((prev) => ({ ...prev, ...patch, page: 1 }));
  };

  const resetAllFilters = () => {
    setSearchInput('');
    setSimulateOutage(false);
    setFilters({
      state: 'Maharashtra',
      district: '',
      mandi: '',
      commodity: '',
      variety: '',
      date: '',
      search: '',
      sortBy: 'modalPrice',
      sortOrder: 'desc',
      page: 1,
      pageSize: 6,
    });
  };

  const meta = data?.meta;
  const items = data?.items ?? [];
  const pagination = data?.pagination;
  const facets = data?.facets;

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Page Title & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#0B3B24]">
              Maharashtra Mandi Price Intelligence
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
            Daily APMC min, modal &amp; max wholesale rates with multi-facet filtering and trend analysis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => loadIntelligence(filters, true)}
            disabled={refreshing || loading}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#0B3B24] hover:bg-[#14532D] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? 'Refreshing...' : 'Refresh Rates'}</span>
          </button>

          <button
            type="button"
            onClick={() => setSimulateOutage((s) => !s)}
            className={`min-h-[40px] px-3 rounded-xl border text-xs font-bold cursor-pointer ${
              simulateOutage
                ? 'bg-rose-50 border-rose-300 text-rose-800'
                : 'bg-white border-[#CFC9B8] text-[#4A6355] hover:bg-rose-50'
            }`}
          >
            {simulateOutage ? 'Restore Service' : 'Test API Error'}
          </button>
        </div>
      </div>

      {/* Honest Data Source & Freshness Status Banner */}
      {meta && (
        <div
          className={`rounded-2xl border px-4 py-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
            meta.isLive
              ? 'bg-emerald-50/80 border-emerald-200 text-emerald-950'
              : 'bg-amber-50/95 border-amber-300 text-amber-950'
          }`}
        >
          <div className="space-y-0.5">
            <div className="font-extrabold flex flex-wrap items-center gap-2">
              <Database className="h-3.5 w-3.5 shrink-0" />
              <span>Source: {meta.source}</span>
              {meta.delayedCount > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-200/80 text-amber-950 text-[10px] font-extrabold">
                  <Clock className="h-3 w-3" /> {meta.delayedCount} delayed report(s)
                </span>
              )}
            </div>
            <p className="text-[11px] opacity-90">{meta.statusReason}</p>
          </div>
          <div className="text-[11px] font-semibold shrink-0 tabular-nums">
            Fetched: {new Date(meta.fetchedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
            {meta.cacheHit ? ' (Cached)' : ''}
          </div>
        </div>
      )}

      {/* Quick Commodity Chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {QUICK_COMMODITIES.map((c) => {
          const active = filters.commodity.toLowerCase() === c.toLowerCase();
          return (
            <button
              key={c || 'all'}
              type="button"
              onClick={() => updateFilter({ commodity: c, variety: '' })}
              className={`min-h-[36px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'bg-[#0B3B24] text-white shadow-xs'
                  : 'bg-white border border-[#DED8C8] text-[#354E40] hover:bg-emerald-50'
              }`}
            >
              {c === '' ? 'All Crops' : translateCommodity(c, language)}
            </button>
          );
        })}
      </div>

      {/* Search + Multi-Facet Filter Card */}
      <Card padding="p-4" className="space-y-3.5">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-[#5A7264] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search mandi, district, commodity, or variety..."
              className="w-full min-h-[42px] pl-10 pr-4 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs sm:text-sm font-semibold text-[#11241A] focus:outline-none focus:border-[#0B3B24]"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFiltersExpanded((v) => !v)}
              className="min-h-[42px] px-3.5 rounded-xl border border-[#CFC9B8] bg-white text-xs font-bold text-[#0B3B24] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>{filtersExpanded ? 'Hide Filters' : 'Show Filters'}</span>
            </button>

            <button
              type="button"
              onClick={resetAllFilters}
              className="min-h-[42px] px-3 rounded-xl bg-[#F3F0E8] hover:bg-[#E7E2D5] text-xs font-bold text-[#354E40] inline-flex items-center gap-1 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {filtersExpanded && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-1">
            {/* State */}
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#5A7264] mb-1">
                State
              </label>
              <select
                value={filters.state}
                onChange={(e) =>
                  updateFilter({
                    state: e.target.value,
                    district: '',
                    mandi: '',
                    variety: '',
                  })
                }
                className="w-full min-h-[40px] px-2.5 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
              >
                <option value="Maharashtra">Maharashtra</option>
                <option value="all">All States</option>
                {(facets?.states ?? [])
                  .filter((s) => s !== 'Maharashtra')
                  .map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
              </select>
            </div>

            {/* District */}
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#5A7264] mb-1">
                District
              </label>
              <select
                value={filters.district}
                onChange={(e) =>
                  updateFilter({ district: e.target.value, mandi: '' })
                }
                className="w-full min-h-[40px] px-2.5 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
              >
                <option value="">All Districts</option>
                {(facets?.districts ?? []).map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            {/* Mandi */}
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#5A7264] mb-1">
                Mandi / Market
              </label>
              <select
                value={filters.mandi}
                onChange={(e) => updateFilter({ mandi: e.target.value })}
                className="w-full min-h-[40px] px-2.5 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
              >
                <option value="">All Mandis</option>
                {(facets?.mandis ?? []).map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            {/* Commodity */}
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#5A7264] mb-1">
                Commodity
              </label>
              <select
                value={filters.commodity}
                onChange={(e) =>
                  updateFilter({ commodity: e.target.value, variety: '' })
                }
                className="w-full min-h-[40px] px-2.5 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
              >
                <option value="">All Commodities</option>
                {(facets?.commodities ?? []).map((c) => (
                  <option key={c} value={c}>
                    {translateCommodity(c, language)}
                  </option>
                ))}
              </select>
            </div>

            {/* Variety */}
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#5A7264] mb-1">
                Variety
              </label>
              <select
                value={filters.variety}
                onChange={(e) => updateFilter({ variety: e.target.value })}
                className="w-full min-h-[40px] px-2.5 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
              >
                <option value="">All Varieties</option>
                {(facets?.varieties ?? []).map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            {/* Date */}
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#5A7264] mb-1">
                Arrival Date
              </label>
              <select
                value={filters.date}
                onChange={(e) => updateFilter({ date: e.target.value })}
                className="w-full min-h-[40px] px-2.5 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
              >
                <option value="">All Dates</option>
                {(facets?.dates ?? []).map((dt) => (
                  <option key={dt} value={dt}>
                    {dt}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Sorting & Page Size Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EFECE4] text-xs">
          <div className="flex items-center gap-2 text-[#4A6355] font-semibold">
            <Filter className="h-3.5 w-3.5 text-[#0B3B24]" />
            <span>
              {pagination ? `${pagination.totalItems} records found` : 'Loading records...'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1">
              <ArrowDownUp className="h-3.5 w-3.5 text-[#5A7264]" />
              <select
                aria-label="Sort by"
                value={filters.sortBy}
                onChange={(e) =>
                  updateFilter({ sortBy: e.target.value as MarketSortField })
                }
                className="min-h-[34px] px-2 rounded-lg border border-[#CFC9B8] bg-white text-xs font-bold"
              >
                <option value="modalPrice">Modal Price</option>
                <option value="minPrice">Min Price</option>
                <option value="maxPrice">Max Price</option>
                <option value="date">Updated Date</option>
                <option value="commodity">Commodity</option>
                <option value="market">Market Name</option>
              </select>
              <button
                type="button"
                onClick={() =>
                  updateFilter({
                    sortOrder: filters.sortOrder === 'desc' ? 'asc' : 'desc',
                  })
                }
                className="min-h-[34px] px-2.5 rounded-lg border border-[#CFC9B8] bg-white text-xs font-bold text-[#0B3B24] cursor-pointer"
              >
                {filters.sortOrder === 'desc' ? 'High → Low' : 'Low → High'}
              </button>
            </div>

            <select
              aria-label="Records per page"
              value={filters.pageSize}
              onChange={(e) => updateFilter({ pageSize: Number(e.target.value) })}
              className="min-h-[34px] px-2 rounded-lg border border-[#CFC9B8] bg-white text-xs font-bold"
            >
              <option value={6}>6 / page</option>
              <option value={12}>12 / page</option>
              <option value={24}>24 / page</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Error / Loading / Data Views */}
      {errorMsg ? (
        <ErrorState
          title="Market Price Service Unavailable"
          message={errorMsg}
          onRetry={() => {
            setSimulateOutage(false);
            loadIntelligence(filters, true, false);
          }}
        />
      ) : loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5" aria-busy="true">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="rounded-2xl bg-white border border-[#E3DEC9] p-4 space-y-3"
            >
              <div className="h-4 w-32 rounded skeleton-shimmer" />
              <div className="h-3 w-48 rounded skeleton-shimmer" />
              <div className="h-14 w-full rounded-xl skeleton-shimmer" />
            </div>
          ))}
        </div>
      ) : (
        <>
          {/* Price Trend Chart */}
          {trendData && (
            <Card className="space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold text-[#0B3B24]">
                    Price Trend · {translateCommodity(filters.commodity || 'Onion', language)} (
                    {filters.mandi || filters.district || (filters.state === 'all' ? 'All India' : filters.state)})
                  </h2>
                  <p className="text-[11px] text-[#4A6355] mt-0.5">{trendData.meta.note}</p>
                </div>
                <Badge tone={trendData.meta.isLive ? 'emerald' : 'demo'}>
                  {trendData.meta.isLive ? 'LIVE SERIES' : 'DEMO TREND'}
                </Badge>
              </div>
              <MandiMinMaxTrendChart points={trendData.points} height={195} />
            </Card>
          )}

          {/* No-Data State */}
          {items.length === 0 ? (
            <EmptyState
              title="No mandi price records match your filters"
              description="Try clearing district/variety filters, changing the date, or expanding State to All States."
              actionLabel="Reset Filters"
              onAction={resetAllFilters}
            />
          ) : (
            <>
              {/* Mobile Cards (360px - 767px) */}
              <div className="grid grid-cols-1 gap-3 md:hidden">
                {items.map((row) => (
                  <Card key={row.id} padding="p-4" className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="text-base font-extrabold text-[#11241A]">
                            {translateCommodity(row.commodity, language)}
                          </h3>
                          <Badge tone="neutral">{row.variety}</Badge>
                        </div>
                        <p className="text-xs text-[#4A6355] mt-0.5 flex items-center gap-1">
                          <MapPin className="h-3 w-3 text-emerald-700 shrink-0" />
                          <span className="truncate">
                            {row.market} · {row.district}, {row.state}
                          </span>
                        </p>
                      </div>
                      <Badge tone={row.isDelayed ? 'amber' : 'emerald'}>
                        {row.freshnessLabel}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#FAF8F2] border border-[#EAE5D7] p-2.5 text-center">
                      <div>
                        <div className="text-[10px] font-bold uppercase text-[#5A7264]">Min</div>
                        <div className="text-sm font-extrabold text-[#11241A] tabular-nums">
                          {formatPrice(row.minPrice)}
                        </div>
                      </div>
                      <div className="border-x border-[#E4DEC9]">
                        <div className="text-[10px] font-bold uppercase text-emerald-800">Modal</div>
                        <div className="text-sm font-extrabold text-[#0B3B24] tabular-nums">
                          {formatPrice(row.modalPrice)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] font-bold uppercase text-[#5A7264]">Max</div>
                        <div className="text-sm font-extrabold text-[#11241A] tabular-nums">
                          {formatPrice(row.maxPrice)}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5A7264]">
                      <span className="font-semibold">
                        {row.unit} · {row.isLive ? 'AGMARKNET (Live)' : 'Demo Fallback'}
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold tabular-nums">
                        <Calendar className="h-3 w-3" /> {row.lastUpdatedDate}
                      </span>
                    </div>
                  </Card>
                ))}
              </div>

              {/* Desktop / Tablet Data Table (md+) */}
              <Card padding="p-0" className="hidden md:block overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#F4F1E9] border-b border-[#E3DEC9] text-[#354E40] uppercase text-[10px] tracking-wider">
                        <th className="py-3 px-4 font-extrabold">Commodity</th>
                        <th className="py-3 px-3 font-extrabold">Variety</th>
                        <th className="py-3 px-3 font-extrabold">Market / Mandi</th>
                        <th className="py-3 px-3 font-extrabold text-right">Min</th>
                        <th className="py-3 px-3 font-extrabold text-right">Modal</th>
                        <th className="py-3 px-3 font-extrabold text-right">Max</th>
                        <th className="py-3 px-3 font-extrabold">Unit</th>
                        <th className="py-3 px-3 font-extrabold">Source</th>
                        <th className="py-3 px-4 font-extrabold">Last Updated</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFECE4]">
                      {items.map((row) => (
                        <tr key={row.id} className="hover:bg-[#FAF9F5]">
                          <td className="py-3 px-4 font-extrabold text-[#11241A]">
                            {translateCommodity(row.commodity, language)}
                            {row.grade && (
                              <span className="ml-1.5 text-[10px] font-semibold text-[#5A7264]">
                                ({row.grade})
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 font-semibold text-[#354E40]">{row.variety}</td>
                          <td className="py-3 px-3">
                            <div className="font-bold text-[#11241A]">{row.market}</div>
                            <div className="text-[11px] text-[#5A7264]">
                              {row.district}, {row.state}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-right font-semibold tabular-nums">
                            {formatPrice(row.minPrice)}
                          </td>
                          <td className="py-3 px-3 text-right font-extrabold text-[#0B3B24] tabular-nums">
                            {formatPrice(row.modalPrice)}
                          </td>
                          <td className="py-3 px-3 text-right font-semibold tabular-nums">
                            {formatPrice(row.maxPrice)}
                          </td>
                          <td className="py-3 px-3 text-[#4A6355] whitespace-nowrap">{row.unit}</td>
                          <td className="py-3 px-3">
                            <Badge tone={row.isLive ? 'emerald' : 'demo'}>
                              {row.isLive ? 'AGMARKNET' : 'Demo Fallback'}
                            </Badge>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="font-semibold text-[#11241A] tabular-nums">
                              {row.lastUpdatedDate}
                            </div>
                            <div
                              className={`text-[10px] font-bold ${
                                row.isDelayed ? 'text-amber-700' : 'text-emerald-700'
                              }`}
                            >
                              {row.isDelayed && <AlertTriangle className="inline h-3 w-3 mr-0.5" />}
                              {row.freshnessLabel}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>

              {/* Pagination Controls */}
              {pagination && pagination.totalPages > 1 && (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <span className="text-xs font-semibold text-[#4A6355] tabular-nums">
                    Page {pagination.page} of {pagination.totalPages} · {pagination.totalItems} total
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={pagination.page <= 1}
                      onClick={() =>
                        setFilters((p) => ({ ...p, page: Math.max(1, p.page - 1) }))
                      }
                      className="min-h-[38px] px-3 rounded-xl border border-[#CFC9B8] bg-white disabled:opacity-40 text-xs font-bold text-[#0B3B24] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ChevronLeft className="h-4 w-4" /> Prev
                    </button>
                    <button
                      type="button"
                      disabled={pagination.page >= pagination.totalPages}
                      onClick={() =>
                        setFilters((p) => ({
                          ...p,
                          page: Math.min(pagination.totalPages, p.page + 1),
                        }))
                      }
                      className="min-h-[38px] px-3 rounded-xl border border-[#CFC9B8] bg-white disabled:opacity-40 text-xs font-bold text-[#0B3B24] inline-flex items-center gap-1 cursor-pointer"
                    >
                      Next <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {/* Attribution Footer */}
          {meta && (
            <p className="text-[11px] text-[#5A7264] pt-1">{meta.termsAttribution}</p>
          )}
        </>
      )}
    </div>
  );
}
