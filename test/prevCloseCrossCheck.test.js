'use strict';
const assert = require('assert');
const { pickPrevClose } = require('../src/api/marketData');
// stale DB row (25900.6) vs broker prev close (25666.7) -> broker wins
assert.strictEqual(pickPrevClose(25900.6, 25666.7), 25666.7);
// DB agrees with broker within 0.15% -> DB value kept
assert.strictEqual(pickPrevClose(25667.0, 25666.7), 25667.0);
// no broker reference yet -> DB value kept
assert.strictEqual(pickPrevClose(25900.6, 0), 25900.6);
// DB empty -> broker value
assert.strictEqual(pickPrevClose(null, 25666.7), 25666.7);
assert.strictEqual(pickPrevClose(null, 0), null);
console.log('prevCloseCrossCheck OK');
