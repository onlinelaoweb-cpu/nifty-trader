'use strict';
// 1 Dec 2026 — OI buildup must not read a missing/zero strike side as "unwinding".
const assert = require('assert');
const { calcOIBuildup, interpretOIBuildup, _resetOIBuildupBaseline } = require('../src/api/nseData');

const rows = (spec) => spec.map(([strike, ce, pe]) => ({ strikePrice: strike, CE: { openInterest: ce }, PE: { openInterest: pe } }));
const origWarn = console.warn; console.warn = () => {};

// 1) first fetch = baseline only, zero deltas
_resetOIBuildupBaseline();
let r = calcOIBuildup(rows([[25900, 1000000, 2000000], [25950, 1500000, 1000000], [26000, 3000000, 1500000]]), 0.8);
assert.strictEqual(r.totalCEoiChange, 0);
assert.strictEqual(r.totalPEoiChange, 0);

// 2) normal cycle: real writing is counted
r = calcOIBuildup(rows([[25900, 1000000, 2100000], [25950, 1600000, 1000000], [26000, 3200000, 1500000]]), 0.8);
assert.strictEqual(r.totalCEoiChange, 300000);
assert.strictEqual(r.totalPEoiChange, 100000);

// 3) partial response: CE side of 26000 comes back 0 -> NOT -3.2M of "call unwinding"
r = calcOIBuildup(rows([[25900, 1000000, 2100000], [25950, 1600000, 1000000], [26000, 0, 1500000]]), 0.8);
assert.strictEqual(r.totalCEoiChange, 0, 'missing side must not count as unwinding');
assert.ok(interpretOIBuildup(r).signal !== 'BULL' || r.totalCEoiChange === 0);

// 4) next cycle recovers: baseline kept the last good value, so no fake +3.2M "call writing" either
r = calcOIBuildup(rows([[25900, 1000000, 2100000], [25950, 1600000, 1000000], [26000, 3250000, 1500000]]), 0.8);
assert.strictEqual(r.totalCEoiChange, 50000);

// 5) genuine unwinding (non-zero decrease) is still reported
r = calcOIBuildup(rows([[25900, 1000000, 2100000], [25950, 1600000, 1000000], [26000, 3000000, 1500000]]), 0.8);
assert.strictEqual(r.totalCEoiChange, -250000);

// 6) chain window jumps (almost no overlap) -> re-baseline, zero delta
r = calcOIBuildup(rows([[26500, 100, 100], [26550, 100, 100], [26600, 100, 100]]), 0.8);
assert.strictEqual(r.totalCEoiChange, 0);
assert.strictEqual(r.totalPEoiChange, 0);

// 7) label states the window
const lbl = interpretOIBuildup({ totalCEoiChange: 100000, totalPEoiChange: 0, pcrChange: 0, windowSec: 30 }).label;
assert.ok(lbl.includes('(last 30s)'), lbl);

// 8) wall strike delta is the strike's own, not the chain total
_resetOIBuildupBaseline();
calcOIBuildup(rows([[25900, 1000000, 2000000], [26000, 3000000, 1500000]]), 0.8);
r = calcOIBuildup(rows([[25900, 1100000, 2050000], [26000, 3400000, 1500000]]), 0.8);
assert.strictEqual(r.maxCEoiStrike, 26000);
assert.strictEqual(r.wallCEchange, 400000);      // 26000 only
assert.strictEqual(r.totalCEoiChange, 500000);   // whole chain
assert.strictEqual(r.maxPEoiStrike, 25900);
assert.strictEqual(r.wallPEchange, 50000);

console.warn = origWarn;
console.log('oiBuildupGuard.test.js OK');
