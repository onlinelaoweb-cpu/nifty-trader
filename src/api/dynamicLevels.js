'use strict';
// dynamicLevels.js — Punch-style ATR-based intraday H1-H3 / L1-L3 levels
//
// Genesis: user runs a broker app (Punch) side-by-side with VardaanNifty AI.
// Punch's Scalper screen shows dynamic H1/H2/H3 (upside) and L1/L2/L3
// (downside) reference levels that update through the day. Punch doesn't
// publish its formula — this is our OWN best-effort approximation using a
// well-known public technique (ATR bands off the day's range), NOT a copy
// of any proprietary Punch calculation:
//
//   H1 = Day High + 0.5 × ATR(14)      L1 = Day Low − 0.5 × ATR(14)
//   H2 = Day High + 1.0 × ATR(14)      L2 = Day Low − 1.0 × ATR(14)
//   H3 = Day High + 1.5 × ATR(14)      L3 = Day Low − 1.5 × ATR(14)
//
// Rollout stance (per this app's own hard-won lesson — see renko.js,
// physicsOfTrading.js headers): new confirmation layers start as
// INFORMATIONAL + a light, capped confidence adjustment. They only earn a
// hard blocking-gate role after a few weeks of live signals show they
// actually add edge — the app has had multiple "zero trades" incidents
// from stacking too many hard conditions on day one. See server.js
// combineSignals() for exactly how light that touch is (a ±5-10%
// confidence nudge, not a WAIT override).

const { calcATR } = require('./renko');

// ── Compute the six ATR bands off today's day-high/day-low ───────────────────
// candles : multi-day candle buffer (same source Renko uses — getCandleHistory(true))
// dayHigh / dayLow : today's session high/low so far (marketState.wsHigh/wsLow)
function computeDynamicLevels(candles, dayHigh, dayLow, sessionCandles) {
    if (!dayHigh || !dayLow || dayHigh <= 0 || dayLow <= 0 || dayHigh < dayLow) {
        return { available: false, label: 'Dynamic Levels — awaiting day high/low' };
    }

    // 18 Dec — ATR from TODAY's candles only. The multi-day buffer carries the overnight gap as one huge true range, which
    // inflated ATR (29 at the open vs ~6-9 normally) for ~30-40 minutes. With >=6 session candles use them (shorter period
    // until 15 exist); before that fall back to the old multi-day figure so the levels are never missing at the open.
    let atr = null;
    if (Array.isArray(sessionCandles) && sessionCandles.length >= 6) {
        atr = calcATR(sessionCandles, Math.min(14, sessionCandles.length - 1));
    }
    if (!atr || atr <= 0) atr = calcATR(candles, 14);
    if (!atr || atr <= 0) {
        return { available: false, label: 'Dynamic Levels — awaiting ATR (need 15+ candles)' };
    }

    const r = n => parseFloat(n.toFixed(1));
    const h1 = r(dayHigh + 0.5 * atr);
    const h2 = r(dayHigh + 1.0 * atr);
    const h3 = r(dayHigh + 1.5 * atr);
    const l1 = r(dayLow  - 0.5 * atr);
    const l2 = r(dayLow  - 1.0 * atr);
    const l3 = r(dayLow  - 1.5 * atr);

    return {
        available: true,
        atr: r(atr),
        dayHigh: r(dayHigh), dayLow: r(dayLow),
        h1, h2, h3, l1, l2, l3,
        updatedAt: new Date().toISOString(),
    };
}

// ── Classify current price against the H/L ladder ───────────────────────────
// Returns a zone + booleans combineSignals()/confidenceBreakdown can use as
// an ADDITIVE confluence factor. Also used as-is for the Insights tab card.
function classifyDynamicLevels(levels, price) {
    if (!levels?.available || !price) {
        return {
            zone: 'UNKNOWN', label: 'Dynamic Levels — awaiting data',
            aboveH1: false, aboveH3: false, belowL1: false, belowL3: false,
            noTradeZone: false,
        };
    }
    const { h1, h3, l1, l3 } = levels;
    const aboveH3 = price > h3;
    const aboveH1 = price > h1;
    const belowL3 = price < l3;
    const belowL1 = price < l1;
    // Punch-style "range pocket" — price sitting between L1 and H1 (i.e. it
    // hasn't even cleared the FIRST band on either side). False-breakout
    // risk is higher here; treated as a soft confidence cap, not a block.
    // 18 Dec — H1/L1 sit just outside the day's own high/low, and price can never be beyond the day's high/low at the moment these
    // are computed, so "between L1 and H1" was true essentially ALL day (a trend day at +0.5% was labelled a range pocket and 90-97%
    // BUY CALL confidence was capped to 55%). A real pocket = price stuck in the MIDDLE of a range that has some size. At the top or
    // bottom 15% of a range >= 3x ATR price is at the extreme (a break in progress), not a pocket, so no cap there.
    const dH = levels.dayHigh, dL = levels.dayLow, rng = dH - dL;
    const pos = rng > 0 ? (price - dL) / rng : 0.5;
    const atEdge = rng >= 3 * levels.atr && (pos >= 0.85 || pos <= 0.15);
    const noTradeZone = !aboveH1 && !belowL1 && !atEdge;

    let zone, label;
    if (!aboveH1 && !belowL1 && atEdge) {
        zone = pos >= 0.5 ? 'EDGE_HIGH' : 'EDGE_LOW';
        label = pos >= 0.5
            ? `📈 Price din ke high ke paas (range ka ${Math.round(pos * 100)}%) — range pocket nahi, break ho sakta hai · H1 ${h1}`
            : `📉 Price din ke low ke paas (range ka ${Math.round(pos * 100)}%) — range pocket nahi, break ho sakta hai · L1 ${l1}`;
    } else if (aboveH3)      { zone = 'ABOVE_H3'; label = `🟢 Above Dynamic H3 (${h3}) — strong bullish structure, watch for profit-booking`; }
    else if (aboveH1) { zone = 'H1_H3';    label = `↗️ Between H1 (${h1}) and H3 (${h3}) — bullish zone, ${(h3 - price).toFixed(0)}pt to H3`; }
    else if (belowL3) { zone = 'BELOW_L3'; label = `🔴 Below Dynamic L3 (${l3}) — strong bearish structure, watch for bounce`; }
    else if (belowL1) { zone = 'L1_L3';    label = `↘️ Between L1 (${l1}) and L3 (${l3}) — bearish zone, ${(price - l3).toFixed(0)}pt to L3`; }
    else              { zone = 'INSIDE';   label = `↔️ Inside H1 (${h1})–L1 (${l1}) — range pocket, false-breakout risk higher`; }

    return { zone, label, aboveH1, aboveH3, belowL1, belowL3, noTradeZone };
}

module.exports = { computeDynamicLevels, classifyDynamicLevels };