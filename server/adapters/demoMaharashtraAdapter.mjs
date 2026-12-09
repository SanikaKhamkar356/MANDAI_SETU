/**
 * Clearly Marked Demo Market Dataset (Maharashtra-Focused + Multi-State Comparison)
 * Used ONLY when live government API credentials are absent, rate-limited (429), or unreachable.
 * Never presented as live data.
 */

import { normalizeMarketRecord } from './marketDataAdapter.mjs';

export const DEMO_SOURCE_NAME = 'MANDISETU Sample Dataset (Demo Fallback — Not Live)';

function daysAgoIso(daysAgo) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

const MAHARASHTRA_BASE_ROWS = [
  // Onions
  { state: 'Maharashtra', district: 'Nashik', market: 'Lasalgaon APMC', commodity: 'Onion', variety: 'Red', grade: 'FAQ', min: 2150, max: 2740, modal: 2480 },
  { state: 'Maharashtra', district: 'Nashik', market: 'Pimpalgaon Baswant', commodity: 'Onion', variety: 'Red', grade: 'FAQ', min: 2100, max: 2680, modal: 2420 },
  { state: 'Maharashtra', district: 'Nashik', market: 'Lasalgaon APMC', commodity: 'Onion', variety: 'Summer White', grade: 'FAQ', min: 1950, max: 2460, modal: 2230 },
  { state: 'Maharashtra', district: 'Pune', market: 'Pune (Gultekdi)', commodity: 'Onion', variety: 'Local Red', grade: 'FAQ', min: 2050, max: 2780, modal: 2510 },
  { state: 'Maharashtra', district: 'Ahmednagar', market: 'Rahata APMC', commodity: 'Onion', variety: 'Red', grade: 'FAQ', min: 2000, max: 2620, modal: 2360 },
  { state: 'Maharashtra', district: 'Solapur', market: 'Solapur APMC', commodity: 'Onion', variety: 'Red', grade: 'Medium', min: 1850, max: 2540, modal: 2280 },
  // Tomatoes
  { state: 'Maharashtra', district: 'Pune', market: 'Pune (Gultekdi)', commodity: 'Tomato', variety: 'Hybrid', grade: 'FAQ', min: 1600, max: 2350, modal: 1980 },
  { state: 'Maharashtra', district: 'Nashik', market: 'Pimpalgaon Baswant', commodity: 'Tomato', variety: 'Vaishali', grade: 'FAQ', min: 1520, max: 2240, modal: 1890 },
  { state: 'Maharashtra', district: 'Satara', market: 'Satara APMC', commodity: 'Tomato', variety: 'Local', grade: 'FAQ', min: 1450, max: 2100, modal: 1780 },
  { state: 'Maharashtra', district: 'Thane', market: 'Vashi (Mumbai APMC)', commodity: 'Tomato', variety: 'Hybrid', grade: 'Grade A', min: 1850, max: 2600, modal: 2220 },
  // Potatoes
  { state: 'Maharashtra', district: 'Pune', market: 'Pune (Gultekdi)', commodity: 'Potato', variety: 'Jyoti', grade: 'FAQ', min: 1750, max: 2280, modal: 2040 },
  { state: 'Maharashtra', district: 'Nagpur', market: 'Nagpur (Kalamna)', commodity: 'Potato', variety: 'Local', grade: 'FAQ', min: 1680, max: 2150, modal: 1920 },
  { state: 'Maharashtra', district: 'Thane', market: 'Vashi (Mumbai APMC)', commodity: 'Potato', variety: 'Indore Chipsona', grade: 'Grade A', min: 1900, max: 2450, modal: 2190 },
  // Soybean
  { state: 'Maharashtra', district: 'Latur', market: 'Latur APMC', commodity: 'Soybean', variety: 'Yellow JS-335', grade: 'FAQ', min: 4380, max: 4790, modal: 4620 },
  { state: 'Maharashtra', district: 'Akola', market: 'Akola APMC', commodity: 'Soybean', variety: 'Yellow', grade: 'FAQ', min: 4310, max: 4720, modal: 4540 },
  { state: 'Maharashtra', district: 'Nagpur', market: 'Nagpur (Kalamna)', commodity: 'Soybean', variety: 'Yellow', grade: 'FAQ', min: 4290, max: 4690, modal: 4510 },
  // Cotton
  { state: 'Maharashtra', district: 'Jalgaon', market: 'Jalgaon APMC', commodity: 'Cotton', variety: 'H-4 Long Staple', grade: 'FAQ', min: 7150, max: 7680, modal: 7420 },
  { state: 'Maharashtra', district: 'Akola', market: 'Akola APMC', commodity: 'Cotton', variety: 'Deshi', grade: 'FAQ', min: 6980, max: 7490, modal: 7260 },
  { state: 'Maharashtra', district: 'Nagpur', market: 'Nagpur (Kalamna)', commodity: 'Cotton', variety: 'H-4', grade: 'FAQ', min: 7100, max: 7620, modal: 7380 },
  // Wheat
  { state: 'Maharashtra', district: 'Pune', market: 'Pune (Gultekdi)', commodity: 'Wheat', variety: 'Lokwan', grade: 'Grade A', min: 2780, max: 3260, modal: 3020 },
  { state: 'Maharashtra', district: 'Nagpur', market: 'Nagpur (Kalamna)', commodity: 'Wheat', variety: 'Sharbati', grade: 'FAQ', min: 2850, max: 3420, modal: 3150 },
  { state: 'Maharashtra', district: 'Kolhapur', market: 'Kolhapur APMC', commodity: 'Wheat', variety: 'Lokwan', grade: 'FAQ', min: 2720, max: 3180, modal: 2940 },
  // Tur / Gram
  { state: 'Maharashtra', district: 'Akola', market: 'Akola APMC', commodity: 'Tur (Arhar)', variety: 'Red BSMR-736', grade: 'FAQ', min: 7450, max: 8120, modal: 7850 },
  { state: 'Maharashtra', district: 'Latur', market: 'Latur APMC', commodity: 'Gram (Chana)', variety: 'Vijay', grade: 'FAQ', min: 5950, max: 6420, modal: 6180 },
  // Comparison States
  { state: 'Madhya Pradesh', district: 'Indore', market: 'Indore Krishi Upaj', commodity: 'Wheat', variety: 'Sharbati', grade: 'Grade A', min: 2540, max: 2980, modal: 2740 },
  { state: 'Madhya Pradesh', district: 'Ujjain', market: 'Ujjain Mandi', commodity: 'Soybean', variety: 'Yellow JS-335', grade: 'FAQ', min: 4340, max: 4710, modal: 4560 },
  { state: 'Karnataka', district: 'Bengaluru', market: 'Yeshwanthpur APMC', commodity: 'Tomato', variety: 'Hybrid', grade: 'FAQ', min: 1720, max: 2410, modal: 2060 },
  { state: 'Gujarat', district: 'Rajkot', market: 'Rajkot APMC', commodity: 'Cotton', variety: 'Shankar-6', grade: 'FAQ', min: 7220, max: 7740, modal: 7510 },
];

/**
 * Generates multi-day demo rows so filters, date selection, and trend charts have realistic variation.
 */
export function getDemoMaharashtraRecords() {
  const dayOffsets = [0, 1, 2, 4, 6];
  const rows = [];

  for (const offset of dayOffsets) {
    const arrivalDate = daysAgoIso(offset);
    for (let i = 0; i < MAHARASHTRA_BASE_ROWS.length; i += 1) {
      const base = MAHARASHTRA_BASE_ROWS[i];
      // Only include earlier dates for primary commodities to keep dataset lean (~85 rows)
      if (offset > 1 && i > 14) continue;
      // Deterministic gentle wave per day
      const factor = 1 - offset * 0.012 + ((i % 3) - 1) * 0.008 * offset;
      rows.push(
        normalizeMarketRecord(
          {
            state: base.state,
            district: base.district,
            market: base.market,
            commodity: base.commodity,
            variety: base.variety,
            grade: base.grade,
            arrival_date: arrivalDate,
            min_price: Math.round(base.min * factor),
            max_price: Math.round(base.max * factor),
            modal_price: Math.round(base.modal * factor),
          },
          {
            source: DEMO_SOURCE_NAME,
            isLive: false,
          }
        )
      );
    }
  }

  // Mark one sample row as intentionally delayed (4 days ago) to showcase honest delayed-data handling
  rows.push(
    normalizeMarketRecord(
      {
        state: 'Maharashtra',
        district: 'Ahmednagar',
        market: 'Shrirampur APMC',
        commodity: 'Cotton',
        variety: 'Unspecified',
        grade: 'FAQ',
        arrival_date: daysAgoIso(4),
        min_price: 6900,
        max_price: 7350,
        modal_price: 7140,
      },
      {
        source: DEMO_SOURCE_NAME,
        isLive: false,
      }
    )
  );

  return rows;
}
