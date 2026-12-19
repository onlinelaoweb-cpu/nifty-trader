'use strict';
const assert = require('assert');
const SS = require('../public/js/sar-saar');

const NOW = Date.parse('2026-12-21T05:12:00Z'); // Mon 21 Dec 10:42 IST
const live = (o) => Object.assign({ entryWindow: { status: 'open' }, nifty: 25812.4, change: 87.6, changePct: 0.34, signal: 'WAIT', confidence: 48,
  tradeQuality: { grade: 'C' }, noTrade: { active: false }, dynamicLevels: { available: true, atr: 9.2, noTradeZone: true }, dataHealth: { healthy: true, issues: [] },
  marketHealth: { total: 62, label: 'Theek' }, daysToExpiry: 3 }, o);

// live, paper with limit
let r = SS.compute(live(), NOW, { pnl: -1240, limit: 4000, openN: 1 });
assert.ok(r.show); assert.strictEqual(r.closed, false); assert.ok(/Mon 21\/12 · 10:42 IST/.test(r.when));
assert.deepStrictEqual(r.tiles.map(t => t.k), ['nifty', 'sig', 'paper', 'dl']);
assert.strictEqual(r.tiles[0].value, '25,812'); assert.ok(/\+88 · \+0\.34%/.test(r.tiles[0].sub)); assert.strictEqual(r.tiles[0].tone, 'up');
assert.strictEqual(r.tiles[1].value, 'WAIT'); assert.ok(/confidence 48% · grade C/.test(r.tiles[1].sub));
assert.ok(/-₹1,240/.test(r.tiles[2].value) && /31%/.test(r.tiles[2].sub) && r.tiles[2].tone === 'dn');
assert.strictEqual(r.tiles[3].value, 'H1–L1 ke andar'); assert.ok(/ATR 9 pts/.test(r.tiles[3].sub));
assert.ok(r.lines.some(l => /Data theek hai/.test(l.text)));
assert.ok(r.lines.some(l => /Range-pocket cap lag raha hai/.test(l.text) && l.tone === 'warn'));
assert.ok(r.lines.some(l => /Market health 62\/100 \(Theek\)\./.test(l.text)));
assert.ok(r.lines.some(l => /1 position khuli/.test(l.text)));
assert.ok(!r.lines.some(l => /Expiry/.test(l.text)));

// limit hit
r = SS.compute(live(), NOW, { pnl: -4100, limit: 4000, openN: 0 });
assert.ok(/LIMIT LAG CHUKA/.test(r.tiles[2].sub) && r.tiles[2].tone === 'dn');
// no limit / positive / no paper
r = SS.compute(live(), NOW, { pnl: 900, limit: null, openN: 0 });
assert.ok(/\+₹900/.test(r.tiles[2].value) && /limit set nahi/.test(r.tiles[2].sub) && r.tiles[2].tone === 'up');
r = SS.compute(live(), NOW, null); assert.strictEqual(r.tiles[2].value, '--');

// no-trade, buy signal, cap not applied, bad data, expiry kal
r = SS.compute(live({ noTrade: { active: true } }), NOW, null); assert.strictEqual(r.tiles[1].value, 'ABHI TRADE NAHI'); assert.strictEqual(r.tiles[1].tone, 'dn');
r = SS.compute(live({ signal: 'BUY CALL', confidence: 71.4 }), NOW, null); assert.strictEqual(r.tiles[1].tone, 'up'); assert.ok(/confidence 71%/.test(r.tiles[1].sub));
r = SS.compute(live({ dynamicLevels: { available: true, atr: 8, noTradeZone: false } }), NOW, null); assert.strictEqual(r.tiles[3].value, 'Edge / bahar'); assert.ok(r.lines.some(l => /cap nahi lag raha/.test(l.text)));
r = SS.compute(live({ dataHealth: { healthy: false, issues: ['Yahoo 429 backoff'] } }), NOW, null); assert.ok(r.lines.some(l => /Data mein dikkat: Yahoo 429 backoff/.test(l.text) && l.tone === 'warn'));
r = SS.compute(live({ dataHealth: { healthy: false, issues: [{ msg: 'stale candles' }] } }), NOW, null); assert.ok(r.lines.some(l => /stale candles/.test(l.text)));
r = SS.compute(live({ daysToExpiry: 0.8 }), NOW, null); assert.ok(r.lines.some(l => /Expiry kal hai/.test(l.text)));

// closed: no signal claims, no cap line, old-reading note
r = SS.compute(live({ entryWindow: { status: 'closed' }, signal: 'BUY CALL' }), NOW, null);
assert.ok(r.closed); assert.strictEqual(r.tiles[1].value, 'Band market'); assert.ok(/aakhri close/.test(r.tiles[0].sub));
assert.ok(!r.lines.some(l => /Range-pocket/.test(l.text))); assert.ok(r.lines.some(l => /purani reading/.test(l.text)));

// weekend: entryWindow still says 'trade' (clock only), but the page pill says not LIVE -> closed view, no fake 0.00% move
r = SS.compute(live({ change: 0, changePct: 0, noTrade: { active: true } }), NOW, null, true);
assert.ok(r.closed); assert.strictEqual(r.tiles[1].value, 'Band market'); assert.strictEqual(r.tiles[0].sub, 'aakhri close');
assert.ok(!r.lines.some(l => /Range-pocket/.test(l.text))); assert.ok(r.lines.some(l => /purani reading/.test(l.text)));
r = SS.compute(live({ change: 0, changePct: 0 }), NOW, null, false); assert.ok(!r.closed); assert.ok(/0 · 0\.00%/.test(r.tiles[0].sub));   // live and truly flat still shows it

// band market: a missing feed is expected (no option chain on a weekend), so it is an info line, not a warning
r = SS.compute(live({ dataHealth: { healthy: false, issues: ['PCR unavailable'] } }), NOW, null, true);
assert.ok(r.lines.some(l => /Market band hai: PCR unavailable/.test(l.text) && l.tone !== 'warn')); assert.ok(!r.lines.some(l => /Data mein dikkat/.test(l.text)));

// empty / junk state never throws and still renders tiles
[null, undefined, {}, { nifty: 'x', dynamicLevels: 5, dataHealth: 'bad', marketHealth: {} }].forEach(x => { const q = SS.compute(x, NOW, null); assert.ok(q.show && q.tiles.length === 4); });
assert.strictEqual(SS.compute({}, NOW, null).tiles[0].value, '--');

// render() with no DOM must not throw
SS.render(live());
console.log('sarSaar: ok');
