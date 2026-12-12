const assert = require('assert');
process.env.FYERS_ACCESS_TOKEN = 't'; process.env.FYERS_APP_ID = 'A-100';
const { parseFyersDepth } = require('../src/api/nseData');
const { createBookFallback } = require('../src/utils/bookFallback');
const sahi = require('../src/api/sahi');
const SYM = 'NSE:NIFTY26DECFUT';
const ok = { s: 'ok', d: { [SYM]: { bids: [{ price: 25990, volume: 100, ord: 1 }, { price: 25989.95, volume: 200, ord: 2 }], ask: [{ price: 25990.5, volume: 50, ord: 1 }, { price: 25990.55, volume: 50, ord: 1 }] } } };
const d = parseFyersDepth(ok, SYM);
assert.deepStrictEqual(d, { bidQty5: 300, askQty5: 100, bid: 25990, ask: 25990.5 });
assert.strictEqual(parseFyersDepth({ s: 'error' }, SYM), null);
assert.strictEqual(parseFyersDepth({ s: 'ok', d: { [SYM]: { bids: [], ask: [{ price: 1, volume: 1 }] } } }, SYM), null);
assert.strictEqual(parseFyersDepth({ s: 'ok', d: { [SYM]: { bids: [{ price: 26000, volume: 5 }], ask: [{ price: 25990, volume: 5 }] } } }, SYM), null);   // crossed

// Sahi: nearest NIFTY future (real rows seen in the Sahi file on 12 Dec) and depth from a quote
const futs = [{ id: 2149257, symbol: 'NIFTY23FEB27F', expiry: '23-02-2027' }, { id: 2080305, symbol: 'NIFTY25JAN27F', expiry: '25-01-2027' }, { id: 2026361, symbol: 'NIFTY29DEC26F', expiry: '29-12-2026' }];
const at = (y, m, dd, h = 12) => Date.UTC(y, m - 1, dd, h) - 330 * 60000;
assert.strictEqual(sahi.pickNiftyFut(futs, at(2026, 12, 14)).id, 2026361);
assert.strictEqual(sahi.pickNiftyFut(futs, at(2026, 12, 29, 15)).id, 2026361, 'still the Dec future on its own expiry day');
assert.strictEqual(sahi.pickNiftyFut(futs, at(2026, 12, 30)).id, 2080305, 'rolls to Jan the day after');
assert.strictEqual(sahi.pickNiftyFut([], at(2026, 12, 14)), null);
const q = { bids: [{ price: 25990, qty: 130 }, { price: 25989.9, qty: 65 }], asks: [{ price: 25990.5, qty: 260 }] };
assert.deepStrictEqual(sahi.depthFromQuote(q), { bidQty5: 195, askQty5: 260, bid: 25990, ask: 25990.5 });
assert.strictEqual(sahi.depthFromQuote({ bids: [], asks: [{ price: 1, qty: 1 }] }), null);
assert.strictEqual(sahi.depthFromQuote(null), null);

(async () => {
  let t = 1e12, sahiCalls = 0, fyCalls = 0, sent = [], angel = false, live = true, clients = true, sahiReply = null, fyReply = d;
  const fb = createBookFallback({ sources: [{ name: 'sahi', fetch: async () => { sahiCalls++; return sahiReply; } }, { name: 'fyers', fetch: async () => { fyCalls++; return fyReply; } }],
    isLive: () => live, hasClients: () => clients, angelFresh: () => angel, broadcast: (e, x) => sent.push([e, x]), now: () => t });
  // Sahi down -> Fyers answers
  assert.strictEqual(await fb.tick(), true); assert.strictEqual(sent[0][1].source, 'fyers'); assert.strictEqual(sent[0][1].book.bidPct, 75);
  // Sahi back -> Sahi wins again
  sahiReply = { bidQty5: 100, askQty5: 300, bid: 1, ask: 2 }; t += 1000;
  assert.strictEqual(await fb.tick(), true); assert.strictEqual(sent[1][1].source, 'sahi'); assert.strictEqual(sent[1][1].book.bidPct, 25, 'book restarts when the source changes');
  const [s0, f0] = [sahiCalls, fyCalls];
  angel = true; assert.strictEqual(await fb.tick(), false); assert.deepStrictEqual([sahiCalls, fyCalls], [s0, f0], 'no call while Angel book is fresh');
  angel = false; live = false; await fb.tick(); live = true; clients = false; await fb.tick(); assert.deepStrictEqual([sahiCalls, fyCalls], [s0, f0], 'no call off-hours / nobody watching');
  clients = true; sahiReply = null; fyReply = null; await fb.tick(); await fb.tick(); await fb.tick();   // both fail 3x -> both paused
  const [s1, f1] = [sahiCalls, fyCalls]; t += 1000; await fb.tick(); assert.deepStrictEqual([sahiCalls, fyCalls], [s1, f1], 'both sources paused');
  t += 5 * 60000 + 1; fyReply = d; assert.strictEqual(await fb.tick(), true);
  console.log('bookFallback OK');
})();
