import assert from 'node:assert/strict';
import { createMarketServer } from '../server/index.mjs';

async function run() {
  const server = createMarketServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    // 1. Validation check (<2 chars)
    const badRes = await fetch(`${base}/api/ai-advisor/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'a', language: 'en' }),
    });
    assert.equal(badRes.status, 400);
    console.log('PASS [Validation]: Rejects invalid short input with HTTP 400');

    // 2. Simulated Error check
    const errRes = await fetch(`${base}/api/ai-advisor/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Onion rate?', language: 'en', simulateError: true }),
    });
    assert.equal(errRes.status, 503);
    console.log('PASS [Error Handling]: Returns HTTP 503 on simulated outage');

    // 3. English grounded price query
    const enRes = await fetch(`${base}/api/ai-advisor/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'What is the current onion modal price in Nashik?',
        language: 'en',
        context: { state: 'Maharashtra', commodity: 'Onion', quantityQtl: 25, originId: 'niphad' },
      }),
    }).then((r) => r.json());
    assert.equal(enRes.meta.isLiveMarketData, false);
    assert.ok(enRes.reply.verifiedFacts.length > 0);
    assert.ok(enRes.reply.calculations.length > 0);
    assert.ok(enRes.reply.aiSuggestions.length > 0);
    assert.ok(enRes.reply.citations.length > 0);
    assert.match(enRes.reply.summary, /2,480|Lasalgaon/i);
    console.log('PASS [EN Grounding]: Verified facts, calculations, suggestions, and citations separated');

    // 4. Hindi grounded net realization query
    const hiRes = await fetch(`${base}/api/ai-advisor/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'किस उपलब्ध मंडी में बेहतर अनुमानित शुद्ध आय मिल सकती है?',
        language: 'hi',
        context: { state: 'Maharashtra', commodity: 'Onion', quantityQtl: 25, originId: 'niphad' },
      }),
    }).then((r) => r.json());
    assert.equal(hiRes.meta.language, 'hi');
    assert.match(hiRes.reply.summary, /क्विंटल|डेमो/);
    console.log('PASS [HI Grounding]: Responded in Hindi with grounded values');

    // 5. Marathi grounded price difference query
    const mrRes = await fetch(`${base}/api/ai-advisor/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'दोन बाजार समित्यांमधील दरात फरक का असतो?',
        language: 'mr',
        context: { state: 'Maharashtra', commodity: 'Onion', quantityQtl: 25, originId: 'niphad' },
      }),
    }).then((r) => r.json());
    assert.equal(mrRes.meta.language, 'mr');
    assert.match(mrRes.reply.summary, /बाजार|क्विंटल/);
    console.log('PASS [MR Grounding]: Responded in Marathi with grounded values');

    // 6. Missing crop honesty check (Pomegranate not in dataset)
    const missingRes = await fetch(`${base}/api/ai-advisor/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'What is the modal price of pomegranate today?',
        language: 'en',
        context: { state: 'Maharashtra', quantityQtl: 25, originId: 'niphad' },
      }),
    }).then((r) => r.json());
    assert.match(missingRes.reply.summary, /unavailable|No verified market records/i);
    assert.equal(missingRes.reply.calculations.length, 0);
    console.log('PASS [Missing Data]: Explicitly reports unavailable crop without inventing prices');
  } finally {
    server.close();
  }

  console.log('\nALL AI MARKET ADVISOR BACKEND TESTS PASSED.');
}

run().catch((err) => {
  console.error('AI Advisor test failed:', err);
  process.exit(1);
});
