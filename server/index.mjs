/**
 * MANDISETU Backend Market Data Service
 * Keeps government API keys (DATA_GOV_IN_API_KEY) strictly on the server,
 * caches responses cleanly, and exposes normalized endpoints for the frontend.
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildPriceTrendSeries,
  queryNormalizedRecords,
} from './adapters/marketDataAdapter.mjs';
import {
  fetchFromAgmarknetOgd,
  OGD_SOURCE_NAME,
} from './adapters/agmarknetOgdAdapter.mjs';
import {
  DEMO_SOURCE_NAME,
  getDemoMaharashtraRecords,
} from './adapters/demoMaharashtraAdapter.mjs';
import {
  buildAdvisorContext,
  generateAdvisorReply,
} from './services/geminiAdvisorService.mjs';
import {
  validatePurchaseRequirementPayload,
  validateSellingOfferPayload,
} from './services/marketplaceValidationService.mjs';
import {
  getAdminOverviewData,
  HttpAuthError,
  moderateListingBackend,
  moderateOrderDisputeBackend,
  moderateUserAccountBackend,
  requireBackendAdmin,
  resolveComplaintBackend,
  reviewBuyerKycBackend,
} from './services/adminAuthService.mjs';

// Load .env.local / .env on backend if present without extra packages
for (const envFile of ['.env.local', '.env']) {
  const fullPath = path.resolve(process.cwd(), envFile);
  if (fs.existsSync(fullPath)) {
    const content = fs.readFileSync(fullPath, 'utf8');
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const idx = trimmed.indexOf('=');
      if (idx <= 0) continue;
      const key = trimmed.slice(0, idx).trim();
      const val = trimmed.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
      if (!(key in process.env)) {
        process.env[key] = val;
      }
    }
  }
}

const PORT = Number(process.env.MARKET_API_PORT || 4000);
const CACHE_TTL_MS = 10 * 60 * 1000; // 10-minute server cache to respect data.gov.in rate limits
const cache = new Map();

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req, maxBytes = 32 * 1024) {
  if (req.body !== undefined) {
    if (typeof req.body === 'object' && req.body !== null) {
      return Promise.resolve(req.body);
    }
    if (typeof req.body === 'string') {
      try {
        return Promise.resolve(req.body ? JSON.parse(req.body) : {});
      } catch {
        return Promise.reject(new Error('Invalid JSON payload.'));
      }
    }
  }
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Request body too large (max 32 KB).'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON payload.'));
      }
    });
    req.on('error', reject);
  });
}

async function resolveDataset({ state = 'Maharashtra', forceRefresh = false } = {}) {
  const cacheKey = (state || 'all').toLowerCase();
  const cached = cache.get(cacheKey);
  if (!forceRefresh && cached && Date.now() - cached.fetchedAtMs < CACHE_TTL_MS) {
    return { ...cached, cacheHit: true };
  }

  const apiKey = process.env.DATA_GOV_IN_API_KEY || '';
  const liveAttempt = await fetchFromAgmarknetOgd({
    apiKey,
    state: state === 'all' ? 'all' : state,
    limit: 250,
  });

  if (liveAttempt.ok && liveAttempt.records.length > 0) {
    const entry = {
      isLive: true,
      dataStatus: 'live',
      source: OGD_SOURCE_NAME,
      statusReason: liveAttempt.reason,
      apiUpdatedDate: liveAttempt.apiUpdatedDate,
      fetchedAt: new Date().toISOString(),
      fetchedAtMs: Date.now(),
      records: liveAttempt.records,
    };
    cache.set(cacheKey, entry);
    return { ...entry, cacheHit: false };
  }

  // Honest fallback: never label fallback data as live
  const demoRecords = getDemoMaharashtraRecords();
  const entry = {
    isLive: false,
    dataStatus: liveAttempt.statusCode === 429 ? 'rate_limited_demo' : 'fallback_demo',
    source: DEMO_SOURCE_NAME,
    statusReason: `${liveAttempt.reason} Showing clearly marked demo fallback data.`,
    apiUpdatedDate: null,
    fetchedAt: new Date().toISOString(),
    fetchedAtMs: Date.now(),
    records: demoRecords,
  };
  cache.set(cacheKey, entry);
  return { ...entry, cacheHit: false };
}

export async function handleMarketRequest(req, res) {
  if (!req.url) {
    sendJson(res, 400, { error: 'Missing request URL' });
    return;
  }

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    });
    res.end();
    return;
  }

  const parsedUrl = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`);
  const pathname = parsedUrl.pathname;
  const sp = parsedUrl.searchParams;

    if (pathname === '/api/health') {
      sendJson(res, 200, {
        ok: true,
        service: 'mandisetu-market-data',
        hasApiKey: Boolean(process.env.DATA_GOV_IN_API_KEY),
        hasGeminiKey: Boolean(process.env.GEMINI_API_KEY),
        cacheEntries: cache.size,
        timestamp: new Date().toISOString(),
      });
      return;
    }

    // =====================================================
    // Secure Admin Governance API (Backend Token + Role Gate)
    // =====================================================
    if (pathname.startsWith('/api/admin/')) {
      try {
        const adminActor = await requireBackendAdmin(req);

        if (pathname === '/api/admin/overview' && req.method === 'GET') {
          const overview = await getAdminOverviewData();
          sendJson(res, 200, { ok: true, admin: adminActor, ...overview });
          return;
        }

        if (pathname === '/api/admin/users/moderate' && req.method === 'POST') {
          const body = await readJsonBody(req);
          const result = await moderateUserAccountBackend(adminActor, body);
          sendJson(res, 200, result);
          return;
        }

        if (pathname === '/api/admin/kyc/review' && req.method === 'POST') {
          const body = await readJsonBody(req);
          const result = await reviewBuyerKycBackend(adminActor, body);
          sendJson(res, 200, result);
          return;
        }

        if (pathname === '/api/admin/listings/moderate' && req.method === 'POST') {
          const body = await readJsonBody(req);
          const result = await moderateListingBackend(adminActor, body);
          sendJson(res, 200, result);
          return;
        }

        if (pathname === '/api/admin/complaints/resolve' && req.method === 'POST') {
          const body = await readJsonBody(req);
          const result = await resolveComplaintBackend(adminActor, body);
          sendJson(res, 200, result);
          return;
        }

        if (pathname === '/api/admin/orders/moderate' && req.method === 'POST') {
          const body = await readJsonBody(req);
          const result = await moderateOrderDisputeBackend(adminActor, body);
          sendJson(res, 200, result);
          return;
        }

        sendJson(res, 404, { error: 'Admin endpoint not found.' });
        return;
      } catch (err) {
        const status = err instanceof HttpAuthError ? err.statusCode : 500;
        sendJson(res, status, {
          ok: false,
          error: err instanceof Error ? err.message : 'Admin request failed.',
        });
        return;
      }
    }

    if (pathname === '/api/ai-advisor/chat' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        const rawMessage = typeof body?.message === 'string' ? body.message.trim() : '';
        const language = ['en', 'hi', 'mr'].includes(body?.language) ? body.language : 'en';
        const history = Array.isArray(body?.history) ? body.history : [];
        const contextParams =
          body?.context && typeof body.context === 'object' ? body.context : {};

        if (rawMessage.length < 2 || rawMessage.length > 600) {
          sendJson(res, 400, {
            error: 'Invalid question length',
            message: 'Please enter a question between 2 and 600 characters.',
          });
          return;
        }

        if (body?.simulateError === true) {
          sendJson(res, 503, {
            error: 'Simulated AI Advisor outage',
            message: 'AI Market Advisor service is temporarily unavailable (simulated).',
          });
          return;
        }

        const state = typeof contextParams.state === 'string' ? contextParams.state : 'Maharashtra';
        const dataset = await resolveDataset({ state, forceRefresh: false });
        const contextBundle = buildAdvisorContext(dataset, rawMessage, contextParams);
        const reply = await generateAdvisorReply({
          message: rawMessage,
          language,
          history,
          contextBundle,
        });

        sendJson(res, 200, {
          meta: {
            isLiveMarketData: dataset.isLive,
            marketSource: dataset.source,
            fetchedAt: dataset.fetchedAt,
            language,
            advisorMode: reply.advisorMode,
            providerNote: reply.providerNote,
          },
          reply: {
            summary: reply.summary,
            verifiedFacts: reply.verifiedFacts,
            calculations: reply.calculations,
            aiSuggestions: reply.aiSuggestions,
            citations: reply.citations,
          },
        });
      } catch (err) {
        sendJson(res, 400, {
          error: 'Bad request',
          message: err instanceof Error ? err.message : 'Unable to process AI Advisor request.',
        });
      }
      return;
    }

    if (pathname === '/api/marketplace/validate-requirement' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        const result = validatePurchaseRequirementPayload(body);
        if (!result.valid) {
          sendJson(res, 400, {
            valid: false,
            error: result.errors[0],
            errors: result.errors,
          });
          return;
        }
        sendJson(res, 200, result);
      } catch (err) {
        sendJson(res, 400, {
          valid: false,
          error: err instanceof Error ? err.message : 'Invalid request payload.',
        });
      }
      return;
    }

    if (pathname === '/api/marketplace/validate-offer' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        const result = validateSellingOfferPayload(body);
        if (!result.valid) {
          sendJson(res, 400, {
            valid: false,
            error: result.errors[0],
            errors: result.errors,
          });
          return;
        }
        sendJson(res, 200, result);
      } catch (err) {
        sendJson(res, 400, {
          valid: false,
          error: err instanceof Error ? err.message : 'Invalid request payload.',
        });
      }
      return;
    }

    if (sp.get('simulateError') === 'true') {
      sendJson(res, 503, {
        error: 'Simulated upstream market data outage',
        message: 'Could not reach AGMARKNET / data.gov.in upstream service (simulated).',
      });
      return;
    }

    if (pathname === '/api/mandi-prices') {
      const state = sp.get('state') ?? 'Maharashtra';
      const forceRefresh = sp.get('forceRefresh') === 'true';

      const dataset = await resolveDataset({ state, forceRefresh });
      const result = queryNormalizedRecords(dataset.records, {
        state,
        district: sp.get('district') ?? '',
        mandi: sp.get('mandi') ?? '',
        commodity: sp.get('commodity') ?? '',
        variety: sp.get('variety') ?? '',
        date: sp.get('date') ?? '',
        search: sp.get('search') ?? '',
        sortBy: sp.get('sortBy') ?? 'modalPrice',
        sortOrder: sp.get('sortOrder') ?? 'desc',
        page: Number(sp.get('page') || 1),
        pageSize: Number(sp.get('pageSize') || 8),
      });

      const delayedCount = result.items.filter((i) => i.isDelayed).length;

      sendJson(res, 200, {
        meta: {
          isLive: dataset.isLive,
          dataStatus: dataset.dataStatus,
          source: dataset.source,
          statusReason: dataset.statusReason,
          fetchedAt: dataset.fetchedAt,
          apiUpdatedDate: dataset.apiUpdatedDate,
          cacheHit: dataset.cacheHit,
          delayedCount,
          termsAttribution:
            'Agricultural market records via Open Government Data Platform India (data.gov.in) / AGMARKNET when live; clearly marked sample records when fallback.',
        },
        ...result,
      });
      return;
    }

    if (pathname === '/api/mandi-prices/trends') {
      const state = sp.get('state') ?? 'Maharashtra';
      const forceRefresh = sp.get('forceRefresh') === 'true';
      const dataset = await resolveDataset({ state, forceRefresh });

      let points = buildPriceTrendSeries(dataset.records, {
        state,
        district: sp.get('district') ?? '',
        mandi: sp.get('mandi') ?? '',
        commodity: sp.get('commodity') ?? 'Onion',
        variety: sp.get('variety') ?? '',
      });

      // Single-day live snapshots from OGD don't carry historical days; be transparent if single point
      const isSingleDayLive = dataset.isLive && points.length <= 1;

      sendJson(res, 200, {
        meta: {
          isLive: dataset.isLive,
          source: dataset.source,
          isSingleDayLive,
          note: isSingleDayLive
            ? 'Live OGD resource provides current daily reporting; historical multi-day points require multi-day snapshots.'
            : dataset.isLive
              ? 'Trend computed from retrieved live records.'
              : 'Demo trend baseline computed from sample Maharashtra dataset (Not Live).',
          fetchedAt: dataset.fetchedAt,
        },
        points,
      });
      return;
    }

  sendJson(res, 404, { error: 'Not found' });
}

export function createMarketServer() {
  return http.createServer(handleMarketRequest);
}

// Start HTTP server if executed directly
const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));

if (isDirectRun) {
  const server = createMarketServer();
  server.listen(PORT, '127.0.0.1', () => {
    console.log(
      `MANDISETU Market Data Service listening on http://127.0.0.1:${PORT} (DATA_GOV_IN_API_KEY configured: ${Boolean(
        process.env.DATA_GOV_IN_API_KEY
      )})`
    );
  });
}
