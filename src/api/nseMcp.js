'use strict';
// nseMcp.js — NSE's own public MCP server (mcp.nseindia.in), read-only, no login (13 Dec 2026).
// Used ONLY as a last backup for the Breadth stock quotes when Yahoo's batch endpoints all fail. Reply is ~1-3 min behind real time.
// Never feeds signals/gates/journal; Breadth itself is display-only. Rows keep Yahoo's shape: { symbol, lastPrice, previousClose }.
const axios = require('axios');
const URL_CM = 'https://mcp.nseindia.in/cmmkt/mcp';
const H = { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' };
const OPT = { timeout: 12000, validateStatus: () => true, transformResponse: x => x };

function parseRpc(text) {
    const t = String(text || '').trim();
    if (!t) return null;
    try { return JSON.parse(t); } catch (e) { /* maybe SSE */ }
    for (const line of t.split('\n')) { if (line.startsWith('data:')) { try { return JSON.parse(line.slice(5).trim()); } catch (e) { /* next */ } } }
    return null;
}

let _sid = null, _sidAt = 0, _fails = 0, _pausedUntil = 0;
async function session() {
    if (_sid && Date.now() - _sidAt < 10 * 60000) return _sid;
    const r = await axios.post(URL_CM, { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'vardaan-ai', version: '1' } } }, { ...OPT, headers: H });
    if (r.status !== 200) throw new Error('initialize HTTP ' + r.status);
    _sid = (r.headers && (r.headers['mcp-session-id'] || r.headers['Mcp-Session-Id'])) || '';
    _sidAt = Date.now();
    await axios.post(URL_CM, { jsonrpc: '2.0', method: 'notifications/initialized' }, { ...OPT, headers: _sid ? { ...H, 'Mcp-Session-Id': _sid } : H }).catch(() => {});
    return _sid;
}
async function callTool(name, args) {
    const sid = await session();
    const r = await axios.post(URL_CM, { jsonrpc: '2.0', id: Date.now() % 1e9, method: 'tools/call', params: { name, arguments: args } }, { ...OPT, headers: sid ? { ...H, 'Mcp-Session-Id': sid } : H });
    if (r.status === 404 || r.status === 400) _sid = null;          // session expired -> new one next time
    if (r.status !== 200) throw new Error('HTTP ' + r.status);
    const j = parseRpc(r.data), txt = j && j.result && j.result.content && j.result.content[0] && j.result.content[0].text;
    return txt ? JSON.parse(txt) : null;                              // throws on a Java error text -> caller treats as no data
}

// pure: one cm_get_stock_quote reply -> Yahoo-shaped row, or null. When the market is open, a quote that is not from today (IST) is dropped.
function rowFromQuote(q, marketOpen, todayIST) {
    const s = q && q.stock;
    if (!s || !(s.lastTradedPrice > 0) || !(s.preClosePrice > 0)) return null;
    if (marketOpen && todayIST && String(s.latestTimestamp || '').slice(0, 10) !== todayIST) return null;
    return { symbol: s.symbol, lastPrice: s.lastTradedPrice, previousClose: s.preClosePrice };
}

async function fetchStocks(symbols, marketOpen, todayIST) {
    if (Date.now() < _pausedUntil) return null;
    const rows = [];
    try {
        for (let i = 0; i < symbols.length; i += 5) {
            const part = await Promise.all(symbols.slice(i, i + 5).map(sym => callTool('cm_get_stock_quote', { symbol: sym }).then(q => rowFromQuote(q, marketOpen, todayIST)).catch(() => null)));
            part.forEach(r => { if (r) rows.push(r); });
        }
    } catch (e) { rows.length = 0; }
    if (rows.length < 8) {
        if (++_fails >= 3) { _pausedUntil = Date.now() + 10 * 60000; _fails = 0; console.warn('[NseMcp] 3 failed rounds - pausing 10 min'); }
        return null;
    }
    _fails = 0;
    console.log(`[NseMcp] ${rows.length} stock quotes loaded (backup for Yahoo)`);
    return rows;
}
module.exports = { fetchStocks, rowFromQuote, parseRpc, _t: { reset() { _sid = null; _fails = 0; _pausedUntil = 0; } } };
