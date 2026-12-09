/**
 * Reusable Market-Data Adapter & Query Engine
 * Normalizes heterogeneous agricultural market feeds (AGMARKNET/OGD, e-NAM, Demo)
 * into a unified, strictly-typed schema with honest freshness and source metadata.
 */

export const MARKET_PRICE_UNIT = '₹ / Quintal';

/**
 * Parses AGMARKNET dates (DD/MM/YYYY or YYYY-MM-DD) into ISO YYYY-MM-DD.
 */
export function parseMarketDateToIso(rawDate) {
  if (!rawDate || typeof rawDate !== 'string') return '';
  const trimmed = rawDate.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const ddmmyyyy = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  if (ddmmyyyy) {
    const [, dd, mm, yyyy] = ddmmyyyy;
    return `${yyyy}-${mm}-${dd}`;
  }
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return '';
}

export function parseNumericPrice(raw) {
  if (raw === null || raw === undefined || raw === '') return null;
  const num = Number(String(raw).replace(/,/g, '').trim());
  if (!Number.isFinite(num) || num <= 0) return null;
  return Math.round(num);
}

export function computeFreshness(isoDate, referenceDate = new Date()) {
  if (!isoDate) {
    return { isDelayed: true, delayDays: null, freshnessLabel: 'Date unavailable' };
  }
  const refIso = referenceDate.toISOString().slice(0, 10);
  const d1 = new Date(`${isoDate}T00:00:00Z`).getTime();
  const d2 = new Date(`${refIso}T00:00:00Z`).getTime();
  if (Number.isNaN(d1) || Number.isNaN(d2)) {
    return { isDelayed: true, delayDays: null, freshnessLabel: 'Date unknown' };
  }
  const diffDays = Math.max(0, Math.round((d2 - d1) / (1000 * 60 * 60 * 24)));
  if (diffDays === 0) {
    return { isDelayed: false, delayDays: 0, freshnessLabel: 'Updated today' };
  }
  if (diffDays === 1) {
    return { isDelayed: false, delayDays: 1, freshnessLabel: '1 day ago' };
  }
  return {
    isDelayed: diffDays > 2,
    delayDays: diffDays,
    freshnessLabel: `${diffDays} days ago`,
  };
}

/**
 * Normalizes a raw market price record into the canonical MANDISETU schema.
 */
export function normalizeMarketRecord(raw, { source, isLive, referenceDate = new Date() }) {
  const state = String(raw.state || 'Unknown State').trim();
  const district = String(raw.district || 'Unknown District').trim();
  const market = String(raw.market || raw.mandi || 'Unknown Market').trim();
  const commodity = String(raw.commodity || 'Unknown Commodity').trim();
  const variety = String(raw.variety || 'Standard / Unspecified').trim() || 'Standard / Unspecified';
  const grade = String(raw.grade || 'FAQ').trim() || 'FAQ';

  const arrivalDateRaw = String(raw.arrival_date || raw.arrivalDate || '').trim();
  const arrivalDateIso = parseMarketDateToIso(arrivalDateRaw);
  const freshness = computeFreshness(arrivalDateIso, referenceDate);

  const minPrice = parseNumericPrice(raw.min_price ?? raw.minPrice);
  const maxPrice = parseNumericPrice(raw.max_price ?? raw.maxPrice);
  const modalPrice = parseNumericPrice(raw.modal_price ?? raw.modalPrice);

  const idSeed = `${state}|${district}|${market}|${commodity}|${variety}|${arrivalDateIso || 'na'}`
    .toLowerCase()
    .replace(/[^a-z0-9|]/g, '-');

  return {
    id: idSeed,
    state,
    district,
    market,
    commodity,
    variety,
    grade,
    minPrice,
    maxPrice,
    modalPrice,
    unit: MARKET_PRICE_UNIT,
    source,
    isLive,
    lastUpdatedDate: arrivalDateIso || arrivalDateRaw || 'Unavailable',
    arrivalDateRaw: arrivalDateRaw || arrivalDateIso || 'Unavailable',
    isDelayed: freshness.isDelayed,
    delayDays: freshness.delayDays,
    freshnessLabel: freshness.freshnessLabel,
    priceIncomplete: minPrice === null || maxPrice === null || modalPrice === null,
  };
}

/**
 * Filters, computes available facet options, sorts, and paginates normalized records.
 */
export function queryNormalizedRecords(records, params = {}) {
  const {
    state = 'Maharashtra',
    district = '',
    mandi = '',
    commodity = '',
    variety = '',
    date = '',
    search = '',
    sortBy = 'modalPrice',
    sortOrder = 'desc',
    page = 1,
    pageSize = 8,
  } = params;

  const eq = (a, b) => a.toLowerCase() === b.toLowerCase();

  // Facets scoped progressively so dropdown options stay meaningful
  const stateFiltered =
    !state || eq(state, 'all')
      ? records
      : records.filter((r) => eq(r.state, state));

  const districtFiltered = !district
    ? stateFiltered
    : stateFiltered.filter((r) => eq(r.district, district));

  const mandiFiltered = !mandi
    ? districtFiltered
    : districtFiltered.filter((r) => eq(r.market, mandi));

  const commodityFiltered = !commodity
    ? mandiFiltered
    : mandiFiltered.filter((r) => eq(r.commodity, commodity));

  const varietyFiltered = !variety
    ? commodityFiltered
    : commodityFiltered.filter((r) => eq(r.variety, variety));

  const dateFiltered = !date
    ? varietyFiltered
    : varietyFiltered.filter((r) => r.lastUpdatedDate === date);

  const q = String(search || '').trim().toLowerCase();
  const searched = !q
    ? dateFiltered
    : dateFiltered.filter(
        (r) =>
          r.commodity.toLowerCase().includes(q) ||
          r.variety.toLowerCase().includes(q) ||
          r.market.toLowerCase().includes(q) ||
          r.district.toLowerCase().includes(q) ||
          r.state.toLowerCase().includes(q)
      );

  const dir = sortOrder === 'asc' ? 1 : -1;
  const sorted = [...searched].sort((a, b) => {
    switch (sortBy) {
      case 'minPrice':
        return ((a.minPrice ?? -1) - (b.minPrice ?? -1)) * dir;
      case 'maxPrice':
        return ((a.maxPrice ?? -1) - (b.maxPrice ?? -1)) * dir;
      case 'commodity':
        return a.commodity.localeCompare(b.commodity) * dir;
      case 'market':
        return a.market.localeCompare(b.market) * dir;
      case 'date':
        return a.lastUpdatedDate.localeCompare(b.lastUpdatedDate) * dir;
      case 'modalPrice':
      default:
        return ((a.modalPrice ?? -1) - (b.modalPrice ?? -1)) * dir;
    }
  });

  const safePageSize = Math.min(50, Math.max(1, Number(pageSize) || 8));
  const totalItems = sorted.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const safePage = Math.min(totalPages, Math.max(1, Number(page) || 1));
  const startIndex = (safePage - 1) * safePageSize;
  const items = sorted.slice(startIndex, startIndex + safePageSize);

  const uniq = (arr) => Array.from(new Set(arr.filter(Boolean))).sort((a, b) => a.localeCompare(b));

  const facets = {
    states: uniq(records.map((r) => r.state)),
    districts: uniq(stateFiltered.map((r) => r.district)),
    mandis: uniq(districtFiltered.map((r) => r.market)),
    commodities: uniq(mandiFiltered.map((r) => r.commodity)),
    varieties: uniq(commodityFiltered.map((r) => r.variety)),
    dates: uniq(varietyFiltered.map((r) => r.lastUpdatedDate)).sort((a, b) => b.localeCompare(a)),
  };

  return {
    items,
    pagination: {
      page: safePage,
      pageSize: safePageSize,
      totalItems,
      totalPages,
    },
    facets,
  };
}

/**
 * Aggregates multi-date Min/Modal/Max trend points for charting.
 */
export function buildPriceTrendSeries(records, { state = 'Maharashtra', district = '', mandi = '', commodity = 'Onion', variety = '' } = {}) {
  const eq = (a, b) => a.toLowerCase() === b.toLowerCase();

  let matched = records.filter((r) => (!state || eq(state, 'all') ? true : eq(r.state, state)));
  if (district) matched = matched.filter((r) => eq(r.district, district));
  if (mandi) matched = matched.filter((r) => eq(r.market, mandi));
  if (commodity) matched = matched.filter((r) => eq(r.commodity, commodity));
  if (variety) matched = matched.filter((r) => eq(r.variety, variety));

  const byDate = new Map();
  for (const rec of matched) {
    if (!rec.lastUpdatedDate || rec.lastUpdatedDate === 'Unavailable' || rec.modalPrice === null) {
      continue;
    }
    const existing = byDate.get(rec.lastUpdatedDate) || {
      date: rec.lastUpdatedDate,
      minSum: 0,
      minCount: 0,
      maxSum: 0,
      maxCount: 0,
      modalSum: 0,
      modalCount: 0,
    };
    if (rec.minPrice !== null) {
      existing.minSum += rec.minPrice;
      existing.minCount += 1;
    }
    if (rec.maxPrice !== null) {
      existing.maxSum += rec.maxPrice;
      existing.maxCount += 1;
    }
    existing.modalSum += rec.modalPrice;
    existing.modalCount += 1;
    byDate.set(rec.lastUpdatedDate, existing);
  }

  return Array.from(byDate.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((entry) => ({
      date: entry.date,
      label: entry.date.slice(5), // MM-DD
      minPrice: entry.minCount > 0 ? Math.round(entry.minSum / entry.minCount) : null,
      maxPrice: entry.maxCount > 0 ? Math.round(entry.maxSum / entry.maxCount) : null,
      modalPrice: Math.round(entry.modalSum / entry.modalCount),
      sampleMarkets: entry.modalCount,
    }));
}
