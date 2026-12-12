'use strict';
// One-off, read-only probe (13 Dec 2026): can THIS server (Railway) reach NSE's public MCP hosts, and what tools do they list?
// Logs status + tool names only. Sends no credentials, writes nothing, feeds nothing. Run once after boot.
const HOSTS = [['cmmkt', 'https://mcp.nseindia.in/cmmkt/mcp'], ['bhavcopy', 'https://mcp.nseindia.in/bhavcopy/cm/mcp']];
const H = { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' };

// streamable-http replies are plain JSON or an SSE stream ("data: {...}"); return the first JSON-RPC object either way
function parseRpc(text) {
    const t = String(text || '').trim();
    if (!t) return null;
    try { return JSON.parse(t); } catch (e) { /* maybe SSE */ }
    for (const line of t.split('\n')) { if (line.startsWith('data:')) { try { return JSON.parse(line.slice(5).trim()); } catch (e) { /* next */ } } }
    return null;
}

async function probeOne(axios, name, url, log) {
    const opt = { timeout: 15000, headers: H, validateStatus: () => true, transformResponse: x => x };
    const r1 = await axios.post(url, { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'vardaan-probe', version: '1' } } }, opt);
    log(`[NseMcp] ${name} initialize -> HTTP ${r1.status} ${String(r1.data || '').replace(/\s+/g, ' ').slice(0, 160)}`);
    if (r1.status !== 200) return;
    const sid = r1.headers && (r1.headers['mcp-session-id'] || r1.headers['Mcp-Session-Id']);
    const h2 = sid ? { ...H, 'Mcp-Session-Id': sid } : H;
    await axios.post(url, { jsonrpc: '2.0', method: 'notifications/initialized' }, { ...opt, headers: h2 }).catch(() => {});
    const r2 = await axios.post(url, { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }, { ...opt, headers: h2 });
    const j = parseRpc(r2.data), tools = (j && j.result && j.result.tools) || [];
    log(`[NseMcp] ${name} tools/list -> HTTP ${r2.status}, ${tools.length} tools`);
    tools.slice(0, 20).forEach(t => log(`[NseMcp] ${name} tool ${t.name}: ${String(t.description || '').replace(/\s+/g, ' ').slice(0, 110)}`));
    if (!tools.length) log(`[NseMcp] ${name} tools/list body: ${String(r2.data || '').replace(/\s+/g, ' ').slice(0, 200)}`);
}

async function probeNseMcp(axios, log) {
    for (const [name, url] of HOSTS) {
        try { await probeOne(axios, name, url, log); } catch (e) { log(`[NseMcp] ${name} probe failed: ${e.code || ''} ${e.message}`); }
    }
}
module.exports = { probeNseMcp, parseRpc };
