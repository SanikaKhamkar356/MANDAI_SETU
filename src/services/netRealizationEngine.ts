import { KNOWN_MANDI_COORDS, findOriginById } from '../data/maharashtraLocations';
import type {
  CostAssumptions,
  FinderInputs,
  MandiPriceRecord,
  QualityGrade,
  RankedMandiResult,
  SellingOpportunitySummary,
} from '../types/mandisetu';

export const DEFAULT_COST_ASSUMPTIONS: CostAssumptions = {
  transportMode: 'per_km_qtl',
  transportRatePerKmQtl: 3.5,
  flatTransportExpense: 3500,
  handlingPerQtl: 45,
  otherChargesTotal: 450,
  gradeAdjustmentEnabled: true,
  gradeAPremiumPct: 4,
  gradeCDiscountPct: 8,
};

/**
 * Great-circle Haversine distance in km between two verified WGS84 coordinates.
 * Never fabricates distances if either coordinate pair is missing.
 */
export function computeHaversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.max(2, Math.round(R * c));
}

export function resolveRealDistanceKm(
  originId: string,
  marketName: string
): { distanceKm: number | null; note: string } {
  const origin = findOriginById(originId);
  if (origin.lat === null || origin.lng === null) {
    return {
      distanceKm: null,
      note: 'Distance unavailable (unlisted origin) — flat transport used',
    };
  }
  const mandiKey = marketName.trim().toLowerCase();
  const target = KNOWN_MANDI_COORDS[mandiKey];
  if (!target) {
    return {
      distanceKm: null,
      note: 'Distance unavailable for this market — flat transport used',
    };
  }
  const km = computeHaversineKm(origin.lat, origin.lng, target.lat, target.lng);
  return {
    distanceKm: km,
    note: `~${km} km straight-line between ${origin.label.split(' (')[0]} & ${marketName} (road route varies)`,
  };
}

function getFreshnessScore(rec: MandiPriceRecord): number {
  if (!rec.delayDays && rec.delayDays !== 0) return 20;
  if (rec.delayDays === 0) return 100;
  if (rec.delayDays === 1) return 86;
  if (rec.delayDays === 2) return 68;
  return Math.max(15, 45 - rec.delayDays * 5);
}

function getApplicablePrice(
  rec: MandiPriceRecord,
  grade: QualityGrade,
  costs: CostAssumptions
): { price: number; basisLabel: string } | null {
  const baseModal = rec.modalPrice ?? rec.maxPrice ?? rec.minPrice;
  if (baseModal === null) return null;

  if (!costs.gradeAdjustmentEnabled || grade === 'B') {
    return {
      price: baseModal,
      basisLabel:
        rec.modalPrice !== null
          ? `Reported Modal ₹${baseModal.toLocaleString('en-IN')}/Qtl`
          : `Fallback Reported Rate ₹${baseModal.toLocaleString('en-IN')}/Qtl`,
    };
  }

  if (grade === 'A') {
    const adjusted = Math.round(baseModal * (1 + costs.gradeAPremiumPct / 100));
    const capped = rec.maxPrice ? Math.min(rec.maxPrice, adjusted) : adjusted;
    return {
      price: capped,
      basisLabel: `Modal +${costs.gradeAPremiumPct}% Grade A est. (capped at reported Max)`,
    };
  }

  // Grade C
  const adjusted = Math.round(baseModal * (1 - costs.gradeCDiscountPct / 100));
  const floored = rec.minPrice ? Math.max(rec.minPrice, adjusted) : adjusted;
  return {
    price: floored,
    basisLabel: `Modal -${costs.gradeCDiscountPct}% Grade C est. (floored at reported Min)`,
  };
}

/**
 * Keeps the most recent record per (market, variety) pair so trend history rows don't duplicate a mandi.
 */
export function selectLatestRecordsPerMarket(
  records: MandiPriceRecord[],
  commodity: string,
  variety: string
): MandiPriceRecord[] {
  const eq = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const byCommodity = records.filter((r) => eq(r.commodity, commodity));
  const filtered = variety ? byCommodity.filter((r) => eq(r.variety, variety)) : byCommodity;

  // Fallback to all varieties of the commodity if exact variety has zero rows
  const pool = filtered.length > 0 ? filtered : byCommodity;

  const latestByKey = new Map<string, MandiPriceRecord>();
  for (const row of pool) {
    const key = `${row.market.toLowerCase()}__${row.variety.toLowerCase()}`;
    const existing = latestByKey.get(key);
    if (!existing || row.lastUpdatedDate > existing.lastUpdatedDate) {
      latestByKey.set(key, row);
    }
  }

  return Array.from(latestByKey.values());
}

export function evaluateAndRankMandis(
  allRecords: MandiPriceRecord[],
  inputs: FinderInputs,
  costs: CostAssumptions
): RankedMandiResult[] {
  const qty = Math.max(1, Number(inputs.quantityQtl) || 1);
  const candidates = selectLatestRecordsPerMarket(
    allRecords,
    inputs.commodity,
    inputs.variety
  );

  const interim = candidates
    .map((rec) => {
      const priceInfo = getApplicablePrice(rec, inputs.grade, costs);
      if (!priceInfo) return null;

      const { distanceKm, note: distanceSourceNote } = resolveRealDistanceKm(
        inputs.originId,
        rec.market
      );

      const grossAmount = Math.round(priceInfo.price * qty);

      let transportExpense = Math.round(costs.flatTransportExpense);
      if (costs.transportMode === 'per_km_qtl' && distanceKm !== null) {
        transportExpense = Math.round(distanceKm * costs.transportRatePerKmQtl * qty);
      }

      const handlingExpense = Math.round(costs.handlingPerQtl * qty);
      const otherCharges = Math.round(costs.otherChargesTotal);
      const totalExpenses = transportExpense + handlingExpense + otherCharges;
      const estimatedNetRealization = grossAmount - totalExpenses;
      const estimatedNetPerQtl = Math.round(estimatedNetRealization / qty);

      const varietyExactMatch =
        !inputs.variety ||
        rec.variety.toLowerCase() === inputs.variety.toLowerCase();

      const freshnessScore = getFreshnessScore(rec);

      let suitabilityScore = 25;
      if (varietyExactMatch) suitabilityScore += 40;
      if (!rec.priceIncomplete) suitabilityScore += 25;
      if (rec.minPrice !== null && rec.maxPrice !== null && rec.modalPrice !== null) {
        const spreadPct = ((rec.maxPrice - rec.minPrice) / Math.max(1, rec.modalPrice)) * 100;
        if (spreadPct <= 35) suitabilityScore += 10;
      }

      return {
        record: rec,
        distanceKm,
        distanceSourceNote,
        applicablePricePerQtl: priceInfo.price,
        priceBasisLabel: priceInfo.basisLabel,
        grossAmount,
        transportExpense,
        handlingExpense,
        otherCharges,
        totalExpenses,
        estimatedNetRealization,
        estimatedNetPerQtl,
        freshnessScore,
        suitabilityScore: Math.min(100, suitabilityScore),
        varietyExactMatch,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  if (interim.length === 0) return [];

  const netValues = interim.map((i) => i.estimatedNetRealization);
  const minNet = Math.min(...netValues);
  const maxNet = Math.max(...netValues);
  const netRange = Math.max(1, maxNet - minNet);

  const knownDistances = interim
    .map((i) => i.distanceKm)
    .filter((d): d is number => d !== null);
  const minDist = knownDistances.length > 0 ? Math.min(...knownDistances) : 0;
  const maxDist = knownDistances.length > 0 ? Math.max(...knownDistances) : 100;
  const distRange = Math.max(1, maxDist - minDist);

  const scored = interim.map((item) => {
    const netScore =
      interim.length === 1
        ? 100
        : Math.round(((item.estimatedNetRealization - minNet) / netRange) * 100);

    const distanceScore =
      item.distanceKm === null
        ? 50 // neutral when distance unavailable; never fake proximity
        : knownDistances.length <= 1
          ? 90
          : Math.round(100 - ((item.distanceKm - minDist) / distRange) * 75);

    // Weighted composite: Net Realization (55%), Freshness (20%), Proximity (15%), Suitability (10%)
    const compositeScore = Math.round(
      netScore * 0.55 +
        item.freshnessScore * 0.2 +
        distanceScore * 0.15 +
        item.suitabilityScore * 0.1
    );

    const reasons: string[] = [];
    const cautions: string[] = [];

    if (item.estimatedNetRealization === maxNet) {
      reasons.push(
        `Highest estimated net realization (₹${item.estimatedNetRealization.toLocaleString('en-IN')}) after ₹${item.totalExpenses.toLocaleString('en-IN')} in estimated expenses.`
      );
    } else {
      const gap = maxNet - item.estimatedNetRealization;
      reasons.push(
        `Estimated net realization trails top net market by ₹${gap.toLocaleString('en-IN')}.`
      );
    }

    if (item.distanceKm !== null) {
      reasons.push(
        `${item.distanceKm} km from origin (estimated transport ₹${item.transportExpense.toLocaleString('en-IN')}).`
      );
    } else {
      cautions.push('Exact distance unavailable; flat transport assumption applied.');
    }

    if (item.record.isDelayed) {
      cautions.push(
        `Price report is ${item.record.freshnessLabel} — confirm current yard rate before dispatch.`
      );
    } else {
      reasons.push(`Recent market report (${item.record.freshnessLabel}).`);
    }

    if (!item.varietyExactMatch) {
      cautions.push(`Listed for "${item.record.variety}" rather than "${inputs.variety}".`);
    }

    if (item.record.priceIncomplete) {
      cautions.push('Partial min/max/modal data reported by market.');
    }

    return {
      record: item.record,
      rank: 0,
      distanceKm: item.distanceKm,
      distanceSourceNote: item.distanceSourceNote,
      applicablePricePerQtl: item.applicablePricePerQtl,
      priceBasisLabel: item.priceBasisLabel,
      grossAmount: item.grossAmount,
      transportExpense: item.transportExpense,
      handlingExpense: item.handlingExpense,
      otherCharges: item.otherCharges,
      totalExpenses: item.totalExpenses,
      estimatedNetRealization: item.estimatedNetRealization,
      estimatedNetPerQtl: item.estimatedNetPerQtl,
      compositeScore,
      factorScores: {
        netRealization: netScore,
        freshness: item.freshnessScore,
        distance: distanceScore,
        suitability: item.suitabilityScore,
      },
      varietyExactMatch: item.varietyExactMatch,
      reasons,
      cautions,
    };
  });

  scored.sort((a, b) => {
    if (b.compositeScore !== a.compositeScore) return b.compositeScore - a.compositeScore;
    return b.estimatedNetRealization - a.estimatedNetRealization;
  });

  return scored.map((item, idx) => ({ ...item, rank: idx + 1 }));
}

export function buildSellingOpportunitySummary(
  ranked: RankedMandiResult[],
  quantityQtl: number
): SellingOpportunitySummary {
  if (ranked.length === 0) {
    return {
      topRanked: null,
      highestModalMandi: null,
      modalVsNetDiffers: false,
      netAdvantageOverHighestModal: 0,
      totalCompared: 0,
      freshCount: 0,
      delayedCount: 0,
      headline: 'No matching markets found for this crop selection.',
      advisoryNotes: ['Try selecting "All Varieties" or switching State to All States.'],
    };
  }

  const topRanked = ranked[0];
  const highestModalMandi = [...ranked].sort(
    (a, b) => (b.record.modalPrice ?? 0) - (a.record.modalPrice ?? 0)
  )[0];

  const modalVsNetDiffers =
    highestModalMandi.record.id !== topRanked.record.id;
  const netAdvantageOverHighestModal =
    topRanked.estimatedNetRealization - highestModalMandi.estimatedNetRealization;

  const freshCount = ranked.filter((r) => !r.record.isDelayed).length;
  const delayedCount = ranked.length - freshCount;

  const headline = modalVsNetDiffers
    ? `${topRanked.record.market} ranks #1 overall — even though ${highestModalMandi.record.market} posts a higher modal rate (₹${(highestModalMandi.record.modalPrice ?? 0).toLocaleString('en-IN')}/Qtl), lower transport/freshness risk makes ${topRanked.record.market} stronger by ${netAdvantageOverHighestModal >= 0 ? '+' : ''}₹${netAdvantageOverHighestModal.toLocaleString('en-IN')} est. net.`
    : `${topRanked.record.market} ranks #1 across ${ranked.length} compared markets with an estimated net realization of ₹${topRanked.estimatedNetRealization.toLocaleString('en-IN')} (₹${topRanked.estimatedNetPerQtl.toLocaleString('en-IN')}/Qtl) for ${quantityQtl} Qtl.`;

  const advisoryNotes: string[] = [
    'All figures are estimates for decision support and do not guarantee final auction bids or profits.',
  ];
  if (delayedCount > 0) {
    advisoryNotes.push(
      `${delayedCount} compared market(s) have delayed price reports (>2 days old); confirm today’s arrivals before booking transport.`
    );
  }
  if (!topRanked.record.isLive) {
    advisoryNotes.push(
      'Calculations currently use clearly marked demo fallback prices because a live government API key is not active.'
    );
  }

  return {
    topRanked,
    highestModalMandi,
    modalVsNetDiffers,
    netAdvantageOverHighestModal,
    totalCompared: ranked.length,
    freshCount,
    delayedCount,
    headline,
    advisoryNotes,
  };
}
