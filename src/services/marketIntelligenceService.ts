import type {
  Language,
  MandiPriceResponse,
  MandiQueryFilters,
  MandiTrendResponse,
} from '../types/mandisetu';

const API_BASE = (import.meta.env.VITE_MARKET_API_BASE_URL || '').replace(/\/$/, '');

export const COMMODITY_TRANSLATIONS: Record<string, Record<Language, string>> = {
  Onion: { en: 'Onion', hi: 'प्याज़', mr: 'कांदा' },
  Tomato: { en: 'Tomato', hi: 'टमाटर', mr: 'टोमॅटो' },
  Potato: { en: 'Potato', hi: 'आलू', mr: 'बटाटा' },
  Soybean: { en: 'Soybean', hi: 'सोयाबीन', mr: 'सोयाबीन' },
  Cotton: { en: 'Cotton', hi: 'कपास', mr: 'कापूस' },
  Wheat: { en: 'Wheat', hi: 'गेहूं', mr: 'गहू' },
  'Tur (Arhar)': { en: 'Tur (Arhar)', hi: 'तुअर (अरहर)', mr: 'तूर' },
  'Gram (Chana)': { en: 'Gram (Chana)', hi: 'चना', mr: 'हरभरा' },
};

export function translateCommodity(name: string, lang: Language): string {
  return COMMODITY_TRANSLATIONS[name]?.[lang] ?? name;
}

export async function fetchMandiPrices(
  filters: Partial<MandiQueryFilters> = {}
): Promise<MandiPriceResponse> {
  const params = new URLSearchParams();
  params.set('state', filters.state ?? 'Maharashtra');
  if (filters.district) params.set('district', filters.district);
  if (filters.mandi) params.set('mandi', filters.mandi);
  if (filters.commodity) params.set('commodity', filters.commodity);
  if (filters.variety) params.set('variety', filters.variety);
  if (filters.date) params.set('date', filters.date);
  if (filters.search) params.set('search', filters.search);
  params.set('sortBy', filters.sortBy ?? 'modalPrice');
  params.set('sortOrder', filters.sortOrder ?? 'desc');
  params.set('page', String(filters.page ?? 1));
  params.set('pageSize', String(filters.pageSize ?? 8));
  if (filters.forceRefresh) params.set('forceRefresh', 'true');
  if (filters.simulateError) params.set('simulateError', 'true');

  const res = await fetch(`${API_BASE}/api/mandi-prices?${params.toString()}`, {
    headers: { Accept: 'application/json' },
  });

  if (!res.ok) {
    let msg = `Market data service returned HTTP ${res.status}`;
    try {
      const errBody = await res.json();
      if (errBody?.message) msg = errBody.message;
    } catch {
      // ignore non-json error body
    }
    throw new Error(msg);
  }

  return (await res.json()) as MandiPriceResponse;
}

export async function fetchMandiPriceTrends(params: {
  state?: string;
  district?: string;
  mandi?: string;
  commodity?: string;
  variety?: string;
  forceRefresh?: boolean;
}): Promise<MandiTrendResponse> {
  const sp = new URLSearchParams();
  sp.set('state', params.state ?? 'Maharashtra');
  if (params.district) sp.set('district', params.district);
  if (params.mandi) sp.set('mandi', params.mandi);
  sp.set('commodity', params.commodity || 'Onion');
  if (params.variety) sp.set('variety', params.variety);
  if (params.forceRefresh) sp.set('forceRefresh', 'true');

  const res = await fetch(`${API_BASE}/api/mandi-prices/trends?${sp.toString()}`, {
    headers: { Accept: 'application/json' },
  });

  if (!res.ok) {
    throw new Error(`Market trend service returned HTTP ${res.status}`);
  }

  return (await res.json()) as MandiTrendResponse;
}
