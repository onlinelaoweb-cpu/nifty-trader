const assert = require('assert');
process.env.FYERS_ACCESS_TOKEN = 't'; process.env.FYERS_APP_ID = 'A-100';
const { parseFyersDepth } = require('../src/api/nseData');
const { createBookFallback } = require('../src/utils/bookFallback');
const SYM = 'NSE:NIFTY26DECFUT';
const ok = { s: 'ok', d: { [SYM]: { totalbuyqty: 9, totalsellqty: 9,
  bids: [{ price: 25990, volume: 100, ord: 1 }, { price: 25989.95, volume: 200, ord: 2 }], ask: [{ price: 25990.5, volume: 50, ord: 1 }, { price: 25990.55, volume: 50, ord: 1 }] } } };
const d = parseFyersDepth(ok, SYM);
assert.deepStrictEqual(d, { bidQty5: 300, askQty5: 100, bid: 25990, ask: 25990.5 });
assert.strictEqual(parseFyersDepth({ s: 'error' }, SYM), null);
assert.strictEqual(parseFyersDepth({ s: 'ok', d: { [SYM]: { bids: [], ask: [{ price: 1, volume: 1 }] } } }, SYM), null);
assert.strictEqual(parseFyersDepth({ s: 'ok', d: { [SYM]: { bids: [{ price: 26000, volume: 5 }], ask: [{ price: 25990, volume: 5 }] } } }, SYM), null);   // crossed

(async () => {
  let t = 1e12, calls = 0, sent = [], angel = false, live = true, clients = true, reply = d;
  const fb = createBookFallback({ fetchDepth: async () => { calls++; return reply; }, getSymbol: () => SYM, isLive: () => live, hasClients: () => clients,
    angelFresh: () => angel, broadcast: (e, x) => sent.push([e, x]), now: () => t });
  assert.strictEqual(await fb.tick(), true); assert.strictEqual(sent[0][0], 'orderbook'); assert.strictEqual(sent[0][1].source, 'fyers'); assert.strictEqual(sent[0][1].book.bidPct, 75);
  angel = true; const c0 = calls; assert.strictEqual(await fb.tick(), false); assert.strictEqual(calls, c0, 'no Fyers call while Angel book is fresh');
  angel = false; live = false; await fb.tick(); assert.strictEqual(calls, c0, 'no call outside market hours');
  live = true; clients = false; await fb.tick(); assert.strictEqual(calls, c0, 'no call with nobody watching');
  clients = true; reply = null; await fb.tick(); await fb.tick(); await fb.tick();      // 3 failures -> pause
  const c1 = calls; t += 1000; await fb.tick(); assert.strictEqual(calls, c1, 'paused after repeated failures');
  t += 5 * 60000 + 1; reply = d; assert.strictEqual(await fb.tick(), true);
  console.log('bookFallback OK');
})();
