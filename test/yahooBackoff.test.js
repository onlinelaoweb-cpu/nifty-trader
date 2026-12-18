'use strict';
const assert = require('assert');
const axios = require('axios');
let calls = 0, mode = '429';
axios.get = async () => {
    calls++;
    if (mode === '429') { const e = new Error('Request failed with status code 429'); e.response = { status: 429 }; throw e; }
    const ts = Array.from({ length: 30 }, (_, i) => 1700000000 + i * 900);
    const arr = ts.map((_, i) => 25000 + i);
    return { data: { chart: { result: [{ timestamp: ts, indicators: { quote: [{ open: arr, high: arr.map(x => x + 2), low: arr.map(x => x - 2), close: arr, volume: arr }] } }] } } };
};
const { _fetchCandlesFromYahooForTest: f } = require('../src/api/multiTimeframe');
(async () => {
    const origSetTimeout = global.setTimeout; global.setTimeout = (fn) => origSetTimeout(fn, 0);   // skip the 600ms 429 stagger
    assert.deepStrictEqual(await f('15m'), []);          // all 4 URLs fail, no cache -> []
    const first = calls; assert(first >= 4, 'tried all URLs once');
    await f('15m'); await f('15m');                      // inside the pause: no new Yahoo calls
    assert.strictEqual(calls, first, 'no requests during backoff');
    assert.deepStrictEqual(await f('1h'), []);           // other timeframes are independent
    assert(calls > first);
    console.log('yahooBackoff OK');
})().catch(e => { console.error(e); process.exit(1); });
