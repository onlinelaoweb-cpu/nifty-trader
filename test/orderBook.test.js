const assert = require('assert');
const { parseSnapQuote, bookStep, bookCard } = require('../src/utils/tickFlowLab');
// build a 379-byte SnapQuote packet with 5 bids (flag 1) and 5 asks (flag 0)
function pkt(bids, asks) {
  const b = Buffer.alloc(379); b.writeUInt8(3, 0); b.writeUInt8(2, 1); b.write('12345', 2); b.writeUInt32LE(2591780, 43);
  const put = (i, flag, qty, price) => { const o = 147 + i * 20; b.writeInt16LE(flag, o); b.writeBigInt64LE(BigInt(qty), o + 2); b.writeBigInt64LE(BigInt(Math.round(price * 100)), o + 10); };
  bids.forEach((q, i) => put(i, 1, q, 25990 - i * 0.05)); asks.forEach((q, i) => put(5 + i, 0, q, 25990.5 + i * 0.05));
  return b;
}
let t = parseSnapQuote(pkt([100, 200, 300, 400, 500], [50, 50, 50, 50, 50]));
assert.strictEqual(t.bidQty5, 1500); assert.strictEqual(t.askQty5, 250); assert.strictEqual(t.bid, 25990); assert.strictEqual(t.ask, 25990.5);
// packets without depth leave the book untouched
assert.strictEqual(bookStep(null, { bidQty5: 0, askQty5: 0 }, 1000), null);
let b = bookStep(null, t, 1000);
assert.ok(Math.abs(b.imb - (1250 / 1750)) < 1e-9); assert.strictEqual(b.spread, 0.5);
let c = bookCard(b, 1000); assert.strictEqual(c.bidPct, 86); assert.strictEqual(c.askPct, 14);
// smoothing: one opposite packet 1s later barely moves the average
const t2 = parseSnapQuote(pkt([50, 50, 50, 50, 50], [500, 500, 500, 500, 500]));
const b2 = bookStep(b, t2, 2000); assert.ok(b2.ema > 0.5 && b2.ema < b.ema); assert.ok(b2.imb < 0);
// stale book is hidden
assert.strictEqual(bookCard(b2, 2000 + 31000), null); assert.ok(bookCard(b2, 2000 + 29000));
// balanced book
const t3 = parseSnapQuote(pkt([100, 100, 100, 100, 100], [100, 100, 100, 100, 100]));
assert.strictEqual(bookCard(bookStep(null, t3, 5), 5).bidPct, 50);
console.log('orderBook OK');
