'use strict';
// Max Pain study — RESEARCH ONLY, read-only. Nothing here feeds signals, gates, alerts or the UI.
// Question: do Auto Journal paper trades that point TOWARD Max Pain (and are close to it) do better than ones pointing AWAY?
// Inputs: auto_journal_trades rows { direction, underlying, realized_pct, ctx:{oi:{maxPain}} } (CLOSED trades only).
const num = v => (v === null || v === undefined || v === '' ? NaN : Number(v));
const r1 = x => (Number.isFinite(x) ? Math.round(x * 10) / 10 : null);

function bucketOf(dist) { return dist <= 50 ? '0-50' : dist <= 100 ? '50-100' : '100+'; }

function summarize(rows) {
    const groups = {}; let used = 0, skipped = 0;
    for (const r of rows || []) {
        const ctx = typeof r.ctx === 'string' ? (() => { try { return JSON.parse(r.ctx); } catch (e) { return null; } })() : r.ctx;
        const mp = num(ctx && ctx.oi && ctx.oi.maxPain), spot = num(r.underlying), pct = num(r.realized_pct);
        const dir = String(r.direction || '').toUpperCase();
        if (!(mp > 0) || !(spot > 0) || !Number.isFinite(pct) || (dir !== 'BULLISH' && dir !== 'BEARISH')) { skipped++; continue; }
        used++;
        const dist = Math.abs(spot - mp);
        const side = dist <= 10 ? 'AT' : ((dir === 'BULLISH') === (mp > spot) ? 'TOWARD' : 'AWAY');
        const key = side === 'AT' ? 'AT (≤10 pts)' : side + ' · ' + bucketOf(dist) + ' pts';
        (groups[key] = groups[key] || []).push(pct);
    }
    const out = Object.keys(groups).sort().map(k => {
        const a = groups[k], w = a.filter(x => x > 0).length;
        return { group: k, n: a.length, winPct: r1(100 * w / a.length), avgPct: r1(a.reduce((s, x) => s + x, 0) / a.length) };
    });
    return { used, skipped, groups: out };
}

function formatText(st, days) {
    const L = [`MAX PAIN vs Auto Journal paper trades (last ${days} days, closed NIFTY live alerts)`,
        `Trades with Max Pain recorded: ${st.used} (skipped, no Max Pain/price: ${st.skipped})`, ''];
    if (!st.used) L.push('Abhi data nahi — Max Pain trade ke saath tab se save hota hai jab se ctx.oi bana; naye trades aane do.');
    for (const g of st.groups) L.push(`${g.group.padEnd(22)} n=${String(g.n).padStart(3)}  win ${g.winPct}%  avg ${g.avgPct}%`);
    L.push('', 'TOWARD = trade ki disha Max Pain ki taraf. AWAY = ulta. Har group mein 20-30 se kam trade ho to natija sirf indication hai.');
    return L.join('\n');
}
module.exports = { summarize, formatText };
