'use strict';
const assert = require('assert');
const P = require('../public/js/paper-trade');
const chain = (ce, pe) => ({ spot: 25000, lot: 65, expiry: '2026-12-31', rows: [{ k: 25000, ce, pe }] });
const T0 = Date.UTC(2026, 11, 21, 4, 0, 0);             // Mon 21 Dec 09:30 IST
const DAY = 24 * 3600 * 1000;
const buy = (st, ch, opt, now, extra) => P.openOption(st, Object.assign({ opt, strike: 25000, chain: ch, lots: 1, now }, extra || {}));

// setDayLimit validation
let st = P.blank();
assert.strictEqual(P.setDayLimit(st, '100').ok, false);
assert.strictEqual(P.setDayLimit(st, '5000').ok, true); assert.strictEqual(st.dayLimit, 5000);
assert.strictEqual(P.setDayLimit(st, '').off, true); assert.strictEqual(st.dayLimit, null);

// no limit set -> never blocks
assert.strictEqual(buy(st, chain(100, 100), 'CE', T0).ok, true);

// limit hit by a closed loss today blocks new orders (BUY and SELL), not before
st = P.blank(); P.setDayLimit(st, 3000);
assert.strictEqual(buy(st, chain(100, 100), 'CE', T0).ok, true);                  // fills 100.5
P.onTick(st, { nifty: 25000, chain: chain(100, 100) }, T0 + 1000);
P.squareOffAll(st, { nifty: 25000, chain: chain(50, 100) }, T0 + 2000, 'test');   // ~ -50 x 65 = about -3300 with costs
assert(P.dayPnl(st, { nifty: 25000, chain: chain(50, 100) }, T0 + 3000) < -3000);
let r = buy(st, chain(100, 100), 'CE', T0 + 4000); assert.strictEqual(r.ok, false); assert(/loss limit/.test(r.error));
r = P.openOption(st, { opt: 'PE', strike: 25000, chain: chain(100, 100), lots: 1, side: 'SELL', spot: 25000, now: T0 + 4000 }); assert.strictEqual(r.ok, false);
// next IST day -> fresh start
assert.strictEqual(buy(st, chain(100, 100), 'CE', T0 + DAY).ok, true);

// unrealised loss counts too
st = P.blank(); P.setDayLimit(st, 1000);
assert.strictEqual(buy(st, chain(100, 100), 'CE', T0).ok, true);
assert(P.limitHit(st, { nifty: 25000, chain: chain(80, 100) }, T0 + 1000), 'open loss ~ -1300 hits a 1000 limit');
assert.strictEqual(P.limitHit(st, { nifty: 25000, chain: chain(99, 100) }, T0 + 1000), null);

// averaging warning: only for BUY of the same side while an open BUY is >= 3% down
st = P.blank();
assert.strictEqual(buy(st, chain(120, 110), 'CE', T0).ok, true);                  // entry 120.5
r = buy(st, chain(118, 110), 'CE', T0 + 1000); assert.strictEqual(r.ok, true, 'only ~2% down: no warning');
st = P.blank(); buy(st, chain(120, 110), 'CE', T0);
r = buy(st, chain(110, 110), 'CE', T0 + 1000); assert.strictEqual(r.ok, false); assert.strictEqual(r.needConfirm, true); assert(/averaging/.test(r.warn));
assert.strictEqual(st.open.length, 1, 'nothing opened while waiting for confirmation');
r = buy(st, chain(110, 110), 'CE', T0 + 1000, { confirmAveraging: true }); assert.strictEqual(r.ok, true);
st = P.blank(); buy(st, chain(120, 110), 'CE', T0);
assert.strictEqual(buy(st, chain(110, 110), 'PE', T0 + 1000).ok, true, 'other side is not averaging');
assert.strictEqual(P.openOption(st, { opt: 'CE', strike: 25000, chain: chain(110, 110), lots: 1, side: 'SELL', spot: 25000, now: T0 + 1000 }).needConfirm, undefined, 'SELL is not averaging');

// a pending order that would fill after the limit is hit is cancelled with the limit message
st = P.blank(); P.setDayLimit(st, 1000);
assert.strictEqual(P.openOption(st, { opt: 'PE', strike: 25000, chain: chain(100, 90), lots: 1, type: 'LIMIT', price: 80, now: T0 }).pending, true);
buy(st, chain(100, 100), 'CE', T0 + 500);
P.processPending(st, { nifty: 25000, chain: chain(70, 80) }, T0 + 1000);          // CE open at -30/lot => limit hit; PE limit 80 reached
assert.strictEqual(st.pending.length, 0); assert(/loss limit/.test(st.log[0].text));
console.log('paperLossLimit OK');
