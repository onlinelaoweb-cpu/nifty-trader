'use strict';
// biasFlip.js — "Bias Flip Watch" (30 Oct 2026). DISPLAY ONLY: nothing here feeds signals, gates, alerts or journals.
//
// Reads a handful of things the app already computes, turns each into  +1 (bullish) / -1 (bearish) / 0,
// adds them into one score, and tells the trader WHEN the market's bias switched (e.g. put bias -> bullish).
//
//   EARLY factors  (move first, noisier):  orderFlow, orderBook, pcr, oiFlow, earlyMom, vwap
//   CONFIRM factors (arrive later, firmer): mtfLead, brahmastra, structure, engine
//
// Bias is held with hysteresis so it does not flicker:  enter BULL/BEAR at |score| >= 3, leave only when it
// falls back inside +-1, and a change must be seen on two evaluations in a row.
// "early" warning: while bias is X, two or more EARLY factors already point the other way.

const ENTER = 3, EXIT = 1, DEBOUNCE = 2;
const FLASH_FLIP_MS = 5 * 60 * 1000, FLASH_TURN_MS = 3 * 60 * 1000;
const BRAH_FRESH_MS = 60 * 60 * 1000;
const MAX_EVENTS = 20;

const FACTOR_DEFS = [
    { key: 'orderFlow',  group: 'early',   label: 'Order Flow' },
    { key: 'orderBook',  group: 'early',   label: 'Order Book' },
    { key: 'pcr',        group: 'early',   label: 'PCR trend' },
    { key: 'oiFlow',     group: 'early',   label: 'OI buildup' },
    { key: 'earlyMom',   group: 'early',   label: 'Early Momentum' },
    { key: 'vwap',       group: 'early',   label: 'VWAP' },
    { key: 'mtfLead',    group: 'confirm', label: 'MTF lead' },
    { key: 'brahmastra', group: 'confirm', label: 'Brahmastra' },
    { key: 'structure',  group: 'confirm', label: 'Structure (BOS/CHOCH)' },
    { key: 'engine',     group: 'confirm', label: 'Main engine' },
];

const num = v => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v))) ? null : Number(v);
const str = v => (typeof v === 'string' ? v.toUpperCase() : '');
function sideFromText(t) {
    const u = str(t);
    if (!u) return 0;
    if (/BULL|CALL/.test(u) && !/BEAR|PUT/.test(u)) return 1;
    if (/BEAR|PUT/.test(u) && !/BULL|CALL/.test(u)) return -1;
    return 0;
}
const sideWord = s => s > 0 ? 'bullish' : s < 0 ? 'bearish' : 'neutral';

// inputs: { nifty, vwap, pcrTrend, earlyMomSignal, oiSignal, mtfSignal, engineSignal, bosEvent,
//           brahmastra:{direction, atMs}, orderFlowBars:[{label, delta, vol, partial}] }
function readFactors(inp, nowMs) {
    const out = {};

    // Order Flow: last two COMPLETED 15-min bars must agree and net at least 10K (approx delta, see Order Flow card)
    const bars = Array.isArray(inp.orderFlowBars) ? inp.orderFlowBars.filter(b => b && !b.partial && num(b.delta) !== null) : [];
    if (bars.length >= 2) {
        const a = Number(bars[bars.length - 1].delta), b = Number(bars[bars.length - 2].delta);
        const net = a + b;
        if (a > 0 && b > 0 && net >= 10000) out.orderFlow = { side: 1, note: `last 2 bars buyers +${Math.round(net / 1000)}K` };
        else if (a < 0 && b < 0 && net <= -10000) out.orderFlow = { side: -1, note: `last 2 bars sellers ${Math.round(net / 1000)}K` };
        else out.orderFlow = { side: 0, note: 'bars mixed / chhote' };
    } else out.orderFlow = { side: 0, note: 'bars abhi kam' };

    // 12 Dec — Order Book: best-5 bid vs ask quantity on the NIFTY future (~30 s average, from the Angel feed or the Sahi/Fyers fallback).
    // Bid >= 58% = +1, Ask >= 58% (bid <= 42%) = -1, in between 0. No fresh book = 0. Resting orders can be pulled, so this is a soft vote.
    // 14 Dec: at the open the futures spread was 8.5 pts (normal ~0.5-1): a thin book says little, so a spread above 3 pts means no vote.
    const bp = num(inp.bookBidPct), bsp = num(inp.bookSpread);
    out.orderBook = bp === null ? { side: 0, note: 'book abhi nahi' }
        : (bsp !== null && bsp > 3) ? { side: 0, note: `book patla (spread ${Math.round(bsp * 10) / 10}) — vote nahi` }
        : bp >= 58 ? { side: 1, note: `bid ${Math.round(bp)}% / ask ${Math.round(100 - bp)}%` }
        : bp <= 42 ? { side: -1, note: `bid ${Math.round(bp)}% / ask ${Math.round(100 - bp)}%` }
        : { side: 0, note: `dono side barabar (${Math.round(bp)}/${Math.round(100 - bp)})` };

    const pt = str(inp.pcrTrend);
    out.pcr = pt === 'RISING' ? { side: 1, note: 'PCR upar chadh raha' }
            : pt === 'FALLING' ? { side: -1, note: 'PCR neeche gir raha' } : { side: 0, note: 'PCR flat' };

    const oi = sideFromText(inp.oiSignal);
    // 11 Dec: say WHICH one happened (and the OI change) when the OI engine's label tells us; keep the old two-in-one wording as fallback
    const oiLbl = typeof inp.oiLabel === 'string' ? inp.oiLabel : '';
    const kind = oiLbl.match(/(Put writing|Call writing|Call unwinding|Put unwinding|Both writing)/i);
    const dPE = oiLbl.match(/PE OI Δ([+-]?\d+K)/), dCE = oiLbl.match(/CE OI Δ([+-]?\d+K)/);
    const specific = kind ? kind[1].toLowerCase() + (dPE && dCE ? ` (PE ${dPE[1]} · CE ${dCE[1]})` : '') : '';
    out.oiFlow = { side: oi, note: oi === 0 ? 'OI shaant' : (specific || (oi > 0 ? 'put writing / call unwinding' : 'call writing / put unwinding')) };

    const em = sideFromText(inp.earlyMomSignal);
    out.earlyMom = { side: em, note: em ? `radar ${sideWord(em)}` : 'radar neutral' };

    const nifty = num(inp.nifty), vwap = num(inp.vwap);
    if (nifty !== null && vwap !== null && vwap > 0) {
        const d = (nifty - vwap) / vwap;
        out.vwap = d > 0.0003 ? { side: 1, note: 'spot VWAP ke upar' } : d < -0.0003 ? { side: -1, note: 'spot VWAP ke neeche' } : { side: 0, note: 'VWAP ke paas' };
    } else out.vwap = { side: 0, note: 'VWAP nahi' };

    const m = sideFromText(inp.mtfSignal);
    out.mtfLead = { side: m, note: m ? `MTF ${m > 0 ? 'BUY CALL' : 'BUY PUT'}` : 'MTF wait' };

    const br = inp.brahmastra;
    if (br && br.direction && num(br.atMs) !== null && nowMs - Number(br.atMs) <= BRAH_FRESH_MS) {
        const s = sideFromText(br.direction);
        const ago = Math.max(0, Math.round((nowMs - Number(br.atMs)) / 60000));
        // 1 Dec: the row's time stamp is when the factor first TURNED this way; the alert may have re-fired since. Show the alert's own clock time too.
        let at = '';
        try { at = ' (' + new Date(Number(br.atMs)).toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' }) + ')'; } catch (_) {}
        out.brahmastra = { side: s, note: `${sideWord(s)} alert ${ago} min pehle${at}` };
    } else out.brahmastra = { side: 0, note: 'koi taaza alert nahi' };

    const st = sideFromText(inp.bosEvent);
    out.structure = { side: st, note: st ? String(inp.bosEvent).replace('_', ' ').toLowerCase() : 'structure break nahi' };

    const en = sideFromText(inp.engineSignal);
    out.engine = { side: en, note: en ? `engine ${en > 0 ? 'BUY CALL' : 'BUY PUT'}` : 'engine WAIT' };

    return out;
}

// 4 Dec: Order Flow bars come from tickFlowLab, where "partial" = fewer than 15 minutes of data. That counted the minute still forming, so a
// 15-min bar was treated as finished ~1 minute BEFORE its real end (12:00 bar counted at 12:14, stamped "PUT 12:14"), and a bar that missed one
// quiet minute stayed "partial" forever. Here a bar is finished only once its 15 minutes of clock time are over (and it has >= 10 minutes of data).
// minsIST = minutes since midnight IST. Display-only input to Bias Flip Watch; the Order Flow card itself is untouched.
function completedBars(bars, minsIST, barMin = 15, minData = 10) {
    if (!Array.isArray(bars)) return [];
    return bars.map(b => {
        if (!b || typeof b.label !== 'string') return b;
        const m = /^(\d{1,2}):(\d{2})$/.exec(b.label);
        if (!m) return b;
        const endMin = Number(m[1]) * 60 + Number(m[2]) + barMin;
        const over = endMin <= minsIST;
        const enough = Number.isFinite(Number(b.minutes)) ? Number(b.minutes) >= minData : true;
        return Object.assign({}, b, { partial: !(over && enough) });
    });
}

function createBiasTracker() {
    let day = '';
    let bias = 'NEUTRAL', biasSince = null, pending = null, pendingN = 0;
    let events = [], flash = null, seq = 0;
    let fstate = {};   // key -> { side, since }

    function reset() { bias = 'NEUTRAL'; biasSince = null; pending = null; pendingN = 0; events = []; flash = null; fstate = {}; }

    function targetBias(score) {
        if (bias === 'BULL' && score >= EXIT) return 'BULL';
        if (bias === 'BEAR' && score <= -EXIT) return 'BEAR';
        if (score >= ENTER) return 'BULL';
        if (score <= -ENTER) return 'BEAR';
        return 'NEUTRAL';
    }

    // inp as in readFactors + { dayKey:'2026-10-30', live:boolean }
    function update(inp, nowMs = Date.now()) {
        const dayKey = inp.dayKey || '';
        if (dayKey && dayKey !== day) { day = dayKey; reset(); }
        const f = readFactors(inp, nowMs);

        const list = FACTOR_DEFS.map(d => {
            const cur = f[d.key] || { side: 0, note: '' };
            const prev = fstate[d.key];
            // 2 Nov — after the close (live === false) keep the last live reading frozen. Post-close recalcs (e.g. VWAP at 16:09)
            // were flipping factors and showing "PUT 16:09" on a day that closed at its high.
            if (inp.live === false && prev) return { key: d.key, group: d.group, label: d.label, side: prev.side, note: prev.note || '', sinceMs: prev.since };
            // 2 Dec: at the midnight day-reset (market closed, nothing remembered yet) the old code stamped every factor "since 00:00" using stale yesterday data
            // (VWAP stayed 'PUT 00:00' all morning). Before the first live reading there is no honest "since" time, so keep it null and store nothing.
            if (inp.live === false) return { key: d.key, group: d.group, label: d.label, side: cur.side, note: cur.note, sinceMs: null };
            if (!prev || prev.side !== cur.side) fstate[d.key] = { side: cur.side, since: nowMs, note: cur.note };
            else fstate[d.key].note = cur.note;
            return { key: d.key, group: d.group, label: d.label, side: cur.side, note: cur.note, sinceMs: fstate[d.key].since };
        });
        const score = list.reduce((a, x) => a + x.side, 0);

        if (inp.live !== false) {
            const target = targetBias(score);
            if (target === bias) { pending = null; pendingN = 0; }
            else {
                if (pending === target) pendingN++; else { pending = target; pendingN = 1; }
                if (pendingN >= DEBOUNCE) {
                    const from = bias;
                    const kind = (from === 'BULL' && target === 'BEAR') || (from === 'BEAR' && target === 'BULL') ? 'FLIP'
                               : target === 'NEUTRAL' ? 'FADE' : 'TURN';
                    bias = target; biasSince = nowMs; pending = null; pendingN = 0;
                    const ev = { id: ++seq, atMs: nowMs, from, to: target, kind, score,
                        why: (target === 'NEUTRAL' ? [] : list.filter(x => x.side === (target === 'BULL' ? 1 : -1)).map(x => x.label)) };
                    events.unshift(ev); if (events.length > MAX_EVENTS) events.pop();
                    if (target !== 'NEUTRAL') flash = { side: target, kind, level: 'flip', untilMs: nowMs + (kind === 'FLIP' ? FLASH_FLIP_MS : FLASH_TURN_MS), eventId: ev.id };
                    else flash = null;
                }
            }
        }

        // early warning: bias still X (or neutral) but 2+ EARLY factors already lean the other way
        let early = null;
        if (inp.live !== false) {
            const ea = list.filter(x => x.group === 'early');
            const bull = ea.filter(x => x.side > 0), bear = ea.filter(x => x.side < 0);
            if (bias !== 'BULL' && bull.length >= 2 && bull.length > bear.length) early = { toward: 'BULL', count: bull.length, labels: bull.map(x => x.label) };
            else if (bias !== 'BEAR' && bear.length >= 2 && bear.length > bull.length) early = { toward: 'BEAR', count: bear.length, labels: bear.map(x => x.label) };
        }

        if (flash && nowMs >= flash.untilMs) flash = null;
        let show = null;
        if (flash) show = { side: flash.side, level: 'flip', kind: flash.kind, untilMs: flash.untilMs, eventId: flash.eventId };
        else if (early) show = { side: early.toward, level: 'early', kind: 'EARLY', untilMs: null, eventId: null };

        return {
            live: inp.live !== false, day, bias, biasSince, score, factors: list, early, flash: show,
            events: events.slice(0, 8), serverNowMs: nowMs,
        };
    }
    return { update };
}

module.exports = { completedBars, readFactors, createBiasTracker, FACTOR_DEFS, ENTER, EXIT, DEBOUNCE };