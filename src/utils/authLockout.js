'use strict';
// Failed-login lockout for the app-wide /api password gate (19 Dec). Per client IP: `max` WRONG non-empty tokens inside `windowMs`
// lock that IP out for `lockMs`. Requests with NO token (page load before login) and cookie-authenticated stream reconnects are never
// counted, so a stale browser cannot lock its owner out. In-memory only: a restart clears it. Pure, so it can be unit-tested.
function createLockout(opts) {
    const o = Object.assign({ max: 30, windowMs: 10 * 60 * 1000, lockMs: 15 * 60 * 1000, now: () => Date.now() }, opts || {});
    const m = new Map();   // ip -> { n, t0, until }
    const gc = () => { if (m.size > 2000) { const t = o.now(); for (const [k, v] of m) if (v.until <= t && t - v.t0 > o.windowMs) m.delete(k); } };
    return {
        // milliseconds of lockout left for this IP (0 = not locked)
        lockedMs(ip) { const r = m.get(ip); if (!r) return 0; const left = r.until - o.now(); return left > 0 ? left : 0; },
        // record one wrong token; returns true when this attempt just triggered the lockout
        fail(ip) {
            const t = o.now(); let r = m.get(ip);
            if (!r || (r.until <= t && t - r.t0 > o.windowMs)) r = { n: 0, t0: t, until: 0 };
            if (r.until > t) return false;
            r.n++; m.set(ip, r); gc();
            if (r.n >= o.max) { r.until = t + o.lockMs; return true; }
            return false;
        },
        // a correct token from an IP that is not locked clears its failure count
        ok(ip) { const r = m.get(ip); if (r && r.until <= o.now()) m.delete(ip); },
        size() { return m.size; },
    };
}
module.exports = { createLockout };
