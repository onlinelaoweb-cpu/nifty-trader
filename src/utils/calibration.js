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


// ── 19 Dec (2nd round) — "same bet counted many times" and "direction right, premium not" diagnosis (READ-ONLY) ──
const BET_GAP_MIN = 90;
// signal_performance.trade_date is a SQL DATE: node-postgres hands it over as a JS Date at LOCAL midnight (or a string in tests)
const dateStr = (v) => {
    if (v instanceof Date) return isFinite(v.getTime()) ? `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}-${String(v.getDate()).padStart(2, '0')}` : null;
    return v ? String(v).slice(0, 10) : null;
};
const istDay = (ts) => { const ms = ts instanceof Date ? ts.getTime() : Date.parse(ts); return isFinite(ms) ? new Date(ms + 5.5 * 3600 * 1000).toISOString().slice(0, 10) : null; };

// One bet = same IST day + same side + same strike, fired again within BET_GAP_MIN of the previous one.
// The FIRST trade of each cluster stands for the bet (that is the one a person could actually have taken).
function independentBets(rows) {
    const by = new Map();
    for (const r of rows) {
        const strike = num(r.strike), day = istDay(r.ts);
        const k = day && strike !== null && strike > 0 ? `${day}|${r.signal}|${strike}` : `solo|${r.id !== undefined ? r.id : r.ts}|${r.signal}`;
        if (!by.has(k)) by.set(k, []);
        by.get(k).push(r);
    }
    const reps = [];
    for (const list of by.values()) {
        list.sort((a, b) => Date.parse(a.ts) - Date.parse(b.ts));
        let last = null;
        for (const r of list) {
            const t = Date.parse(r.ts);
            if (last === null || !(t - last <= BET_GAP_MIN * 60000)) reps.push(r);
            last = t;
        }
    }
    return reps;
}

// Why did a non-winning trade not pay? Uses the best/worst premium the trade ever reached (max_gain_pct / max_adverse_pct).
function outcomeKind(r) {
    if (isWin(r)) return 'Jeet (target ya +30% tak gaya)';
    const mfe = num(r.max_gain_pct), res = resultPct(r);
    if (mfe === null) return null;
    if (r.sl_hit === true) return mfe >= 10 ? 'Pehle thoda chala (+10% se upar), phir SL' : 'Seedha ulta: SL, kabhi +10% bhi nahi gaya';
    if (mfe >= 15) return 'Faayda dikha (+15% se upar) par wapas gaya / kam mila';
    if (res !== null && res > 3) return 'Chala nahi zyada, chhota plus';
    return 'Chala hi nahi: time-out (theta khaa gaya)';
}
const KINDS = ['Jeet (target ya +30% tak gaya)', 'Faayda dikha (+15% se upar) par wapas gaya / kam mila', 'Pehle thoda chala (+10% se upar), phir SL', 'Seedha ulta: SL, kabhi +10% bhi nahi gaya', 'Chala hi nahi: time-out (theta khaa gaya)', 'Chala nahi zyada, chhota plus'];

function kindStats(rows) {
    const used = rows.filter((r) => outcomeKind(r) !== null), n = used.length;
    const m = new Map(); used.forEach((r) => { const k = outcomeKind(r); if (!m.has(k)) m.set(k, []); m.get(k).push(r); });
    const mfe = used.map((r) => num(r.max_gain_pct)).filter((v) => v !== null), mae = used.map((r) => num(r.max_adverse_pct)).filter((v) => v !== null);
    const avg = (a) => (a.length ? Math.round((a.reduce((x, y) => x + y, 0) / a.length) * 10) / 10 : null);
    return {
        n, avgBestPct: avg(mfe), avgWorstPct: avg(mae),
        kinds: KINDS.filter((k) => m.has(k)).map((k) => { const g = m.get(k), res = g.map(resultPct).filter((v) => v !== null); return { key: k, n: g.length, share: n ? Math.round((g.length / n) * 100) : null, avgResultPct: avg(res) }; }),
    };
}

// Weekly expiry is Tuesday; trading holidays are ignored, so this is approximate.
function dteBucket(r) {
    const d = dateStr(r.trade_date) || istDay(r.ts); if (!d) return null;
    const dow = new Date(d + 'T00:00:00Z').getUTCDay(), dte = (2 - dow + 7) % 7;
    return dte <= 1 ? 'Expiry din ya ek din pehle (0-1)' : dte <= 3 ? 'Expiry se 2-3 din pehle' : 'Expiry se 4-6 din pehle';
}
const DTE_ORDER = ['Expiry din ya ek din pehle (0-1)', 'Expiry se 2-3 din pehle', 'Expiry se 4-6 din pehle'];
function carryBucket(r) {
    const a = dateStr(r.trade_date) || istDay(r.ts), b = r.closed_at ? istDay(r.closed_at) : null;
    if (!a || !b) return null;
    return a === b ? 'Usi din band hui' : 'Raat ko carry hui (agle din band)';
}
// Strike distance from spot at fire time: positive = out of the money
function strikeBucket(r) {
    const strike = num(r.strike), spot = num(r.spot), isCall = /CALL/i.test(String(r.signal || '')) || r.option_type === 'CE';
    if (strike === null || spot === null || spot <= 0) return null;
    const dist = isCall ? strike - spot : spot - strike;
    return dist < -50 ? 'ITM (spot ke andar)' : dist <= 50 ? 'ATM (±50 pts)' : dist <= 150 ? 'OTM 50-150 pts' : 'OTM 150+ pts';
}
const STRIKE_ORDER = ['ITM (spot ke andar)', 'ATM (±50 pts)', 'OTM 50-150 pts', 'OTM 150+ pts'];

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
        independent: (() => { const reps = independentBets(rows); return { trades: rows.length, bets: reps.length, stats: stats(reps), byTrades: stats(rows) }; })(),
        diagnosis: {
            kinds: kindStats(rows),
            byDte: group(rows, dteBucket, DTE_ORDER),
            byCarry: group(rows, carryBucket, ['Usi din band hui', 'Raat ko carry hui (agle din band)']),
            byStrike: group(rows, strikeBucket, STRIKE_ORDER),
        },
        byZone: group(rows, (r) => (r.dyn_zone ? String(r.dyn_zone) : null)),
        byVix: group(rows, (r) => vixBucket(r.entry_vix), ['VIX <13', 'VIX 13-16', 'VIX 16-20', 'VIX 20+']),
        verdict: confidenceVerdict(byConfidence),
        thinBelow: THIN_N,
    };
}

module.exports = { aggregate, independentBets, outcomeKind, dteBucket, carryBucket, strikeBucket, confBucket, timeSlot, vixBucket, wilson, stats, confidenceVerdict, THIN_N };
