'use strict';
const assert = require('assert');
const { computeMarketRegime } = require('../src/utils/signalReaders');
const base = { dayType: { rangeProbability: 100, trendProbability: 0 }, vix: 13.4, premarketGap: { gapPct: 0 } };
const txt = ms => computeMarketRegime(ms).detail;
assert(!/range-pocket cap/.test(txt({ ...base })), 'no Dynamic Levels data -> no cap claim');
assert(/cap active/.test(txt({ ...base, dynamicLevels: { available: true, noTradeZone: true } })));
assert(/nahi lag raha/.test(txt({ ...base, dynamicLevels: { available: true, noTradeZone: false, zone: 'EDGE_HIGH' } })));
console.log('regimeCapLabel OK');
