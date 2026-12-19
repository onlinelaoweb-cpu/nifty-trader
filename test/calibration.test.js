'use strict';
const assert = require('assert');
const C = require('../src/utils/calibration');

// buckets / slots / vix
assert.strictEqual(C.confBucket(54.9), '<55'); assert.strictEqual(C.confBucket(55), '55-64'); assert.strictEqual(C.confBucket(74), '65-74'); assert.strictEqual(C.confBucket(85), '85+');
assert.strictEqual(C.confBucket(null), null); assert.strictEqual(C.confBucket('x'), null);
assert.strictEqual(C.timeSlot('2026-12-18T03:50:00Z'), '09:15-09:45');   // 09:20 IST
assert.strictEqual(C.timeSlot('2026-12-18T04:15:00Z'), '09:45-11:30');   // 09:45 IST
assert.strictEqual(C.timeSlot('2026-12-18T07:00:00Z'), '11:30-13:30');   // 12:30 IST
assert.strictEqual(C.timeSlot('2026-12-18T08:30:00Z'), '13:30-14:30');   // 14:00 IST
assert.strictEqual(C.timeSlot('2026-12-18T09:00:00Z'), '14:30-15:30');   // 14:30 IST
assert.strictEqual(C.timeSlot('2026-12-18T11:00:00Z'), 'baaki time');    // 16:30 IST
assert.strictEqual(C.timeSlot('garbage'), null);
assert.strictEqual(C.vixBucket(12.9), 'VIX <13'); assert.strictEqual(C.vixBucket(16), 'VIX 16-20'); assert.strictEqual(C.vixBucket(0), null);

// wilson sanity: 12/20 -> roughly 39-78%
const w = C.wilson(12, 20); assert.ok(w[0] > 0.38 && w[0] < 0.40 && w[1] > 0.77 && w[1] < 0.79);
assert.strictEqual(C.wilson(5, 0), null);

// stats: win = target OR partial; result % clamped; thin flag
const t = (o) => Object.assign({ ts: '2026-12-18T04:30:00Z', signal: 'BUY CALL', target_hit: false, sl_hit: false, partial_win: false, entry: 100, exit_premium: 100, dyn_zone: 'INSIDE', entry_vix: 14, confidence: 60 }, o);
let s = C.stats([t({ target_hit: true, exit_premium: 150 }), t({ partial_win: true, exit_premium: 120 }), t({ sl_hit: true, exit_premium: 70 }), t({ exit_premium: 9999 })]);
assert.strictEqual(s.n, 4); assert.strictEqual(s.wins, 2); assert.strictEqual(s.winPct, 50); assert.strictEqual(s.slPct, 25); assert.ok(s.thin);
assert.strictEqual(s.avgResultPct, Math.round(((50 + 20 - 30 + 100) / 4) * 10) / 10);   // 9999 -> clamped to +100
s = C.stats([t({ exit_premium: null })]); assert.strictEqual(s.resultN, 0); assert.strictEqual(s.avgResultPct, null);

// verdicts
const mk = (rows) => rows.flatMap(([conf, n, wins]) => Array.from({ length: n }, (_, i) => t({ confidence: conf, target_hit: i < wins })));
let a = C.aggregate(mk([[50, 40, 12], [90, 40, 30]]));
assert.strictEqual(a.verdict.code, 'works'); assert.strictEqual(a.total, 80); assert.strictEqual(a.confMatched, 80);
assert.deepStrictEqual(a.byConfidence.map((b) => b.key), ['<55', '85+']);
a = C.aggregate(mk([[50, 40, 20], [90, 40, 22]])); assert.strictEqual(a.verdict.code, 'flat');
a = C.aggregate(mk([[50, 60, 42], [90, 60, 18]])); assert.strictEqual(a.verdict.code, 'inverted');   // 70% vs 30%, ranges apart
a = C.aggregate(mk([[60, 17, 5], [70, 32, 2]])); assert.strictEqual(a.verdict.code, 'noisy'); assert.ok(/sanyog/.test(a.verdict.text));   // the 19 Dec live case: 29% (n=17) vs 6% (n=32), ranges overlap
a = C.aggregate(mk([[50, 16, 5], [90, 16, 9]])); assert.strictEqual(a.verdict.code, 'maybe');   // +25 pts but ranges overlap at n=16
a = C.aggregate(mk([[50, 10, 3], [90, 40, 30]])); assert.strictEqual(a.verdict.code, 'few');    // <55 bucket too thin to judge
assert.ok(a.byConfidence[0].thin && !a.byConfidence[1].thin);

// grouping by time / zone / vix; unknown confidence stays in other groups but not in confidence buckets
a = C.aggregate([t({ ts: '2026-12-18T03:50:00Z', dyn_zone: 'ABOVE_H3', entry_vix: 12, confidence: null }), t({ ts: '2026-12-18T07:00:00Z', dyn_zone: 'INSIDE', entry_vix: 21 })]);
assert.strictEqual(a.confMatched, 1); assert.deepStrictEqual(a.byTime.map((b) => b.key), ['09:15-09:45', '11:30-13:30']);
assert.deepStrictEqual(a.byZone.map((b) => b.key), ['ABOVE_H3', 'INSIDE']); assert.deepStrictEqual(a.byVix.map((b) => b.key), ['VIX <13', 'VIX 20+']);

// entry window grouping (label as stored in signal_log.entry_window)
a = C.aggregate([t({ entry_window: 'Theta Zone (14:30–15:30)' }), t({ entry_window: 'Theta Zone (14:30–15:30)', target_hit: true }), t({ entry_window: 'Safe Entry (10:00–14:00)' }), t({ entry_window: null })]);
assert.deepStrictEqual(a.byWindow.map((b) => [b.key, b.n]), [['Safe Entry (10:00–14:00)', 1], ['Theta Zone (14:30–15:30)', 2]]);

// empty / junk input never throws
[null, undefined, [], [null, {}], 'x'].forEach((x) => { const q = C.aggregate(x); assert.strictEqual(q.total, 0); assert.strictEqual(q.verdict.code, 'few'); });
console.log('calibration: ok');
