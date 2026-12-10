'use strict';
const assert = require('assert');
const { isSaneChainPremium } = require('../src/utils/signalReaders');
const PT = require('../public/js/paper-trade.js');

// entry-premium guard (9 Dec: CE 25950 at spot 25961 was tracked at Rs 2.85)
assert.strictEqual(isSaneChainPremium('CE', 25961, 25950, 2.85, 5), false, 'below intrinsic (11) must be rejected');
assert.strictEqual(isSaneChainPremium('CE', 25961, 25950, 228.45, 5), true, 'normal ITM quote ok');
assert.strictEqual(isSaneChainPremium('CE', 25961, 26250, 4.3, 5), true, 'OTM has no intrinsic, small price ok');
assert.strictEqual(isSaneChainPremium('PE', 25961, 26000, 30, 5), false, 'PE 39 intrinsic, price 30 rejected');
assert.strictEqual(isSaneChainPremium('PE', 25961, 26000, 41, 5), true);
assert.strictEqual(isSaneChainPremium('CE', 25961, 25950, 228, 200), false, 'stale chain (>3 min) rejected');
assert.strictEqual(isSaneChainPremium('CE', 25961, 25950, 228, null), true, 'unknown age allowed (as before)');
assert.strictEqual(isSaneChainPremium('CE', 25961, 25950, 0, 5), false);
assert.strictEqual(isSaneChainPremium('CE', 25961, 25950, undefined, 5), false);

// paper trade history glitch guard (9 Dec: Low -43,599 five minutes after buying 223.30)
const h = (...v) => v.map((m, i) => [i * 5000, m]);
let c = PT.histClean(h(89, 225, 226, 224, 228), 223.3);
assert.deepStrictEqual(c.map(q => q[1]), [225, 226, 224, 228], 'bad first sample dropped');
c = PT.histClean(h(225, 226, 89, 227, 228), 223.3);
assert.deepStrictEqual(c.map(q => q[1]), [225, 226, 227, 228], 'isolated spike in the middle dropped');
c = PT.histClean(h(225, 200, 150, 120, 100), 223.3);
assert.strictEqual(c.length, 5, 'a real, continuing fall is kept');
c = PT.histClean(h(130, 128, 126), 223.3);
assert.strictEqual(c.length, 3, 'real early move (next sample also far from entry) kept');
assert.deepStrictEqual(PT.histClean([], 1), []);
assert.deepStrictEqual(PT.histClean(null, 1), []);
const t = { side: 'BUY', entry: 223.3, qty: 325, opt: true };
const st1 = PT.histStats(t, h(89, 225, 226, 224, 228));
assert.ok(st1 && st1.worst > -20000, 'worst P&L no longer shows the glitch, got ' + (st1 && st1.worst));

// paper-trade fills: a premium below intrinsic (10 Dec: 25950 PE filled at 158.1 with spot ~25766) must not be used
const mk = (spot, rows) => ({ spot, expiry: '2026-12-15', rows });
const chainBad = mk(25766, [{ k: 25950, ce: 91, pe: 158.1 }, { k: 25750, ce: 175, pe: 146 }, { k: 26000, ce: 76, pe: 297 }]);
assert.strictEqual(PT.premFor(chainBad, 'PE', 25950, '2026-12-15'), null, 'PE below intrinsic -> no premium');
assert.strictEqual(PT.premFor(chainBad, 'PE', 25750, '2026-12-15'), 146, 'OTM PE fine');
assert.strictEqual(PT.premFor(chainBad, 'CE', 25750, '2026-12-15'), 175, 'ITM CE above intrinsic fine');
assert.strictEqual(PT.premFor(chainBad, 'PE', 26000, '2026-12-15'), 297, 'ITM PE above intrinsic fine');
assert.strictEqual(PT.premFor(mk(0, [{ k: 25950, ce: 1, pe: 158.1 }]), 'PE', 25950, ''), 158.1, 'no spot in chain: unchanged behaviour');
console.log('liveGuards OK');
