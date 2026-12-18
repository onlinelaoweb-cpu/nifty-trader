'use strict';
const assert = require('assert');
const { expectedLastTradingDate: e } = require('../src/api/historicalData');
const ist = (d, h, m) => new Date(`${d}T${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:00+05:30`);
assert.strictEqual(e(ist('2026-12-17', 15, 41)), '2026-12-16');   // Thu before 15:45: yesterday
assert.strictEqual(e(ist('2026-12-17', 15, 46)), '2026-12-17');   // Thu after 15:45: today
assert.strictEqual(e(ist('2026-12-17', 10, 0)),  '2026-12-16');   // mid-session: no partial candle
assert.strictEqual(e(ist('2026-12-18', 18, 30)), '2026-12-18');   // Fri evening
assert.strictEqual(e(ist('2026-12-19', 0, 33)),  '2026-12-18');   // Sat -> Fri
assert.strictEqual(e(ist('2026-12-20', 12, 0)),  '2026-12-18');   // Sun -> Fri
assert.strictEqual(e(ist('2026-12-21', 9, 0)),   '2026-12-18');   // Mon morning -> Fri
assert.strictEqual(e(ist('2026-12-21', 16, 0)),  '2026-12-21');   // Mon after close
console.log('histTopUpExpected OK');
