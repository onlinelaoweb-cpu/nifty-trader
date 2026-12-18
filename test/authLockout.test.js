'use strict';
const assert = require('assert');
const { createLockout } = require('../src/utils/authLockout');
let t = 0; const L = createLockout({ max: 3, windowMs: 1000, lockMs: 5000, now: () => t });
assert.strictEqual(L.lockedMs('a'), 0);
assert.strictEqual(L.fail('a'), false); assert.strictEqual(L.fail('a'), false);
assert.strictEqual(L.fail('a'), true);                       // 3rd wrong token locks
assert(L.lockedMs('a') > 0 && L.lockedMs('b') === 0);        // only that IP
t = 4000; assert(L.lockedMs('a') > 0);                       // still locked
t = 5001; assert.strictEqual(L.lockedMs('a'), 0);            // lock expires
assert.strictEqual(L.fail('a'), false);                      // counter restarted
// failures spread outside the window do not add up
t = 10000; L.fail('c'); t = 12000; L.fail('c'); t = 14000; assert.strictEqual(L.fail('c'), false);
// a correct token clears the count
t = 20000; L.fail('d'); L.fail('d'); L.ok('d'); assert.strictEqual(L.fail('d'), false);
// ok() must not clear an active lock
t = 30000; L.fail('e'); L.fail('e'); L.fail('e'); L.ok('e'); assert(L.lockedMs('e') > 0);
console.log('authLockout OK');
