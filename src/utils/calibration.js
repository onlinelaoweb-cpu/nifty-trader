'use strict';
/* Calibration report — READ-ONLY analysis (19 Dec 2026).
 * Question it answers: "does a higher confidence / a certain time slot / zone / VIX band actually do better?"
 * Input: closed Main-engine trades (signal_performance, source 'main') joined to the signal_log row of the same fire (for confidence).
 * It never changes a signal, a gate, a mute or a trade. aggregate() is pure; the server only feeds it rows.
 *
 * "Win" uses the same definition as the Track Record tab: target hit OR reached the +30% "book half" stage.
 * "Result %" is the real option-premium result (exit premium vs entry), clamped to +-100 so one bad tick cannot move an average.
 * Every bucket carries a Wilson 95% range and a `thin` flag (n < 20): with few trades a pretty percentage is mostly luck. */

const THIN_N = 20, Z = 1.96;
const num = (v) => (v !== null && v !== undefined && v !== '' && isFinite(Number(v)) ? Number(v) : null);

function wilson(wins, n) {
    if (!(n > 0) || wins < 0 || wins > n) return null;
    const p = wins / n, z2 = Z * Z, den = 1 + z2 / n;
    const c = (p + z2 / (2 * n)) / den, h = (Z * Math.sqrt(p * (1 - p) / n + z2 / (4 * n * n))) / den;
    return [Math.max(0, c - h), Math.min(1, c + h)];
}

const CONF_BUCKETS = [['<55', 0, 55], ['55-64', 55, 65], ['65-74', 65, 75], ['75-84', 75, 85], ['85+', 85, 1000]];
function confBucket(c) {
    const v = num(c); if (v === null) return null;
    for (const [label, lo, hi] of CONF_BUCKETS) if (v >= lo && v < hi) return label;
    return null;
}

// IST clock slot of an ISO / Date timestamp
const SLOTS = [['09:15-09:45', 9 * 60 + 15, 9 * 60 + 45], ['09:45-11:30', 9 * 60 + 45, 11 * 60 + 30], ['11:30-13:30', 11 * 60 + 30, 13 * 60 + 30], ['13:30-14:30', 13 * 60 + 30, 14 * 60 + 30], ['14:30-15:30', 14 * 60 + 30, 15 * 60 + 30]];
function timeSlot(ts) {
    const ms = ts instanceof Date ? ts.getTime() : Date.parse(ts);
    if (!isFinite(ms)) return null;
    const d = new Date(ms + 5.5 * 3600 * 1000), m = d.getUTCHours() * 60 + d.getUTCMinutes();
    for (const [label, lo, hi] of SLOTS) if (m >= lo && m < hi) return label;
    return 'baaki time';
}

function vixBucket(v) { const x = num(v); if (x === null || x <= 0) return null; return x < 13 ? 'VIX <13' : x < 16 ? 'VIX 13-16' : x < 20 ? 'VIX 16-20' : 'VIX 20+'; }

function isWin(r) { return r.target_hit === true || r.partial_win === true; }
function resultPct(r) {
    const e = num(r.entry), x = num(r.exit_premium);
    if (e === null || e <= 0 || x === null) return null;
    return Math.max(-100, Math.min(100, ((x - e) / e) * 100));
}

function stats(rows) {
    const n = rows.length;
    const wins = rows.filter(isWin).length, sl = rows.filter((r) => r.sl_hit === true).length;
    const res = rows.map(resultPct).filter((v) => v !== null);
    const avg = res.length ? res.reduce((a, b) => a + b, 0) / res.length : null;
    const w = wilson(wins, n);
    return {
        n, wins, winPct: n ? Math.round((wins / n) * 1000) / 10 : null, slPct: n ? Math.round((sl / n) * 1000) / 10 : null,
        resultN: res.length, avgResultPct: avg === null ? null : Math.round(avg * 10) / 10,
        winLo: w ? Math.round(w[0] * 100) : null, winHi: w ? Math.round(w[1] * 100) : null, thin: n < THIN_N,
    };
}

function group(rows, keyFn, order) {
    const m = new Map();
    rows.forEach((r) => { const k = keyFn(r); if (k === null || k === undefined) return; if (!m.has(k)) m.set(k, []); m.get(k).push(r); });
    const keys = order ? order.filter((k) => m.has(k)).concat([...m.keys()].filter((k) => !order.includes(k))) : [...m.keys()].sort();
    return keys.map((k) => ({ key: k, ...stats(m.get(k)) }));
}

// plain-language verdict on the confidence ladder; deliberately cautious
function confidenceVerdict(buckets) {
    const solid = buckets.filter((b) => b.n >= 15);
    if (solid.length < 2) return { code: 'few', text: 'Confidence ka faisla abhi nahi ho sakta: kisi bhi do bucket mein 15+ trades nahi hain. Data jama hone do.' };
    const lo = solid[0], hi = solid[solid.length - 1];
    const d = hi.winPct - lo.winPct;
    const sep = hi.winLo !== null && lo.winHi !== null && hi.winLo > lo.winHi;
    if (d >= 10 && sep) return { code: 'works', text: `Confidence kaam kar rahi hai: ${hi.key} ka win ${hi.winPct}% vs ${lo.key} ka ${lo.winPct}%, aur dono ke 95% range alag hain.` };
    if (d >= 10) return { code: 'maybe', text: `Upar wale bucket (${hi.key}) ka win ${hi.winPct}% vs ${lo.key} ka ${lo.winPct}% hai, par range mil rahe hain, yani abhi pakka nahi.` };
    if (d <= -5) {
        const sepInv = lo.winLo !== null && hi.winHi !== null && lo.winLo > hi.winHi;
        if (sepInv) return { code: 'inverted', text: `Ulta dikh raha hai: ${hi.key} ka win ${hi.winPct}% hai, ${lo.key} ke ${lo.winPct}% se kam, aur dono ke 95% range alag hain. Confidence number par bharosa mat karo, pehle iski wajah dhundo.` };
        return { code: 'noisy', text: `Ulta dikh raha hai (${hi.key}: ${hi.winPct}% vs ${lo.key}: ${lo.winPct}%), par 95% range mil rahe hain, yani ye sirf sanyog bhi ho sakta hai. Confidence se faida abhi saabit nahi, nuksan bhi nahi. Zyada trades jama hone do.` };
    }
    return { code: 'flat', text: `Confidence se win rate nahi badal raha (${lo.key}: ${lo.winPct}%, ${hi.key}: ${hi.winPct}%). Matlab number abhi trade chunne mein madad nahi karta.` };
}

function aggregate(rows) {
    rows = Array.isArray(rows) ? rows.filter((r) => r && r.ts) : [];
    const withConf = rows.filter((r) => confBucket(r.confidence) !== null);
    const byConfidence = group(rows, (r) => confBucket(r.confidence), CONF_BUCKETS.map((b) => b[0]));
    return {
        total: rows.length,
        confMatched: withConf.length,
        overall: stats(rows),
        byConfidence,
        byTime: group(rows, (r) => timeSlot(r.ts), SLOTS.map((s) => s[0]).concat(['baaki time'])),
        byWindow: group(rows, (r) => (r.entry_window ? String(r.entry_window) : null)),
        byZone: group(rows, (r) => (r.dyn_zone ? String(r.dyn_zone) : null)),
        byVix: group(rows, (r) => vixBucket(r.entry_vix), ['VIX <13', 'VIX 13-16', 'VIX 16-20', 'VIX 20+']),
        verdict: confidenceVerdict(byConfidence),
        thinBelow: THIN_N,
    };
}

module.exports = { aggregate, confBucket, timeSlot, vixBucket, wilson, stats, confidenceVerdict, THIN_N };
