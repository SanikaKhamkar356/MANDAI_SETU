import assert from 'node:assert/strict';
import {
  DEFAULT_COST_ASSUMPTIONS,
  buildSellingOpportunitySummary,
  evaluateAndRankMandis,
  resolveRealDistanceKm,
} from '../src/services/netRealizationEngine.ts';
import { getDemoMaharashtraRecords } from '../server/adapters/demoMaharashtraAdapter.mjs';

const records = getDemoMaharashtraRecords();

// 1. Distance honesty check
const knownDist = resolveRealDistanceKm('niphad', 'Lasalgaon APMC');
assert.ok(knownDist.distanceKm !== null && knownDist.distanceKm < 30, 'Niphad to Lasalgaon should be <30km');

const customDist = resolveRealDistanceKm('custom_unlisted', 'Lasalgaon APMC');
assert.equal(customDist.distanceKm, null);
assert.match(customDist.note, /Distance unavailable/i);

const unknownMarket = resolveRealDistanceKm('niphad', 'Unknown Rural Haat');
assert.equal(unknownMarket.distanceKm, null);
assert.match(unknownMarket.note, /Distance unavailable/i);
console.log('PASS [Distance]: Verified real Haversine distance & honest unavailable handling');

// 2. Highest modal price (Pune ₹2,510) vs closer mandi (Lasalgaon ₹2,480) for 25 Qtl Onion from Niphad
const ranked = evaluateAndRankMandis(
  records,
  { commodity: 'Onion', variety: '', quantityQtl: 25, grade: 'B', originId: 'niphad' },
  DEFAULT_COST_ASSUMPTIONS
);
assert.ok(ranked.length >= 4);
assert.equal(ranked[0].record.market, 'Lasalgaon APMC');

const summary = buildSellingOpportunitySummary(ranked, 25);
assert.equal(summary.modalVsNetDiffers, true, 'Pune has higher modal price, Lasalgaon wins on net realization');
assert.equal(summary.highestModalMandi?.record.market, 'Pune (Gultekdi)');
assert.ok(summary.netAdvantageOverHighestModal > 0);
assert.ok(summary.advisoryNotes.some((n) => /do not guarantee/i.test(n)));
console.log('PASS [Ranking]: Lasalgaon outranks higher-modal Pune on net realization & non-guarantee notice present');

// 3. Cost assumption sensitivity check
const highHandling = { ...DEFAULT_COST_ASSUMPTIONS, handlingPerQtl: 145 };
const rankedHighCost = evaluateAndRankMandis(
  records,
  { commodity: 'Onion', variety: '', quantityQtl: 25, grade: 'B', originId: 'niphad' },
  highHandling
);
assert.equal(
  ranked[0].estimatedNetRealization - rankedHighCost[0].estimatedNetRealization,
  25 * 100,
  'Net realization must drop by exact 25 Qtl * ₹100 handling increase'
);
console.log('PASS [Recalculation]: Cost assumption changes recalculate net realization accurately');

console.log('\nALL SMART MANDI FINDER & NET REALIZATION ENGINE TESTS PASSED.');
