'use strict';
const assert = require('assert');
const { readFactors, createBiasTracker } = require('../src/utils/biasFlip');

const T0 = Date.UTC(2026, 9, 30, 5, 0, 0);            // any fixed ms
const min = n => n * 60000;
const bar = (delta, partial = false) => ({ label: 'x', delta, vol: 100000, partial });
const base = { dayKey: '2026-10-30', live: true, nifty: 22950, vwap: 22962, pcrTrend: 'FLAT', earlyMomSignal: 'NEUTRAL', oiSignal: 'NEUTRAL',
               mtfSignal: 'WAIT', engineSignal: 'WAIT', bosEvent: 'NONE', brahmastra: null, orderFlowBars: [bar(-21000), bar(0)] };

// ── readFactors ─────────────────────────────────────────────
let f = readFactors({ ...base, orderFlowBars: [bar(9000), bar(36000)] }, T0);
assert.strictEqual(f.orderFlow.side, 1);                                   // two buyer bars, net 45K
f = readFactors({ ...base, orderFlowBars: [bar(9000), bar(-2000)] }, T0);
assert.strictEqual(f.orderFlow.side, 0);                                   // mixed
f = readFactors({ ...base, orderFlowBars: [bar(-21000), bar(-16000), bar(99000, true)] }, T0);
assert.strictEqual(f.orderFlow.side, -1);                                  // the still-forming bar is ignored
f = readFactors({ ...base, orderFlowBars: [bar(1000), bar(2000)] }, T0);
assert.strictEqual(f.orderFlow.side, 0);                                   // tiny net -> neutral
assert.strictEqual(readFactors({ ...base, pcrTrend: 'RISING' }, T0).pcr.side, 1);
assert.strictEqual(readFactors({ ...base, pcrTrend: 'FALLING' }, T0).pcr.side, -1);
assert.strictEqual(readFactors({ ...base, oiSignal: 'BULL' }, T0).oiFlow.side, 1);
// 11 Dec: the OI row names what actually happened when the OI engine label says so
{
    const f = readFactors({ ...base, oiSignal: 'BULL', oiLabel: 'PE OI Δ+168K | CE OI Δ-62K (last 30s) — Call unwinding ✅' }, T0).oiFlow;
    assert.strictEqual(f.side, 1); assert.strictEqual(f.note, 'call unwinding (PE +168K · CE -62K)');
    const g = readFactors({ ...base, oiSignal: 'BEAR', oiLabel: 'PE OI Δ-90K | CE OI Δ+10K — Put unwinding ⚠️' }, T0).oiFlow;
    assert.strictEqual(g.note, 'put unwinding (PE -90K · CE +10K)');
    assert.strictEqual(readFactors({ ...base, oiSignal: 'BULL' }, T0).oiFlow.note, 'put writing / call unwinding', 'no label: old wording');
    assert.strictEqual(readFactors({ ...base, oiSignal: 'NEUTRAL', oiLabel: 'x — Low OI activity / mixed' }, T0).oiFlow.note, 'OI shaant');
}
assert.strictEqual(readFactors({ ...base, earlyMomSignal: 'BEAR' }, T0).earlyMom.side, -1);
assert.strictEqual(readFactors({ ...base, nifty: 23000, vwap: 22962 }, T0).vwap.side, 1);
assert.strictEqual(readFactors({ ...base, nifty: 22962, vwap: 22962 }, T0).vwap.side, 0);
assert.strictEqual(readFactors({ ...base, mtfSignal: 'BUY CALL' }, T0).mtfLead.side, 1);
assert.strictEqual(readFactors({ ...base, mtfSignal: 'BUY PUT' }, T0).mtfLead.side, -1);
assert.strictEqual(readFactors({ ...base, bosEvent: 'CHOCH_BULLISH' }, T0).structure.side, 1);
assert.strictEqual(readFactors({ ...base, bosEvent: 'BOS_BEARISH' }, T0).structure.side, -1);
assert.strictEqual(readFactors({ ...base, brahmastra: { direction: 'BULLISH', atMs: T0 - min(20) } }, T0).brahmastra.side, 1);
assert.strictEqual(readFactors({ ...base, brahmastra: { direction: 'BULLISH', atMs: T0 - min(90) } }, T0).brahmastra.side, 0);  // stale
// garbage in -> neutral, never throws
f = readFactors({}, T0);
assert.ok(Object.values(f).every(x => x.side === 0));

// ── tracker: put bias -> bullish flip (the 30 Oct morning story) ──
const tr = createBiasTracker();
const bearInp = { ...base, nifty: 22930, pcrTrend: 'FALLING', oiSignal: 'BEAR', earlyMomSignal: 'BEAR', mtfSignal: 'BUY PUT', engineSignal: 'BUY PUT',
                  brahmastra: { direction: 'BEARISH', atMs: T0 }, orderFlowBars: [bar(-21000), bar(-16000)] };
let r = tr.update(bearInp, T0);                          // first look: pending (debounce)
assert.strictEqual(r.bias, 'NEUTRAL');
r = tr.update(bearInp, T0 + 20000);                      // second look: confirmed
assert.strictEqual(r.bias, 'BEAR');
assert.strictEqual(r.events[0].kind, 'TURN');
assert.strictEqual(r.flash.side, 'BEAR');
assert.strictEqual(r.flash.level, 'flip');

// early signs of the turn: order flow + pcr + OI turn bullish, bias is still BEAR (score still <= -1) -> early warning
const turning = { ...bearInp, pcrTrend: 'RISING', oiSignal: 'BULL', orderFlowBars: [bar(9000), bar(36000)] };
r = tr.update(turning, T0 + min(10));
assert.strictEqual(r.bias, 'BEAR');                      // score: -(earlyMom,mtf,engine,brah) +(orderflow,pcr,oi) = -1 -> still bear
assert.ok(r.early && r.early.toward === 'BULL' && r.early.count >= 2);

// confirmation arrives: structure + brahmastra bullish, VWAP reclaimed, engine call
const bull = { ...turning, nifty: 23000, earlyMomSignal: 'BULL', mtfSignal: 'BUY CALL', engineSignal: 'BUY CALL', bosEvent: 'CHOCH_BULLISH',
               brahmastra: { direction: 'BULLISH', atMs: T0 + min(15) } };
r = tr.update(bull, T0 + min(15));
assert.strictEqual(r.bias, 'BEAR');                      // one look is not enough (debounce)
r = tr.update(bull, T0 + min(15) + 20000);
assert.strictEqual(r.bias, 'BULL');
assert.strictEqual(r.events[0].kind, 'FLIP');
assert.strictEqual(r.events[0].from, 'BEAR');
assert.strictEqual(r.flash.side, 'BULL');
assert.ok(r.flash.untilMs - (T0 + min(15) + 20000) === 5 * 60 * 1000);
assert.ok(r.events[0].why.includes('Order Flow'));

// flash expires, steady state remains
r = tr.update(bull, T0 + min(15) + 20000 + min(6));
assert.strictEqual(r.bias, 'BULL');
assert.strictEqual(r.flash, null);

// hysteresis: a single bearish factor does not drop bull bias
r = tr.update({ ...bull, pcrTrend: 'FALLING' }, T0 + min(30));
r = tr.update({ ...bull, pcrTrend: 'FALLING' }, T0 + min(30) + 20000);
assert.strictEqual(r.bias, 'BULL');

// market closed: no flip events are created, state keeps
const n1 = r.events.length;
r = tr.update({ ...base, live: false }, T0 + min(40));
assert.strictEqual(r.live, false);
assert.strictEqual(r.events.length, n1);
assert.strictEqual(r.flash, null);

// new day resets
r = tr.update({ ...base, dayKey: '2026-11-02' }, T0 + 3 * 86400000);
assert.strictEqual(r.bias, 'NEUTRAL');
assert.strictEqual(r.events.length, 0);

// factor "since" times only move when the side changes
const t2 = createBiasTracker();
let a = t2.update({ ...base, pcrTrend: 'RISING' }, T0);
let b = t2.update({ ...base, pcrTrend: 'RISING' }, T0 + 60000);
assert.strictEqual(a.factors.find(x => x.key === 'pcr').sinceMs, b.factors.find(x => x.key === 'pcr').sinceMs);
b = t2.update({ ...base, pcrTrend: 'FALLING' }, T0 + 120000);
assert.strictEqual(b.factors.find(x => x.key === 'pcr').sinceMs, T0 + 120000);

console.log('biasFlip tests passed');

// 2 Nov — factors stay frozen after the close
{
    const { createBiasTracker } = require('../src/utils/biasFlip');
    const t = createBiasTracker(), T0 = Date.parse('2026-11-02T09:00:00Z');
    const base = { dayKey: '2026-11-02', nifty: 23440, vwap: 23300, pcrTrend: null, earlyMomSignal: null, oiSignal: null, mtfSignal: null, engineSignal: 'WAIT', orderFlowBars: [] };
    const live = t.update({ ...base, live: true }, T0);
    const post = t.update({ ...base, vwap: 23500, live: false }, T0 + 3600000);   // VWAP "moves" after close
    const v = x => x.factors.find(f => f.key === 'vwap');
    if (v(live).side !== 1 || v(post).side !== 1 || v(post).sinceMs !== v(live).sinceMs) throw new Error('post-close factor not frozen');
    console.log('biasFlip freeze ok');
}{ // 2 Dec: closed-market first update after the day reset must not stamp a "since" time (was 00:00 PUT for VWAP)
  const bf = require('../src/utils/biasFlip.js'); const t = bf.createBiasTracker(); const T = Date.UTC(2026, 11, 1, 18, 30);   // 00:00 IST 2 Dec
  const closed = t.update({ dayKey: '2026-12-02', live: false, nifty: 25890, vwap: 25950 }, T);
  const vw = (closed.factors || closed.list || []).find(f => f.key === 'vwap');
  require('assert').ok(vw && vw.side === -1 && vw.sinceMs === null, 'closed: side kept, no since');
  const live = t.update({ dayKey: '2026-12-02', live: true, nifty: 25690, vwap: 25730 }, T + 9.3 * 3600000);
  const vw2 = (live.factors || live.list || []).find(f => f.key === 'vwap');
  require('assert').ok(vw2.sinceMs === T + 9.3 * 3600000, 'first live reading stamps since'); console.log('biasFlip since ok'); }

// 4 Dec: completedBars — a 15-min bar is finished only after its clock time is over
{
    const { completedBars } = require('../src/utils/biasFlip');
    const bars = [{ label: '11:45', minutes: 15, delta: -10 }, { label: '12:00', minutes: 15, delta: -42 }, { label: '12:15', minutes: 6, delta: 5 }];
    const at1214 = completedBars(bars, 12 * 60 + 14).map(b => b.partial);
    const at1215 = completedBars(bars, 12 * 60 + 15).map(b => b.partial);
    if (JSON.stringify(at1214) !== '[false,true,true]') throw new Error('12:14 -> 12:00 bar must still be partial: ' + at1214);
    if (JSON.stringify(at1215) !== '[false,false,true]') throw new Error('12:15 -> 12:00 bar complete, 12:15 bar partial: ' + at1215);
    const gap = completedBars([{ label: '10:00', minutes: 14, delta: 1 }], 10 * 60 + 20)[0];
    if (gap.partial) throw new Error('bar that missed 1 quiet minute must count once over');
    const thin = completedBars([{ label: '10:00', minutes: 4, delta: 1 }], 10 * 60 + 20)[0];
    if (!thin.partial) throw new Error('bar with <10 minutes of data stays partial');
    if (completedBars(null, 0).length !== 0) throw new Error('non-array safe');
    console.log('completedBars ok');
}

// 12 Dec: Order Book factor (best-5 bid share, from Angel or the Sahi/Fyers fallback)
{
    const f = p => readFactors({ ...base, bookBidPct: p }, T0).orderBook;
    assert.strictEqual(f(62).side, 1);   assert.strictEqual(f(62).note, 'bid 62% / ask 38%');
    assert.strictEqual(f(58).side, 1);   assert.strictEqual(f(42).side, -1);
    assert.strictEqual(f(36).side, -1);  assert.strictEqual(f(36).note, 'bid 36% / ask 64%');
    assert.strictEqual(f(50).side, 0);   assert.strictEqual(f(57.9).side, 0);
    assert.strictEqual(f(null).side, 0); assert.strictEqual(f(null).note, 'book abhi nahi');
    assert.strictEqual(readFactors(base, T0).orderBook.side, 0, 'no input = no vote');
    const out = createBiasTracker().update({ ...base, bookBidPct: 70 }, T0);
    assert.strictEqual(out.factors.length, 10);
    const ob = out.factors.find(x => x.key === 'orderBook');
    assert.ok(ob && ob.group === 'early' && ob.side === 1);
    console.log('orderBook factor ok');
}

// 14 Dec: a thin book (wide futures spread) casts no Order Book vote
{
    const f = (p, sp) => readFactors({ ...base, bookBidPct: p, bookSpread: sp }, T0).orderBook;
    assert.strictEqual(f(70, 8.5).side, 0); assert.ok(/patla/.test(f(70, 8.5).note));
    assert.strictEqual(f(70, 0.5).side, 1); assert.strictEqual(f(30, 3).side, -1, 'spread exactly 3 still votes');
    assert.strictEqual(f(70, null).side, 1, 'unknown spread keeps the old behaviour');
    console.log('thin book ok');
}
