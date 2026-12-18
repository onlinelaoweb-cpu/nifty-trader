'use strict';
const assert = require('assert');
const { computeDynamicLevels, classifyDynamicLevels } = require('../src/api/dynamicLevels');
const mk = (n, base, step) => Array.from({ length: n }, (_, i) => ({ open: base + i * step, high: base + i * step + 4, low: base + i * step - 4, close: base + i * step + 1 }));
// multi-day buffer with a huge overnight gap candle vs. calm session candles
const multi = mk(20, 25600, 0.2); multi[10] = { open: 25600, high: 25760, low: 25600, close: 25755 };
const session = mk(20, 25755, 0.5);
const lv = computeDynamicLevels(multi, 25794.8, 25543.3, session);
assert(lv.available && lv.atr < 12, 'session ATR must exclude the overnight gap, got ' + lv.atr);
const old = computeDynamicLevels(multi, 25794.8, 25543.3);            // no session candles -> old multi-day behaviour
assert(old.atr > lv.atr, 'multi-day ATR is the inflated one');
// price at the day's high on a big range: edge, NOT a range pocket
const hi = classifyDynamicLevels(lv, 25792);
assert.strictEqual(hi.zone, 'EDGE_HIGH'); assert.strictEqual(hi.noTradeZone, false);
// price in the middle of the range: still a real pocket (cap stays)
const mid = classifyDynamicLevels(lv, 25670);
assert.strictEqual(mid.zone, 'INSIDE'); assert.strictEqual(mid.noTradeZone, true);
// price near the day's low
const lo = classifyDynamicLevels(lv, 25560);
assert.strictEqual(lo.zone, 'EDGE_LOW'); assert.strictEqual(lo.noTradeZone, false);
// tiny range (< 3x ATR) near the high stays a pocket
const tiny = computeDynamicLevels(multi, 25600.5, 25598, session);
assert.strictEqual(classifyDynamicLevels(tiny, 25600).noTradeZone, true);
// beyond H1 still classified as before
assert.strictEqual(classifyDynamicLevels(lv, lv.h1 + 1).zone, 'H1_H3');
console.log('dynamicLevelsEdge OK');
