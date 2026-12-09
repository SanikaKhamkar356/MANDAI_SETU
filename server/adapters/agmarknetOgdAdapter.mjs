/**
 * AGMARKNET via Open Government Data (OGD) Platform India Adapter
 * Endpoint: https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070
 * Terms: NDSAP / data.gov.in requires attribution and a personal API key stored server-side.
 */

import { normalizeMarketRecord } from './marketDataAdapter.mjs';

export const OGD_AGMARKNET_RESOURCE_ID = '9ef84268-d588-465a-a308-a864a43d0070';
export const OGD_AGMARKNET_ENDPOINT = `https://api.data.gov.in/resource/${OGD_AGMARKNET_RESOURCE_ID}`;
export const OGD_SOURCE_NAME = 'AGMARKNET via data.gov.in (OGD India)';

export async function fetchFromAgmarknetOgd({
  apiKey,
  state = 'Maharashtra',
  limit = 200,
  timeoutMs = 9000,
} = {}) {
  if (!apiKey || !apiKey.trim()) {
    return {
      ok: false,
      statusCode: 0,
      reason: 'Backend DATA_GOV_IN_API_KEY is not configured.',
      records: [],
      apiUpdatedDate: null,
    };
  }

  const url = new URL(OGD_AGMARKNET_ENDPOINT);
  url.searchParams.set('api-key', apiKey.trim());
  url.searchParams.set('format', 'json');
  url.searchParams.set('offset', '0');
  url.searchParams.set('limit', String(limit));
  if (state && state.toLowerCase() !== 'all') {
    url.searchParams.set('filters[state]', state);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url.toString(), {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    const text = await res.text();
    let json = {};
    try {
      json = JSON.parse(text);
    } catch {
      return {
        ok: false,
        statusCode: res.status,
        reason: `Unexpected non-JSON response (HTTP ${res.status}) from data.gov.in.`,
        records: [],
        apiUpdatedDate: null,
      };
    }

    if (!res.ok) {
      const apiMsg = json?.error || json?.message || `HTTP ${res.status}`;
      return {
        ok: false,
        statusCode: res.status,
        reason: `data.gov.in returned HTTP ${res.status}: ${apiMsg}`,
        records: [],
        apiUpdatedDate: null,
      };
    }

    const rawRecords = Array.isArray(json.records) ? json.records : [];
    if (rawRecords.length === 0) {
      return {
        ok: false,
        statusCode: 200,
        reason: `data.gov.in returned 0 records for state "${state}". Mandis may have delayed reporting today.`,
        records: [],
        apiUpdatedDate: json.updated_date || null,
      };
    }

    const normalized = rawRecords.map((row) =>
      normalizeMarketRecord(row, {
        source: OGD_SOURCE_NAME,
        isLive: true,
      })
    );

    return {
      ok: true,
      statusCode: 200,
      reason: 'Live data retrieved from Open Government Data Platform India (AGMARKNET).',
      records: normalized,
      apiUpdatedDate: json.updated_date || null,
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      ok: false,
      statusCode: 0,
      reason: isAbort
        ? 'Request to data.gov.in timed out after 9 seconds.'
        : `Network error contacting data.gov.in: ${err instanceof Error ? err.message : String(err)}`,
      records: [],
      apiUpdatedDate: null,
    };
  } finally {
    clearTimeout(timer);
  }
}
