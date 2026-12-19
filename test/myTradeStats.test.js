'use strict';
// Synthetic numbers only: the owner's real trades must never be committed (the repo is public).
const assert = require('assert');
const S = require('../public/js/my-trade-stats.js');
const mk = (arr, start = 1) => arr.map((v, i) => ['2026-11-' + String(start + i).padStart(2, '0'), v]);

// too little data / junk input: no verdict, never throws
assert.strictEqual(S.analyze([]), null); assert.strictEqual(S.analyze(null), null); assert.strictEqual(S.analyze(mk([1, 2, 3, 4])), null);
assert.strictEqual(S.analyze(mk([1, 2, 3, 4]).concat([['2026-11-09', 'x'], ['2026-11-10', 5]])).n, 5);   // a junk row is dropped, the 5 good days remain

// a known series
const a = S.analyze(mk([100, 100, -50, -80, -20, 200, 300, -400, 50, 60, 70, -10]));
assert.strictEqual(a.n, 12);
assert.strictEqual(a.maxDD.value, -400); assert.strictEqual(a.maxDD.peakDate, '2026-11-07'); assert.strictEqual(a.maxDD.troughDate, '2026-11-08'); assert.strictEqual(a.maxDD.recoverDate, null);
assert.deepStrictEqual(a.current, { dd: -230, sincePeakDays: 5, atPeak: false });
assert.strictEqual(a.longestUnderwater.days, 5); assert.strictEqual(a.longestUnderwater.recovered, false);
assert.strictEqual(a.series[4][1], -150);                       // 5 Nov: 150 below the 2 Nov peak (200)
assert.strictEqual(a.series[5][1], 0);                          // 6 Nov: new peak, back to 0
// win / loss size
assert.strictEqual(a.size.wins, 7); assert.strictEqual(a.size.losses, 5);
assert.strictEqual(a.size.avgWin, 126); assert.strictEqual(a.size.avgLoss, 112);
assert.ok(Math.abs(a.size.breakEvenWinPct - (112.0 / (126 + 112) * 100)) < 0.6);   // avgLoss / (avgWin + avgLoss)
assert.strictEqual(a.size.above, true); assert.strictEqual(a.size.expectancy, 27);
// streaks
assert.strictEqual(a.streaks.longestWin, 3); assert.strictEqual(a.streaks.longestLoss, 3); assert.deepStrictEqual(a.streaks.current, { type: 'haar', len: 1 });
// the day after
assert.strictEqual(a.after.win.n, 7); assert.ok(a.after.win.thin); assert.strictEqual(a.after.bigWin, null);   // < 8 winning days: no "big win" bucket

// recovered drawdown + starting below zero
const b = S.analyze(mk([-100, -50, 30, 200, -20]));
assert.strictEqual(b.maxDD.value, -150); assert.strictEqual(b.maxDD.peakDate, null);   // peak = the start (0)
assert.strictEqual(b.maxDD.recoverDate, '2026-11-04'); assert.strictEqual(b.maxDD.days, 4);
assert.strictEqual(b.longestUnderwater.recovered, true);
const c = S.analyze(mk([10, 20, 30, 40, 50]));
assert.strictEqual(c.maxDD.value, 0); assert.ok(c.current.atPeak); assert.strictEqual(c.size.avgLoss, null); assert.strictEqual(c.size.breakEvenWinPct, null);   // no losing day: no break-even figure

// big-win bucket needs 8+ winning days and 4+ days at or above the 75th percentile
const big = S.analyze(mk(Array.from({ length: 32 }, (_, i) => (i % 2 === 0 ? 10 * (i / 2 + 1) : -5))));   // 16 wins of 10..160, each followed by a -5 day
assert.ok(big.after.bigWin && big.after.bigWin.n >= 4); assert.strictEqual(big.after.bigWin.winPct, 0);   // every big win is followed by a loss here
// unsorted input is sorted by date
assert.strictEqual(S.analyze(mk([1, 2, 3, 4, 5]).reverse()).series[0][0], '2026-11-01');
console.log('myTradeStats: ok');
