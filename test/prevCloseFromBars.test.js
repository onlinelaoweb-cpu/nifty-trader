const assert = require('assert');
const { prevCloseFromBars } = require('../src/api/yahooFetch');
const U = (y, m, d, h, mi = 30) => Date.UTC(y, m - 1, d, h, mi) / 1000;
const off = -18000;   // US Eastern, as Yahoo sends it
// Monday morning IST: bars Thu 10 Dec and Fri 11 Dec; Yahoo's chartPreviousClose would be Wednesday's. Previous close must be Thursday's.
const fri = { meta: { gmtoffset: off, regularMarketTime: U(2026, 12, 11, 21, 0), chartPreviousClose: 7257.8, regularMarketPrice: 7066.17 },
  timestamp: [U(2026, 12, 10, 14), U(2026, 12, 11, 14)], indicators: { quote: [{ close: [7046.57, 7066.17] }] } };
assert.strictEqual(prevCloseFromBars(fri), 7046.57);
// session still running (today's partial bar) - same rule
assert.strictEqual(prevCloseFromBars({ ...fri, meta: { ...fri.meta, regularMarketTime: U(2026, 12, 11, 16, 0) } }), 7046.57);
// last bar is OLDER than the last trade day (today's bar missing): the last bar's close is the previous close
const gap = { ...fri, meta: { ...fri.meta, regularMarketTime: U(2026, 12, 14, 15, 0) } };
assert.strictEqual(prevCloseFromBars(gap), 7066.17);
// one bar only / no time / null closes -> unknown, caller keeps the old fields
assert.strictEqual(prevCloseFromBars({ meta: fri.meta, timestamp: [fri.timestamp[1]], indicators: { quote: [{ close: [7066.17] }] } }), null);
assert.strictEqual(prevCloseFromBars({ ...fri, meta: { gmtoffset: off } }), null);
assert.strictEqual(prevCloseFromBars({ ...fri, indicators: { quote: [{ close: [null, 7066.17] }] } }), null);
assert.strictEqual(prevCloseFromBars(null), null);
// Asia (gmtoffset +9h): Nikkei Monday session
const nk = { meta: { gmtoffset: 32400, regularMarketTime: U(2026, 12, 14, 6, 0) }, timestamp: [U(2026, 12, 11, 0), U(2026, 12, 14, 0)], indicators: { quote: [{ close: [57560, 58652] }] } };
assert.strictEqual(prevCloseFromBars(nk), 57560);
console.log('prevCloseFromBars OK');
