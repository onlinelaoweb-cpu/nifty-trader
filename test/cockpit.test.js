'use strict';
const assert = require('assert');
const { compute, html, MIRRORS } = require('../public/js/cockpit.js');
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('  ok -', name); };

const full = {
  nifty: 25000, lastClose: 24950, change: 50, changePct: 0.2, signal: 'BUY CALL', confidence: 70, vix: 14, pcr: 1.1, atmPcr: 1.2, pcrSignal: 'Bullish',
  rsi: 60, ema9: 2, ema21: 1, vwap: 24900, atmStrike: 25000, daysToExpiry: 2,
  mtf: { tf5m: { rsi: 55, vwap: 24950, ema9: 3, ema21: 2, adx: 22 }, tf15m: { rsi: 50, adx: 20 }, tf1h: { rsi: 65, adx: 30 } },
  adx: { adx: 25 }, adxGate: { floor: 20 },
  tradeQuality: { grade: 'A', sizeHint: 'Normal' }, marketHealth: { total: 70 }, noTrade: { active: false, reasons: [] },
  entryWindow: { label: 'Safe', safe: true }, dataHealth: { healthy: true },
  biasFlip: { live: true, bias: 'BULL', score: 3, factors: [1, 2] }, marketRegime: { label: 'R', detail: 'd', tags: ['RANGE'] },
  agreementSequence: { steps: [{ step: 'MTF', dir: 'BULL' }, { step: 'ORB', dir: 'BEAR' }], passed: false, failedAt: 'ORB' },
  contradictionScore: { bullWeight: 40, bearWeight: 20, diff: 20, result: 'BULLISH' }, earlyMom: { signal: 'BULL', strength: 2 }, maxPain: { strike: 24900 },
};

ok('empty / junk state never throws', () => {
  [undefined, null, {}, 5, 'x', { biasFlip: 5, adx: 'a', mtf: null, noTrade: { reasons: 'no' } }].forEach(s => compute(s, {}));
});
ok('closed market => MARKET BAND, ignores signal', () => {
  const c = compute(full, { closed: true });
  assert.strictEqual(c.decision.word, 'MARKET BAND');
});
ok('noTrade active => ABHI TRADE NAHI, skips ✅ reasons', () => {
  const c = compute(Object.assign({}, full, { noTrade: { active: true, reasons: ['✅ ok', 'ADX weak', 'Low VIX'] } }), {});
  assert.strictEqual(c.decision.word, 'ABHI TRADE NAHI');
  assert.deepStrictEqual(c.decision.why, ['ADX weak', 'Low VIX']);
});
ok('signal + grade A => SETUP READY; grade B => SETUP BANA; WAIT => WAIT', () => {
  assert.ok(/SETUP READY/.test(compute(full, {}).decision.word));
  assert.ok(/SETUP BANA/.test(compute(Object.assign({}, full, { tradeQuality: { grade: 'B' } }), {}).decision.word));
  assert.strictEqual(compute(Object.assign({}, full, { signal: 'WAIT' }), {}).decision.word, 'WAIT');
});
ok('closed + flat shows "aakhri close", not 0 pts', () => {
  const c = compute(Object.assign({}, full, { change: 0, changePct: 0 }), { closed: true });
  assert.strictEqual(c.tiles.find(t => t.id === 'price').sub, 'aakhri close');
});
ok('ADX gate: open above floor, closed below, waived opens', () => {
  const g = (adx, extra) => compute(Object.assign({}, full, { adx: { adx }, adxGate: Object.assign({ floor: 20 }, extra) }), {}).tiles.find(t => t.id === 'adx');
  assert.ok(/gate khula/.test(g(25).sub)); assert.ok(/gate band/.test(g(15).sub)); assert.ok(/gate khula/.test(g(15, { waived: true }).sub));
});
ok('levels use liveSR distance from price', () => {
  const t = compute(full, { sr: { res: { price: 25050 }, sup: { price: 24950 } } }).tiles.find(x => x.id === 'levels');
  assert.ok(t.rows[0][1].indexOf('+50') > 0); assert.ok(t.rows[1][1].indexOf('50') > 0);
});
ok('order flow tile only when numbers exist', () => {
  assert.ok(!compute(full, {}).tiles.some(t => t.id === 'of'));
  assert.ok(compute(full, { of: { title: 'BUYERS', bp: 60, sp: 40, delta: '+1K' } }).tiles.some(t => t.id === 'of'));
});
ok('html escapes hostile text and hides chosen tiles', () => {
  const bad = Object.assign({}, full, { marketRegime: { label: '<img src=x onerror=1>', detail: '"><script>', tags: [] } });
  const h = html(compute(bad, {}), ['rsi']);
  assert.ok(h.indexOf('<img') < 0 && h.indexOf('<script>') < 0);
  assert.ok(h.indexOf('data-tile="rsi"') < 0 && h.indexOf('data-tile="price"') > 0);
});
ok('dynamic levels tile: ladder, distances, live-vs-band hint, absent when unavailable', () => {
  const dl = { available: true, h1: 25040, h2: 25080, h3: 25120, l1: 24960, l2: 24920, l3: 24880, dayHigh: 25050, dayLow: 24950, atr: 80, noTradeZone: true };
  const t = compute(Object.assign({}, full, { dynamicLevels: dl }), {}).tiles.find(x => x.id === 'dyn');
  assert.ok(t); assert.strictEqual(t.rows[0][0], 'H3'); assert.ok(t.rows[0][1].indexOf('+120') > 0); assert.ok(t.rows[4][1].indexOf('−') > 0 || t.rows[4][1].indexOf('-') > 0);
  assert.ok(/range pocket/.test(t.sub));
  const up = compute(Object.assign({}, full, { nifty: 25060, dynamicLevels: dl }), {}).tiles.find(x => x.id === 'dyn');
  assert.ok(/H1 ke upar/.test(up.sub));
  assert.ok(!compute(Object.assign({}, full, { dynamicLevels: { available: false } }), {}).tiles.some(x => x.id === 'dyn'));
  assert.ok(!compute(Object.assign({}, full, { dynamicLevels: { available: true } }), {}).tiles.some(x => x.id === 'dyn'));
});
ok('extra tiles catalog is well-formed and only shown ones render', () => {
  const ids = MIRRORS.map(m => m.id);
  assert.strictEqual(new Set(ids).size, ids.length);
  MIRRORS.forEach(m => { assert.ok(m.title && m.icon && m.g); assert.ok(m.src || (m.child && m.up)); assert.ok(Array.isArray(m.jump) && m.jump.length === 2); });
  const c = compute(full, {});
  assert.ok(html(c, [], []).indexOf('cp-mirror') < 0);
  const h = html(c, [], ['m_pulse']);
  assert.ok(h.indexOf('data-tile="m_pulse"') > 0 && h.indexOf('data-tile="m_sr"') < 0);
});
ok('closed market: grade/health chips are dim, not red/green', () => {
  const c = compute(Object.assign({}, full, { tradeQuality: { grade: '-' }, marketHealth: { total: 30 } }), { closed: true });
  c.decision.chips.filter(x => /^(Grade|Health)/.test(x.t)).forEach(x => assert.strictEqual(x.tone, 'dim'));
  const live = compute(Object.assign({}, full, { marketHealth: { total: 30 } }), {});
  assert.strictEqual(live.decision.chips.find(x => /^Health/.test(x.t)).tone, 'dn');
});
console.log('cockpit: ' + n + ' passed');
