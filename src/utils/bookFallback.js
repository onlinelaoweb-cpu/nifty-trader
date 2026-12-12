'use strict';
// ── Order-book FALLBACK (12 Dec 2026) — DISPLAY ONLY ───────────────────────────────────────────────────────────────────────────
// The Order Flow card's "order book" line normally comes from the Angel SnapQuote packets the tick-flow lab already reads.
// If that book is missing or stale while the market is open (Angel feed down / depth not arriving), this module polls Fyers market depth
// for the NIFTY futures instead (one REST call every ~6 s, only while a dashboard is open) and pushes it over the existing SSE stream.
// It never runs while Angel's book is fresh, never touches signals, gates, journal or the lab, and backs off after repeated failures.
const { bookStep, bookCard } = require('./tickFlowLab');

function createBookFallback({ fetchDepth, getSymbol, isLive, hasClients, angelFresh, broadcast, log = () => {}, now = () => Date.now(), everyMs = 6000, maxFails = 3, pauseMs = 5 * 60000 }) {
    let book = null, fails = 0, pausedUntil = 0, usedLogged = false, timer = null, busy = false;
    async function tick() {
        if (busy) return false;
        try {
            const t = now();
            if (!isLive() || !hasClients()) return false;
            if (angelFresh()) { book = null; return false; }          // Angel is fine -> Fyers is not called at all
            if (t < pausedUntil) return false;
            busy = true;
            const d = await fetchDepth(getSymbol());
            if (!d) {
                fails++;
                if (fails >= maxFails) { pausedUntil = t + pauseMs; fails = 0; log('[BookFB] Fyers depth failed ' + maxFails + ' times - pausing 5 min'); }
                return false;
            }
            fails = 0;
            if (!usedLogged) { usedLogged = true; log('[BookFB] Angel order book missing - showing Fyers depth instead'); }
            book = bookStep(book, d, t);
            const card = bookCard(book, t);
            if (card) { broadcast('orderbook', { book: card, source: 'fyers' }); return true; }
            return false;
        } catch (e) { return false; } finally { busy = false; }
    }
    function start() { if (!timer) timer = setInterval(() => { tick(); }, everyMs); }
    function stop() { if (timer) { clearInterval(timer); timer = null; } }
    return { tick, start, stop, _state: () => ({ book, fails, pausedUntil }) };
}

// One-off look at Sahi's public instrument file so a Sahi depth source can be wired later: logs the header and up to 3 NIFTY futures rows. No auth, no secrets.
async function probeSahiFutures(axios, log) {
    try {
        const r = await axios.get('https://assets.sahi.com/external/instruments.csv', { timeout: 30000, responseType: 'text', transformResponse: x => x });
        const lines = String(r.data || '').split('\n');
        const rows = lines.slice(1).filter(l => /NIFTY/i.test(l) && /FUT/i.test(l) && !/BANK|FIN|MID|NXT|NIFTYIT/i.test(l)).slice(0, 3);
        log('[BookFB] sahi csv header: ' + (lines[0] || '').slice(0, 300));
        rows.forEach(l => log('[BookFB] sahi nifty fut row: ' + l.slice(0, 300)));
        if (!rows.length) log('[BookFB] sahi csv: no NIFTY FUT row found');
    } catch (e) { log('[BookFB] sahi csv probe failed: ' + e.message); }
}

module.exports = { createBookFallback, probeSahiFutures };
