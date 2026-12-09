/**
 * MANDISETU AI Market Advisor Service (Backend-Only Gemini Integration)
 * Grounds every answer strictly in retrieved backend market records & net realization calculations.
 * Never exposes GEMINI_API_KEY to the frontend, never invents market prices,
 * and separates Verified Facts, Calculations (Estimated), and AI Suggestions.
 */

const COMMODITY_KEYWORDS = [
  { commodity: 'Onion', terms: ['onion', 'onions', 'pyaz', 'pyaj', 'kanda', 'प्याज़', 'प्याज', 'कांदा'] },
  { commodity: 'Tomato', terms: ['tomato', 'tomatoes', 'tamatar', 'टमाटर', 'टोमॅटो'] },
  { commodity: 'Potato', terms: ['potato', 'potatoes', 'aloo', 'alu', 'batata', 'आलू', 'बटाटा'] },
  { commodity: 'Soybean', terms: ['soybean', 'soya', 'soyabean', 'सोयाबीन'] },
  { commodity: 'Cotton', terms: ['cotton', 'kapas', 'कपास', 'कापूस'] },
  { commodity: 'Wheat', terms: ['wheat', 'gehu', 'gehun', 'gahu', 'गेहूं', 'गहू'] },
  { commodity: 'Tur (Arhar)', terms: ['tur', 'arhar', 'toor', 'तुअर', 'तूर'] },
  { commodity: 'Gram (Chana)', terms: ['gram', 'chana', 'harbhara', 'चना', 'हरभरा'] },
];

const UNSUPPORTED_CROP_HINTS = [
  'banana', 'mango', 'grape', 'grapes', 'pomegranate', 'sugarcane', 'rice', 'paddy',
  'maize', 'corn', 'turmeric', 'ginger', 'garlic', 'chilli', 'apple', 'orange',
  'केला', 'आम', 'अंगूर', 'चावल', 'धान', 'गन्ना', 'हल्दी', 'द्राक्षे', 'केळी', 'तांदूळ',
];

const DISTRICT_OR_MARKET_HINTS = [
  'nashik', 'lasalgaon', 'pimpalgaon', 'pune', 'gultekdi', 'nagpur', 'kalamna',
  'latur', 'akola', 'ahmednagar', 'rahata', 'shrirampur', 'solapur', 'jalgaon',
  'kolhapur', 'satara', 'vashi', 'mumbai', 'indore', 'ujjain', 'rajkot', 'bengaluru',
  'नाशिक', 'लासलगाव', 'पुणे', 'नागपूर', 'लातूर', 'अकोला',
];

const ORIGIN_COORDS = {
  niphad: { label: 'Niphad (Nashik)', lat: 20.0757, lng: 74.1066 },
  lasalgaon_town: { label: 'Lasalgaon Town (Nashik)', lat: 20.1459, lng: 74.2292 },
  pimpalgaon_town: { label: 'Pimpalgaon Baswant (Nashik)', lat: 20.1656, lng: 73.9873 },
  baramati: { label: 'Baramati (Pune)', lat: 18.1517, lng: 74.5777 },
  rahata_town: { label: 'Rahata (Ahmednagar)', lat: 19.7191, lng: 74.4773 },
  latur_town: { label: 'Latur Taluka', lat: 18.4088, lng: 76.5604 },
  akola_town: { label: 'Akola Taluka', lat: 20.7002, lng: 77.0082 },
  satara_town: { label: 'Satara Taluka', lat: 17.6805, lng: 74.0183 },
  solapur_town: { label: 'Solapur Taluka', lat: 17.6599, lng: 75.9064 },
  jalgaon_town: { label: 'Jalgaon Taluka', lat: 21.0077, lng: 75.5626 },
  nagpur_rural: { label: 'Nagpur Rural', lat: 21.1458, lng: 79.0882 },
  kolhapur_town: { label: 'Kolhapur Taluka', lat: 16.705, lng: 74.2433 },
};

const MANDI_COORDS = {
  'lasalgaon apmc': { lat: 20.1459, lng: 74.2292 },
  'pimpalgaon baswant': { lat: 20.1656, lng: 73.9873 },
  'pune (gultekdi)': { lat: 18.4926, lng: 73.8677 },
  'rahata apmc': { lat: 19.7191, lng: 74.4773 },
  'shrirampur apmc': { lat: 19.6194, lng: 74.6584 },
  'solapur apmc': { lat: 17.6746, lng: 75.9219 },
  'vashi (mumbai apmc)': { lat: 19.076, lng: 73.0056 },
  'satara apmc': { lat: 17.6914, lng: 74.0009 },
  'nagpur (kalamna)': { lat: 21.1704, lng: 79.152 },
  'latur apmc': { lat: 18.3996, lng: 76.5784 },
  'akola apmc': { lat: 20.711, lng: 77.0124 },
  'jalgaon apmc': { lat: 21.012, lng: 75.568 },
  'kolhapur apmc': { lat: 16.705, lng: 74.262 },
};

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.max(2, Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))));
}

function matchesTerm(lowerMsg, term) {
  if (/^[a-z0-9\s()-]+$/i.test(term)) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`\\b${escaped}\\b`, 'i').test(lowerMsg);
  }
  return lowerMsg.includes(term);
}

function detectCommodity(lowerMsg, fallbackCommodity = 'Onion') {
  for (const entry of COMMODITY_KEYWORDS) {
    if (entry.terms.some((t) => matchesTerm(lowerMsg, t))) {
      return entry.commodity;
    }
  }
  return fallbackCommodity;
}

function detectUnsupportedCrop(lowerMsg) {
  for (const term of UNSUPPORTED_CROP_HINTS) {
    if (matchesTerm(lowerMsg, term)) return term;
  }
  return null;
}

function latestByMarket(records, commodity) {
  const map = new Map();
  for (const r of records) {
    if (commodity && r.commodity.toLowerCase() !== commodity.toLowerCase()) continue;
    const key = `${r.market.toLowerCase()}__${r.variety.toLowerCase()}`;
    const prev = map.get(key);
    if (!prev || r.lastUpdatedDate > prev.lastUpdatedDate) {
      map.set(key, r);
    }
  }
  return Array.from(map.values());
}

export function buildAdvisorContext(dataset, message, contextParams = {}) {
  const lowerMsg = message.toLowerCase();
  const unsupportedCrop = detectUnsupportedCrop(lowerMsg);
  const commodity = unsupportedCrop
    ? null
    : detectCommodity(lowerMsg, contextParams.commodity || 'Onion');

  const quantityQtl = Math.max(1, Number(contextParams.quantityQtl) || 25);
  const originId = contextParams.originId || 'niphad';
  const origin = ORIGIN_COORDS[originId] || ORIGIN_COORDS.niphad;
  const transportRate = Number(contextParams.transportRatePerKmQtl) || 3.5;
  const handlingPerQtl = Number(contextParams.handlingPerQtl) || 45;
  const otherCharges = Number(contextParams.otherChargesTotal) || 450;

  let relevantRecords = [];
  if (commodity) {
    const allForCrop = latestByMarket(dataset.records, commodity);
    // Prioritize records matching any mentioned district/mandi in the prompt
    const mentionedPlace = DISTRICT_OR_MARKET_HINTS.find((p) => lowerMsg.includes(p));
    if (mentionedPlace) {
      const placeMatches = allForCrop.filter(
        (r) =>
          r.district.toLowerCase().includes(mentionedPlace) ||
          r.market.toLowerCase().includes(mentionedPlace)
      );
      relevantRecords = placeMatches.length > 0 ? [...placeMatches, ...allForCrop] : allForCrop;
    } else {
      relevantRecords = allForCrop;
    }
    // Deduplicate while preserving priority order, max 10 rows
    const seen = new Set();
    relevantRecords = relevantRecords
      .filter((r) => {
        if (seen.has(r.id)) return false;
        seen.add(r.id);
        return true;
      })
      .slice(0, 10);
  }

  const comparisons = relevantRecords
    .filter((r) => r.modalPrice !== null)
    .map((r) => {
      const coords = MANDI_COORDS[r.market.toLowerCase()];
      const distanceKm =
        origin && coords ? haversineKm(origin.lat, origin.lng, coords.lat, coords.lng) : null;
      const grossAmount = Math.round(r.modalPrice * quantityQtl);
      const transportExpense =
        distanceKm !== null ? Math.round(distanceKm * transportRate * quantityQtl) : 3500;
      const handlingExpense = Math.round(handlingPerQtl * quantityQtl);
      const totalExpenses = transportExpense + handlingExpense + otherCharges;
      const estimatedNetRealization = grossAmount - totalExpenses;
      return {
        market: r.market,
        district: r.district,
        state: r.state,
        commodity: r.commodity,
        variety: r.variety,
        modalPrice: r.modalPrice,
        minPrice: r.minPrice,
        maxPrice: r.maxPrice,
        unit: r.unit,
        lastUpdatedDate: r.lastUpdatedDate,
        freshnessLabel: r.freshnessLabel,
        isDelayed: r.isDelayed,
        source: r.source,
        isLive: r.isLive,
        distanceKm,
        grossAmount,
        transportExpense,
        handlingExpense,
        otherCharges,
        totalExpenses,
        estimatedNetRealization,
      };
    })
    .sort((a, b) => b.estimatedNetRealization - a.estimatedNetRealization);

  const missingDataReason = unsupportedCrop
    ? `No verified market records are available in the current dataset for "${unsupportedCrop}". Supported crops in the current feed include Onion, Tomato, Potato, Soybean, Cotton, Wheat, Tur (Arhar), and Gram (Chana).`
    : relevantRecords.length === 0
      ? `No verified market records matched "${commodity}" in the current dataset.`
      : null;

  return {
    isLive: dataset.isLive,
    source: dataset.source,
    statusReason: dataset.statusReason,
    fetchedAt: dataset.fetchedAt,
    commodity,
    unsupportedCrop,
    missingDataReason,
    quantityQtl,
    originLabel: origin.label,
    costAssumptions: {
      transportRatePerKmQtl: transportRate,
      handlingPerQtl,
      otherChargesTotal: otherCharges,
    },
    records: relevantRecords,
    comparisons,
  };
}

export async function callGeminiAdvisor({
  apiKey,
  model = 'gemini-2.5-flash',
  message,
  language,
  history = [],
  contextBundle,
}) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent`;

  const languageName =
    language === 'hi' ? 'Hindi (हिन्दी)' : language === 'mr' ? 'Marathi (मराठी)' : 'English';

  const systemInstruction = [
    `You are MANDISETU AI Market Advisor, a trustworthy agricultural market assistant for Indian farmers.`,
    `Respond strictly in ${languageName} using simple, farmer-friendly language.`,
    `CRITICAL GROUNDING RULES:`,
    `1. Use ONLY the verified market data, dates, sources, and calculation numbers provided in CONTEXT_JSON.`,
    `2. NEVER invent prices, markets, dates, or sources. If CONTEXT_JSON shows missingDataReason or lacks records for a asked crop/place, explicitly state that data is missing.`,
    `3. If CONTEXT_JSON.isLive is false, clearly state that the prices are from the Demo Fallback dataset and NOT live government data.`,
    `4. Never guarantee profit or claim the highest modal price is always the best option—explain transport, handling, distance, and report freshness.`,
    `5. Separate output strictly into JSON fields: summary (string), verifiedFacts (string[]), calculations (string[]), aiSuggestions (string[]), and citations ({market, commodity, date, source, isLive}[]).`,
  ].join('\n');

  const compactContext = {
    isLive: contextBundle.isLive,
    source: contextBundle.source,
    statusReason: contextBundle.statusReason,
    fetchedAt: contextBundle.fetchedAt,
    missingDataReason: contextBundle.missingDataReason,
    quantityQtl: contextBundle.quantityQtl,
    originLabel: contextBundle.originLabel,
    costAssumptions: contextBundle.costAssumptions,
    comparisons: contextBundle.comparisons.slice(0, 6),
  };

  const recentTurns = history
    .slice(-6)
    .map((h) => `${h.role === 'user' ? 'Farmer' : 'Advisor'}: ${String(h.text || '').slice(0, 220)}`)
    .join('\n');

  const userPrompt = [
    `CONTEXT_JSON:\n${JSON.stringify(compactContext)}`,
    recentTurns ? `RECENT_CONVERSATION:\n${recentTurns}` : '',
    `FARMER_QUESTION: ${message}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 14000);

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey.trim(),
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'OBJECT',
            properties: {
              summary: { type: 'STRING' },
              verifiedFacts: { type: 'ARRAY', items: { type: 'STRING' } },
              calculations: { type: 'ARRAY', items: { type: 'STRING' } },
              aiSuggestions: { type: 'ARRAY', items: { type: 'STRING' } },
              citations: {
                type: 'ARRAY',
                items: {
                  type: 'OBJECT',
                  properties: {
                    market: { type: 'STRING' },
                    commodity: { type: 'STRING' },
                    date: { type: 'STRING' },
                    source: { type: 'STRING' },
                    isLive: { type: 'BOOLEAN' },
                  },
                  required: ['market', 'commodity', 'date', 'source', 'isLive'],
                },
              },
            },
            required: ['summary', 'verifiedFacts', 'calculations', 'aiSuggestions', 'citations'],
          },
        },
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini API returned HTTP ${res.status}: ${errText.slice(0, 180)}`);
    }

    const json = await res.json();
    const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      throw new Error('Gemini API returned an empty response.');
    }

    const parsed = JSON.parse(rawText);
    return {
      summary: String(parsed.summary || ''),
      verifiedFacts: Array.isArray(parsed.verifiedFacts) ? parsed.verifiedFacts.map(String) : [],
      calculations: Array.isArray(parsed.calculations) ? parsed.calculations.map(String) : [],
      aiSuggestions: Array.isArray(parsed.aiSuggestions) ? parsed.aiSuggestions.map(String) : [],
      citations: Array.isArray(parsed.citations) ? parsed.citations : [],
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Deterministic multilingual grounded fallback when GEMINI_API_KEY is unset or unavailable.
 * Uses only backend records and transparent arithmetic—never invents data.
 */
export function buildGroundedFallbackResponse({ message, language, contextBundle, reason }) {
  const lowerMsg = message.toLowerCase();
  const top = contextBundle.comparisons[0];
  const second = contextBundle.comparisons[1];
  const highestModal = [...contextBundle.comparisons].sort(
    (a, b) => (b.modalPrice ?? 0) - (a.modalPrice ?? 0)
  )[0];

  const sourceTag = contextBundle.isLive
    ? `Live: ${contextBundle.source}`
    : `Demo Fallback (Not Live): ${contextBundle.source}`;

  const citations = contextBundle.comparisons.slice(0, 4).map((c) => ({
    market: `${c.market} (${c.district})`,
    commodity: `${c.commodity} · ${c.variety}`,
    date: c.lastUpdatedDate,
    source: c.source,
    isLive: c.isLive,
  }));

  if (contextBundle.missingDataReason || contextBundle.comparisons.length === 0) {
    const summaryMap = {
      en: `Data unavailable for your requested crop or market. ${contextBundle.missingDataReason || ''}`,
      hi: `आपके द्वारा पूछी गई फसल या मंडी का सत्यापित डेटा वर्तमान में उपलब्ध नहीं है। उपलब्ध फसलें: प्याज़, टमाटर, आलू, सोयाबीन, कपास, गेहूं, तुअर और चना।`,
      mr: `आपण विचारलेल्या पिकाचा किंवा बाजार समितीचा डेटा सध्या उपलब्ध नाही. उपलब्ध पिके: कांदा, टोमॅटो, बटाटा, सोयाबीन, कापूस, गहू, तूर आणि हरभरा.`,
    };
    return {
      advisorMode: 'grounded_rule_fallback',
      providerNote: reason,
      summary: summaryMap[language] || summaryMap.en,
      verifiedFacts: [
        `${sourceTag} · Checked at ${new Date(contextBundle.fetchedAt).toLocaleTimeString('en-IN')}.`,
        contextBundle.missingDataReason || 'No matching records found.',
      ],
      calculations: [],
      aiSuggestions: [
        language === 'hi'
          ? 'कृपया उपलब्ध फसलों (प्याज़, सोयाबीन, टमाटर, कपास, गेहूं) में से किसी एक का भाव पूछें या नज़दीकी एपीएमसी से पुष्टि करें।'
          : language === 'mr'
            ? 'कृपया उपलब्ध पिकांपैकी (कांदा, सोयाबीन, टोमॅटो, कापूस, गहू) दर विचारा किंवा जवळच्या बाजार समितीशी संपर्क साधा.'
            : 'Ask about one of the supported commodities (Onion, Tomato, Potato, Soybean, Cotton, Wheat, Tur, Gram) or verify directly with your local APMC.',
      ],
      citations,
    };
  }

  const askingExpenses =
    lowerMsg.includes('expense') ||
    lowerMsg.includes('cost') ||
    lowerMsg.includes('charge') ||
    lowerMsg.includes('खर्च') ||
    lowerMsg.includes('लागत');

  const askingDifference =
    lowerMsg.includes('differ') ||
    lowerMsg.includes('why') ||
    lowerMsg.includes('अंतर') ||
    lowerMsg.includes('क्यों') ||
    lowerMsg.includes('फरक') ||
    lowerMsg.includes('का आहे') ||
    lowerMsg.includes('कारण');

  const verifiedFacts = contextBundle.comparisons.slice(0, 3).map((c) => {
    const modeTag = c.isLive
      ? language === 'hi'
        ? 'लाइव AGMARKNET'
        : language === 'mr'
          ? 'थेट AGMARKNET'
          : 'Live AGMARKNET'
      : language === 'hi'
        ? 'डेमो फ़ॉलबैक'
        : language === 'mr'
          ? 'डेमो फॉलबॅक'
          : 'Demo Fallback';

    if (language === 'hi') {
      return `${c.market}, ${c.district} में ${c.commodity} (${c.variety}): मॉडल भाव ₹${c.modalPrice.toLocaleString(
        'en-IN'
      )} (न्यूनतम ₹${c.minPrice ?? 'N/A'} – अधिकतम ₹${c.maxPrice ?? 'N/A'}) / क्विंटल · दिनांक: ${
        c.lastUpdatedDate
      } · ${modeTag}।`;
    }
    if (language === 'mr') {
      return `${c.market}, ${c.district} येथे ${c.commodity} (${c.variety}): सरासरी दर ₹${c.modalPrice.toLocaleString(
        'en-IN'
      )} (किमान ₹${c.minPrice ?? 'N/A'} – कमाल ₹${c.maxPrice ?? 'N/A'}) / क्विंटल · दिनांक: ${
        c.lastUpdatedDate
      } · ${modeTag}.`;
    }
    return `${c.commodity} (${c.variety}) at ${c.market}, ${c.district}: Modal ₹${c.modalPrice.toLocaleString(
      'en-IN'
    )} (Min ₹${c.minPrice ?? 'N/A'} – Max ₹${c.maxPrice ?? 'N/A'}) ${c.unit} · Date: ${
      c.lastUpdatedDate
    } (${c.freshnessLabel}) · ${modeTag}.`;
  });

  const calculations = [
    language === 'hi'
      ? `${contextBundle.originLabel} से ${top.market} (${contextBundle.quantityQtl} क्विंटल): कुल बिक्री ₹${top.grossAmount.toLocaleString(
          'en-IN'
        )} − परिवहन ₹${top.transportExpense.toLocaleString(
          'en-IN'
        )} (${top.distanceKm !== null ? `~${top.distanceKm} किमी` : 'निश्चित भाड़ा'}) − हमाली ₹${top.handlingExpense.toLocaleString(
          'en-IN'
        )} − अन्य ₹${top.otherCharges.toLocaleString(
          'en-IN'
        )} = अनुमानित शुद्ध आय ₹${top.estimatedNetRealization.toLocaleString('en-IN')}।`
      : language === 'mr'
        ? `${contextBundle.originLabel} ते ${top.market} (${contextBundle.quantityQtl} क्विंटल): एकूण विक्री ₹${top.grossAmount.toLocaleString(
            'en-IN'
          )} − वाहतूक ₹${top.transportExpense.toLocaleString(
            'en-IN'
          )} (${top.distanceKm !== null ? `~${top.distanceKm} किमी` : 'ठराविक भाडे'}) − हमाली ₹${top.handlingExpense.toLocaleString(
            'en-IN'
          )} − इतर ₹${top.otherCharges.toLocaleString(
            'en-IN'
          )} = अंदाजे निव्वळ उत्पन्न ₹${top.estimatedNetRealization.toLocaleString('en-IN')}.`
        : `${contextBundle.quantityQtl} Qtl from ${contextBundle.originLabel} at ${top.market}: Gross ₹${top.grossAmount.toLocaleString(
            'en-IN'
          )} − Transport ₹${top.transportExpense.toLocaleString(
            'en-IN'
          )} (${top.distanceKm !== null ? `~${top.distanceKm} km` : 'flat rate'}) − Handling ₹${top.handlingExpense.toLocaleString(
            'en-IN'
          )} − Other ₹${top.otherCharges.toLocaleString(
            'en-IN'
          )} = Est. Net ₹${top.estimatedNetRealization.toLocaleString('en-IN')}.`,
  ];

  if (highestModal && highestModal.market !== top.market) {
    const diff = top.estimatedNetRealization - highestModal.estimatedNetRealization;
    calculations.push(
      `Comparison vs. highest modal mandi (${highestModal.market} @ ₹${highestModal.modalPrice.toLocaleString(
        'en-IN'
      )}/Qtl): ${highestModal.market} est. net is ₹${highestModal.estimatedNetRealization.toLocaleString(
        'en-IN'
      )} (transport ₹${highestModal.transportExpense.toLocaleString(
        'en-IN'
      )}), which is ₹${Math.abs(diff).toLocaleString('en-IN')} ${
        diff >= 0 ? 'lower' : 'higher'
      } than ${top.market}.`
    );
  } else if (second) {
    const spread = Math.abs((top.modalPrice ?? 0) - (second.modalPrice ?? 0));
    calculations.push(
      `Modal price gap between ${top.market} (₹${top.modalPrice}) and ${second.market} (₹${second.modalPrice}): ₹${spread.toLocaleString(
        'en-IN'
      )}/Qtl.`
    );
  }

  if (askingExpenses) {
    const summaryMap = {
      en: `Before selling ${contextBundle.quantityQtl} Qtl of ${top.commodity}, subtract transport (est. ₹${top.transportExpense.toLocaleString('en-IN')} to ${top.market}), loading/unloading & hamali (est. ₹${top.handlingExpense.toLocaleString('en-IN')}), weighing/packaging/other charges (₹${top.otherCharges.toLocaleString('en-IN')}), plus any moisture or grading deductions at the yard.`,
      hi: `${top.commodity} के ${contextBundle.quantityQtl} क्विंटल बेचने से पहले परिवहन (लगभग ₹${top.transportExpense.toLocaleString('en-IN')}), हमाली/लदाई (₹${top.handlingExpense.toLocaleString('en-IN')}), तौल/पैकिंग खर्च (₹${top.otherCharges.toLocaleString('en-IN')}) और मंडी में नमी/ग्रेडिंग कटौती को ध्यान में रखें।`,
      mr: `${top.commodity} चे ${contextBundle.quantityQtl} क्विंटल विकण्यापूर्वी वाहतूक (अंदाजे ₹${top.transportExpense.toLocaleString('en-IN')}), हमाली/उतराई (₹${top.handlingExpense.toLocaleString('en-IN')}), वजन/पॅकिंग खर्च (₹${top.otherCharges.toLocaleString('en-IN')}) आणि बाजारातील ओलावा/प्रतवारी कपात विचारात घ्या.`,
    };
    return {
      advisorMode: 'grounded_rule_fallback',
      providerNote: reason,
      summary: summaryMap[language] || summaryMap.en,
      verifiedFacts,
      calculations,
      aiSuggestions: [
        language === 'hi'
          ? 'Smart Mandi Finder में अपना वास्तविक भाड़ा और हमाली दर्ज करके अंतिम शुद्ध आय की तुलना करें।'
          : language === 'mr'
            ? 'Smart Mandi Finder मध्ये तुमचा प्रत्यक्ष वाहतूक व हमाली खर्च टाकून निव्वळ उत्पन्नाची खात्री करा.'
            : 'Update your exact tractor/tempo freight and hamali in Smart Mandi Finder to refine your net realization estimate before loading.',
      ],
      citations,
    };
  }

  if (askingDifference && second) {
    const summaryMap = {
      en: `Prices differ between ${top.market} (Modal ₹${top.modalPrice}/Qtl) and ${second.market} (Modal ₹${second.modalPrice}/Qtl) due to local crop variety/grade mix, daily arrival volume, buyer demand, and distance from consumption hubs. Always compare estimated net realization after transport rather than modal rate alone.`,
      hi: `${top.market} (₹${top.modalPrice}/क्विंटल) और ${second.market} (₹${second.modalPrice}/क्विंटल) के भाव में अंतर किस्म, ग्रेड, दैनिक आवक और स्थानीय मांग के कारण होता है। केवल मंडी भाव नहीं, बल्कि किराया घटाकर शुद्ध अनुमानित आय देखें।`,
      mr: `${top.market} (₹${top.modalPrice}/क्विंटल) आणि ${second.market} (₹${second.modalPrice}/क्विंटल) मधील दरातील फरक जात, प्रतवारी, दैनंदिन आवक आणि स्थानिक मागणीमुळे असतो. फक्त बाजारभाव न पाहता वाहतूक खर्च वजा करून निव्वळ उत्पन्न पहा.`,
    };
    return {
      advisorMode: 'grounded_rule_fallback',
      providerNote: reason,
      summary: summaryMap[language] || summaryMap.en,
      verifiedFacts,
      calculations,
      aiSuggestions: [
        language === 'hi'
          ? 'बिक्री से पहले मंडी या एफपीओ से आज की आवक और ग्रेडिंग शर्तें अवश्य पूछें।'
          : language === 'mr'
            ? 'विक्रीपूर्वी बाजार समिती किंवा एफपीओकडून आजची आवक व प्रतवारी नियम तपासून घ्या.'
            : 'Confirm today’s arrival queue and moisture/grade rules with the APMC or FPO before dispatching.',
      ],
      citations,
    };
  }

  const summaryMap = {
    en: `Based on ${contextBundle.isLive ? 'live AGMARKNET data' : 'clearly marked Demo Fallback data'} (${top.lastUpdatedDate}), ${top.commodity} (${top.variety}) at ${top.market} shows a modal rate of ₹${top.modalPrice.toLocaleString(
      'en-IN'
    )}/Qtl and the highest estimated net realization of ₹${top.estimatedNetRealization.toLocaleString(
      'en-IN'
    )} for ${contextBundle.quantityQtl} Qtl from ${contextBundle.originLabel} (not guaranteed).`,
    hi: `${contextBundle.isLive ? 'लाइव AGMARKNET डेटा' : 'डेमो फ़ॉलबैक डेटा (लाइव नहीं)'} (${top.lastUpdatedDate}) के अनुसार, ${top.market} में ${top.commodity} (${top.variety}) का मॉडल भाव ₹${top.modalPrice.toLocaleString(
      'en-IN'
    )}/क्विंटल है और ${contextBundle.quantityQtl} क्विंटल पर अनुमानित शुद्ध आय ₹${top.estimatedNetRealization.toLocaleString(
      'en-IN'
    )} है (यह अनुमान है, गारंटी नहीं)।`,
    mr: `${contextBundle.isLive ? 'थेट AGMARKNET डेटा' : 'डेमो फॉलबॅक डेटा (थेट नाही)'} (${top.lastUpdatedDate}) नुसार, ${top.market} येथे ${top.commodity} (${top.variety}) चा सरासरी दर ₹${top.modalPrice.toLocaleString(
      'en-IN'
    )}/क्विंटल असून ${contextBundle.quantityQtl} क्विंटलसाठी अंदाजे निव्वळ उत्पन्न ₹${top.estimatedNetRealization.toLocaleString(
      'en-IN'
    )} आहे (हमी नाही).`,
  };

  return {
    advisorMode: 'grounded_rule_fallback',
    providerNote: reason,
    summary: summaryMap[language] || summaryMap.en,
    verifiedFacts,
    calculations,
    aiSuggestions: [
      language === 'hi'
        ? 'उच्चतम भाव वाली मंडी हमेशा अधिक लाभ नहीं देती; यदि दूरी अधिक है तो नज़दीकी मंडी या एफपीओ पूल की तुलना करें।'
        : language === 'mr'
          ? 'सर्वाधिक दर असलेली बाजार समिती नेहमी जास्त नफा देतेच असे नाही; अंतर जास्त असल्यास जवळची बाजार समिती किंवा एफपीओ पूल तपासा.'
          : 'Do not assume the highest modal rate guarantees maximum net income; verify yard arrival rates and compare with your FPO collective pool.',
    ],
    citations,
  };
}

export async function generateAdvisorReply({ message, language, history, contextBundle }) {
  const apiKey = process.env.GEMINI_API_KEY || '';
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

  if (!apiKey.trim()) {
    return buildGroundedFallbackResponse({
      message,
      language,
      contextBundle,
      reason:
        'Backend GEMINI_API_KEY is not configured — showing verified data-grounded analysis without external Gemini call.',
    });
  }

  try {
    const geminiResult = await callGeminiAdvisor({
      apiKey,
      model,
      message,
      language,
      history,
      contextBundle,
    });
    return {
      advisorMode: 'gemini_live',
      providerNote: `Powered by Google Gemini (${model}) grounded in backend market data.`,
      ...geminiResult,
    };
  } catch (err) {
    return buildGroundedFallbackResponse({
      message,
      language,
      contextBundle,
      reason: `Gemini API unavailable (${err instanceof Error ? err.message : 'error'}) — showing verified data-grounded fallback.`,
    });
  }
}
