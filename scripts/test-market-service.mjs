/**
 * Automated Backend & Adapter Verification for MANDISETU Market Intelligence
 */

import assert from 'node:assert/strict';
import { createMarketServer } from '../server/index.mjs';
import { normalizeMarketRecord } from '../server/adapters/marketDataAdapter.mjs';

async function run() {
  // 1. Unit check adapter normalization (including missing prices & DD/MM/YYYY date)
  const sample = normalizeMarketRecord(
    {
      state: 'Maharashtra',
      district: 'Nashik',
      market: 'Lasalgaon APMC',
      commodity: 'Onion',
      variety: 'Red',
      arrival_date: '08/12/2026',
      min_price: '2150',
      max_price: '2740',
      modal_price: '2480',
    },
    { source: 'Test Source', isLive: true, referenceDate: new Date('2026-12-09T00:00:00Z') }
  );
  assert.equal(sample.lastUpdatedDate, '2026-12-08');
  assert.equal(sample.modalPrice, 2480);
  assert.equal(sample.unit, '₹ / Quintal');
  assert.equal(sample.isDelayed, false);

  const missingPriceRow = normalizeMarketRecord(
    { state: 'Maharashtra', district: 'Pune', market: 'Pune', commodity: 'Tomato', min_price: '' },
    { source: 'Test Source', isLive: false }
  );
  assert.equal(missingPriceRow.priceIncomplete, true);
  assert.equal(missingPriceRow.minPrice, null);
  console.log('PASS [Adapter]: Normalization, date parsing, and missing-price handling');

  // 2. Start Market Server on ephemeral port and test HTTP endpoints
  const server = createMarketServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const health = await fetch(`${base}/api/health`).then((r) => r.json());
    assert.equal(health.ok, true);

    // Default Maharashtra query (without API key -> must honestly report isLive=false)
    const mh = await fetch(`${base}/api/mandi-prices?state=Maharashtra&pageSize=6`).then((r) => r.json());
    assert.equal(mh.meta.isLive, false);
    assert.match(mh.meta.source, /Demo Fallback/i);
    assert.ok(mh.items.length > 0 && mh.items.length <= 6);
    assert.ok(mh.facets.districts.includes('Nashik'));
    assert.ok(mh.facets.commodities.includes('Onion'));
    assert.ok(mh.facets.commodities.includes('Soybean'));
    assert.ok(mh.facets.commodities.includes('Cotton'));
    assert.ok(mh.facets.commodities.includes('Wheat'));
    assert.ok(mh.facets.commodities.includes('Tomato'));
    assert.ok(mh.facets.commodities.includes('Potato'));
    console.log('PASS [API]: Maharashtra query, honest fallback metadata, and commodity coverage');

    // Multi-filter: District=Nashik & Commodity=Onion & Sort=modalPrice asc & Page=1
    const nashikOnion = await fetch(
      `${base}/api/mandi-prices?state=Maharashtra&district=Nashik&commodity=Onion&sortBy=modalPrice&sortOrder=asc&pageSize=3`
    ).then((r) => r.json());
    assert.ok(nashikOnion.items.length > 0);
    assert.ok(nashikOnion.items.every((i) => i.district === 'Nashik' && i.commodity === 'Onion'));
    for (let i = 1; i < nashikOnion.items.length; i += 1) {
      assert.ok(nashikOnion.items[i].modalPrice >= nashikOnion.items[i - 1].modalPrice);
    }
    console.log('PASS [API]: Multi-facet filtering and sorting');

    // No-data state when searching impossible query
    const emptyRes = await fetch(
      `${base}/api/mandi-prices?state=Maharashtra&search=NonExistentCropXYZ`
    ).then((r) => r.json());
    assert.equal(emptyRes.items.length, 0);
    assert.equal(emptyRes.pagination.totalItems, 0);
    console.log('PASS [API]: Empty/no-data query returns 0 items cleanly');

    // Trend series endpoint
    const trends = await fetch(
      `${base}/api/mandi-prices/trends?state=Maharashtra&commodity=Onion`
    ).then((r) => r.json());
    assert.equal(trends.meta.isLive, false);
    assert.ok(trends.points.length >= 3);
    console.log('PASS [API]: Price trend series aggregation');

    // Simulated error endpoint
    const errRes = await fetch(`${base}/api/mandi-prices?simulateError=true`);
    assert.equal(errRes.status, 503);
    console.log('PASS [API]: Simulated outage returns HTTP 503');
  } finally {
    server.close();
  }

  console.log('\nALL MARKET DATA SERVICE & ADAPTER TESTS PASSED.');
}

run().catch((err) => {
  console.error('Market service test failed:', err);
  process.exit(1);
});
