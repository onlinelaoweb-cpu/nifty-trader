'use strict';
// Synthetic data only (the owner's real trades must never be committed - repo is public).
const assert = require('assert');
const m = require('../src/utils/myTrade');
let pass = 0; const t = (n, f) => { try { f(); pass++; } catch (e) { console.error('FAIL', n, e.message); process.exitCode = 1; } };
const hdr = 'Symbol,Strike,Exp Date,Trade Time,Type,Qty,Price';
const csv = [hdr,
    'XYZ OPT 100CE,100,2026-01-08,2026-01-05 10:00:00,BUY,10,5',
    'XYZ OPT 100CE,100,2026-01-08,2026-01-05 10:05:00,SELL,10,7',
    'XYZ OPT 100CE,100,2026-01-08,2026-01-06 09:30:00,BUY,20,4',
    'XYZ OPT 100CE,100,2026-01-08,2026-01-06 09:40:00,SELL,10,3',
    'XYZ OPT 100CE,100,2026-01-08,2026-01-06 15:00:00,SELL,10,0'].join('\n');
t('csv fifo', () => {
    const r = m.processUpload(Buffer.from(csv));
    assert.strictEqual(r.summary.trades, 5); assert.strictEqual(r.summary.openQty, 0);
    const d5 = r.days.find(x => x[0] === '2026-01-05')[1], d6 = r.days.find(x => x[0] === '2026-01-06')[1];
    assert.strictEqual(d5, Math.round(20 - 70 * m.CHARGE_RATE));          // +2*10 less charge on 70 sell value
    assert.strictEqual(d6, Math.round(-10 - 30 * m.CHARGE_RATE - 10 * 4)); // -1*10, then expiry sell @0 loses 4*10
});
t('dd-mm-yyyy + reversed order + short', () => {
    const c = hdr + '\nA,1,x,06-01-2026 11:00:00,BUY,5,8\nA,1,x,06-01-2026 10:00:00,SELL,5,10';
    const r = m.processUpload(Buffer.from(c)); assert.strictEqual(r.summary.openQty, 0);
    assert.strictEqual(r.days[0][1], Math.round(10 - 50 * m.CHARGE_RATE));   // short 5@10 closed 5@8
});
t('rejects pdf / unknown columns / empty', () => {
    assert.throws(() => m.processUpload(Buffer.from('%PDF-1.4 ' + 'x'.repeat(40))), /PDF/);
    assert.throws(() => m.processUpload(Buffer.from('foo,bar\n1,2\n3,4 xxxxxxxxxxxxxxxx')), /columns/);
});
t('merge + months', () => {
    const d = m.mergeDaily([['2026-01-01', 5], ['2026-01-02', 7]], [['2026-01-02', -3], ['2026-02-01', 4]]);
    assert.deepStrictEqual(d, [['2026-01-01', 5], ['2026-01-02', -3], ['2026-02-01', 4]]);
    const mo = m.monthsFrom(d); assert.strictEqual(mo[0].net, 2); assert.strictEqual(mo[0].loss, 1); assert.strictEqual(mo[1].m, 'Feb');
});
t('stamp formats', () => {
    assert.strictEqual(m.parseStamp('15-Dec-2026 10:05'), '2026-12-15 10:05:00');
    assert.strictEqual(m.parseStamp('2026-12-15T10:05:01'), '2026-12-15 10:05:01');
    assert.strictEqual(m.parseStamp('15/12/2026'), '2026-12-15 00:00:00');
    assert.strictEqual(m.parseStamp('2026-12-16  09:23:52'), '2026-12-16 09:23:52');   // Stoxkart Excel: two spaces
    assert.strictEqual(m.parseStamp('16-12-2026   09:23'), '2026-12-16 09:23:00');
});
t('extra: lots, episodes, trades/day, merge', () => {
    const r = m.processUpload(Buffer.from(csv));
    assert.strictEqual(r.extra.lots.length, 3);                     // 10 closed @d5, 10 closed + 10 expired @d6
    assert.deepStrictEqual(r.extra.lots[0].slice(0, 3), ['2026-01-05', 10, 300]);   // closed date, entry hour, hold secs
    assert.strictEqual(r.extra.lots[0][4], 3);                      // 3 days to expiry
    assert.strictEqual(r.extra.eps.length, 2);                      // one contract x two days
    assert.deepStrictEqual(r.extra.ntr, [['2026-01-05', 2], ['2026-01-06', 3]]);
    const c2 = hdr + '\nXYZ OPT 100CE,100,2026-01-08,2026-01-06 10:00:00,BUY,5,1\nXYZ OPT 100CE,100,2026-01-08,2026-01-06 10:01:00,SELL,5,2';
    const mg = m.mergeStore({ days: r.days, extra: r.extra }, m.processUpload(Buffer.from(c2)));
    assert.strictEqual(mg.days.length, 2); assert.strictEqual(mg.extra.lots.length, 2);   // 6 Jan replaced, 5 Jan kept
    assert.strictEqual(mg.days[1][1], Math.round(5 - 10 * m.CHARGE_RATE));
});
console.log(pass + ' passed');
