const assert = require('assert');
const { summarize } = require('../src/utils/maxPainStudy');
const mk = (dir, spot, mp, pct) => ({ direction: dir, underlying: spot, realized_pct: pct, ctx: { oi: { maxPain: mp } } });
const st = summarize([mk('BULLISH', 25900, 25950, 10), mk('BEARISH', 25900, 25950, -20), mk('BULLISH', 25900, 25905, 5),
    mk('BEARISH', 25900, 26100, -10), { direction: 'BULLISH', underlying: 25900, realized_pct: 5, ctx: null }]);
assert.strictEqual(st.used, 4); assert.strictEqual(st.skipped, 1);
const g = Object.fromEntries(st.groups.map(x => [x.group, x]));
assert.strictEqual(g['TOWARD · 0-50 pts'].winPct, 100);
assert.strictEqual(g['AWAY · 0-50 pts'].avgPct, -20);
assert.ok(g['AT (≤10 pts)']); assert.ok(g['AWAY · 100+ pts']);
console.log('maxPainStudy ok');
