'use strict';
// "Mera Trade" tab: turn an uploaded broker tradebook (CSV or Excel .xlsx) into daily net P&L.
// Pure functions, no I/O, no effect on signals / journal / Nifty data. FIFO per contract; charges are an ESTIMATE
// (0.2587% of sell value, derived from one real contract note) - the UI says so.
const zlib = require('zlib');

const CHARGE_RATE = 0.002587;

// ---------- CSV ----------
function parseCsv(text) {
    text = String(text).replace(/^﻿/, '');
    const first = (text.split(/\r?\n/, 1)[0] || '');
    const delim = (first.split('\t').length > first.split(',').length) ? '\t' : (first.split(';').length > first.split(',').length ? ';' : ',');
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (q) {
            if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c;
        } else if (c === '"') q = true;
        else if (c === delim) { row.push(cur); cur = ''; }
        else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
        else cur += c;
    }
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    return rows.filter(r => r.some(x => String(x).trim() !== ''));
}

// ---------- XLSX (minimal reader: zip + sharedStrings + first sheet) ----------
function unzip(buf) {
    let eocd = -1;
    for (let i = buf.length - 22; i >= Math.max(0, buf.length - 70000); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error('Excel file zip nahi lag rahi (corrupt?)');
    const n = buf.readUInt16LE(eocd + 10); let p = buf.readUInt32LE(eocd + 16); const files = {};
    for (let k = 0; k < n; k++) {
        if (buf.readUInt32LE(p) !== 0x02014b50) break;
        const method = buf.readUInt16LE(p + 10), csz = buf.readUInt32LE(p + 20);
        const nl = buf.readUInt16LE(p + 28), el = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), lh = buf.readUInt32LE(p + 42);
        const name = buf.slice(p + 46, p + 46 + nl).toString('utf8');
        const lnl = buf.readUInt16LE(lh + 26), lel = buf.readUInt16LE(lh + 28), ds = lh + 30 + lnl + lel;
        const raw = buf.slice(ds, ds + csz);
        files[name] = () => (method === 0 ? raw : zlib.inflateRawSync(raw));
        p += 46 + nl + el + cl;
    }
    return files;
}
const xmlDecode = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, d) => String.fromCharCode(+d)).replace(/&amp;/g, '&');
function colIdx(ref) { let n = 0; const m = /^[A-Z]+/.exec(ref); for (const ch of m[0]) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; }
function parseXlsx(buf) {
    const f = unzip(buf);
    const ss = [];
    if (f['xl/sharedStrings.xml']) {
        const x = f['xl/sharedStrings.xml']().toString('utf8');
        (x.match(/<si>[\s\S]*?<\/si>|<si\/>/g) || []).forEach(si => ss.push(xmlDecode((si.match(/<t[^>]*>[\s\S]*?<\/t>/g) || []).map(t => t.replace(/<[^>]+>/g, '')).join(''))));
    }
    let sheet = f['xl/worksheets/sheet1.xml'] ? 'xl/worksheets/sheet1.xml' : Object.keys(f).filter(k => /^xl\/worksheets\/sheet\d+\.xml$/.test(k)).sort()[0];
    if (!sheet) throw new Error('Excel mein sheet nahi mili');
    const x = f[sheet]().toString('utf8'), rows = [];
    (x.match(/<row[\s\S]*?<\/row>/g) || []).forEach(r => {
        const out = [];
        (r.match(/<c [^>]*?(?:\/>|>[\s\S]*?<\/c>)/g) || []).forEach(c => {
            const ref = /r="([A-Z]+\d+)"/.exec(c); if (!ref) return;
            const t = (/ t="(\w+)"/.exec(c) || [])[1], v = (/<v>([\s\S]*?)<\/v>/.exec(c) || [])[1], is = /<is>[\s\S]*?<\/is>/.exec(c);
            let val = '';
            if (t === 's' && v != null) val = ss[+v] || '';
            else if (t === 'inlineStr' && is) val = xmlDecode(is[0].replace(/<[^>]+>/g, ''));
            else if (v != null) val = xmlDecode(v);
            out[colIdx(ref[1])] = val;
        });
        for (let i = 0; i < out.length; i++) if (out[i] === undefined) out[i] = '';
        rows.push(out);
    });
    return rows.filter(r => r.some(x => String(x).trim() !== ''));
}

// ---------- tradebook rows -> trades ----------
const norm = s => String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, '');
const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const p2 = n => String(n).padStart(2, '0');

// returns 'YYYY-MM-DD HH:MM:SS' (time part may be 00:00:00) or null
function parseStamp(v) {
    if (v == null) return null;
    let s = String(v).trim(); if (!s) return null;
    if (/^\d+(\.\d+)?$/.test(s) && +s > 30000 && +s < 80000) {            // Excel serial
        const ms = Math.round((+s - 25569) * 86400000), d = new Date(ms);
        return d.getUTCFullYear() + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate()) + ' ' + p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes()) + ':' + p2(d.getUTCSeconds());
    }
    let m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[\sT]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(s);
    if (m) return m[1] + '-' + p2(m[2]) + '-' + p2(m[3]) + ' ' + p2(m[4] || 0) + ':' + p2(m[5] || 0) + ':' + p2(m[6] || 0);
    m = /^(\d{1,2})[-\/.](\d{1,2}|[A-Za-z]{3})[-\/.](\d{2,4})(?:[\sT,]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(s);
    if (m) {
        const mo = /^\d+$/.test(m[2]) ? +m[2] : MON[m[2].toLowerCase()]; if (!mo) return null;
        const yr = m[3].length === 2 ? 2000 + +m[3] : +m[3];
        return yr + '-' + p2(mo) + '-' + p2(m[1]) + ' ' + p2(m[4] || 0) + ':' + p2(m[5] || 0) + ':' + p2(m[6] || 0);
    }
    return null;
}
const num = v => { const n = parseFloat(String(v == null ? '' : v).replace(/[,₹\s]/g, '')); return isFinite(n) ? n : NaN; };

function findColumns(rows) {
    for (let r = 0; r < Math.min(rows.length, 40); r++) {
        const h = rows[r].map(norm); const find = fn => h.findIndex(fn);
        const side = find(x => x === 'type' || x === 'buysell' || x === 'side' || x === 'bs' || x === 'tradetype' || x === 'buysellflag' || x === 'transactiontype');
        const qty = find(x => x === 'qty' || x === 'quantity' || x === 'tradedqty' || x === 'tradequantity');
        const px = find(x => x === 'price' || x === 'tradeprice' || x === 'rate' || x === 'avgprice' || x === 'tradedprice');
        let tm = find(x => x === 'tradetime' || x === 'time' || x === 'tradedatetime' || x === 'datetime' || x === 'exchangetime');
        const dt = find(x => x === 'tradedate' || x === 'date' || x === 'orderdate');
        const sym = find(x => x === 'symbol' || x === 'scrip' || x === 'scripname' || x === 'contract' || x === 'instrument' || x === 'instrumentname' || x === 'securityname');
        if (side >= 0 && qty >= 0 && px >= 0 && sym >= 0 && (tm >= 0 || dt >= 0)) {
            return { hdr: r, side, qty, px, tm, dt, sym, strike: find(x => x === 'strike' || x === 'strikeprice'), exp: find(x => x === 'expdate' || x === 'expiry' || x === 'expirydate'), ot: find(x => x === 'optiontype' || x === 'optype' || x === 'cepe') };
        }
    }
    return null;
}

function rowsToTrades(rows) {
    const c = findColumns(rows);
    if (!c) {
        const hint = (rows[0] || []).slice(0, 14).map(x => String(x).slice(0, 18)).join(' | ');
        throw new Error('Tradebook ke columns pehchane nahi gaye. Chahiye: Symbol, Trade Time/Date, Type (BUY/SELL), Qty, Price. Pehli row: ' + hint);
    }
    const trades = []; let skipped = 0;
    for (let i = c.hdr + 1; i < rows.length; i++) {
        const r = rows[i];
        const sd = String(r[c.side] == null ? '' : r[c.side]).trim().toUpperCase();
        const side = /^(B|BUY|BOUGHT)/.test(sd) ? 'BUY' : /^(S|SELL|SOLD)/.test(sd) ? 'SELL' : null;
        const qty = num(r[c.qty]), px = num(r[c.px]);
        let ts = c.tm >= 0 ? parseStamp(r[c.tm]) : null;
        if ((!ts || /00:00:00$/.test(ts)) && c.dt >= 0) {                  // time cell lacks a date or is date-only
            const d = parseStamp(r[c.dt]); if (d) ts = ts && !/00:00:00$/.test(ts) ? ts : (c.tm >= 0 && /^\d{1,2}:\d{2}/.test(String(r[c.tm])) ? d.slice(0, 10) + ' ' + String(r[c.tm]).trim().padStart(8, '0').slice(0, 8) : d);
        }
        if (!side || !(qty > 0) || !isFinite(px) || !ts) { skipped++; continue; }
        const key = [String(r[c.sym]).trim(), c.strike >= 0 ? String(r[c.strike]).trim() : '', c.exp >= 0 ? String(r[c.exp]).trim() : '', c.ot >= 0 ? String(r[c.ot]).trim() : ''].join('|');
        trades.push({ key, ts, side, qty, px, idx: trades.length, exp: c.exp >= 0 ? parseStamp(r[c.exp]) : null });
    }
    return { trades, skipped };
}

// ---------- FIFO ----------
function dailyFromTrades(trades) {
    const t = trades.slice().sort((a, b) => a.ts < b.ts ? -1 : a.ts > b.ts ? 1 : a.idx - b.idx);
    const books = {}, day = {}, lots = [];
    const add = d => day[d] || (day[d] = { gross: 0, sell: 0, n: 0 });
    for (const x of t) {
        const d = x.ts.slice(0, 10), D = add(d); D.n++;
        if (x.side === 'SELL') D.sell += x.qty * x.px;
        const b = books[x.key] || (books[x.key] = []);       // lots: {q: signed qty, px, ts}
        let q = x.side === 'BUY' ? x.qty : -x.qty;
        while (q !== 0 && b.length && Math.sign(b[0].q) !== Math.sign(q)) {
            const m = Math.min(Math.abs(q), Math.abs(b[0].q));
            const dir = b[0].q > 0 ? 1 : -1;                      // closing a long (sell) or a short (buy)
            const pl = dir * (x.px - b[0].px) * m;
            D.gross += pl;
            lots.push({ d, key: x.key, ots: b[0].ts, cts: x.ts, pnl: pl, qty: m, exp: x.exp });
            b[0].q -= dir * m; q += dir * m; if (Math.abs(b[0].q) < 1e-9) b.shift();
        }
        if (q !== 0) b.push({ q, px: x.px, ts: x.ts });
    }
    let open = 0; Object.keys(books).forEach(k => books[k].forEach(l => { open += Math.abs(l.q); }));
    const days = Object.keys(day).sort().map(d => ({ d, gross: day[d].gross, chg: day[d].sell * CHARGE_RATE, net: day[d].gross - day[d].sell * CHARGE_RATE, n: day[d].n }));
    return { days, openQty: open, lots };
}

function monthsFrom(daily) {   // daily: [[date, net]]
    const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], out = [], idx = {};
    daily.slice().sort((a, b) => a[0] < b[0] ? -1 : 1).forEach(([d, v]) => {
        const k = d.slice(0, 7); let m = idx[k];
        if (!m) { m = idx[k] = { m: names[+d.slice(5, 7) - 1], net: 0, days: 0, win: 0, loss: 0 }; out.push(m); }
        m.net += v; m.days++; if (v > 0) m.win++; else if (v < 0) m.loss++;
    });
    out.forEach(m => { m.net = Math.round(m.net); });
    return out;
}

// compact private detail kept in the DB so the tab can slice any date range: lots [closeDate, entryHH, holdSec, pnl, dte|-1], eps [closeDate, pnl] (per contract per day), ntr [date, nTrades]
function compact(fifo, tradesPerDay) {
    const dayDiff = (a, b) => Math.round((Date.parse(a.slice(0, 10)) - Date.parse(b.slice(0, 10))) / 86400000);
    return {
        lots: fifo.lots.map(l => [l.d, +l.ots.slice(11, 13), Math.max(0, Math.round((Date.parse(l.cts.replace(' ', 'T') + 'Z') - Date.parse(l.ots.replace(' ', 'T') + 'Z')) / 1000)), Math.round(l.pnl * 100) / 100, l.exp ? dayDiff(l.exp, l.ots) : -1]),
        eps: (() => { const g = {}; fifo.lots.forEach(l => { const k = l.d + '|' + l.key; g[k] = (g[k] || 0) + l.pnl; }); return Object.keys(g).sort().map(k => [k.slice(0, 10), Math.round(g[k] * 100) / 100]); })(),   // episode = one contract traded on one (closing) day
        ntr: tradesPerDay
    };
}

// bytes -> { days:[[date,net]], summary }
function processUpload(buf) {
    if (!Buffer.isBuffer(buf) || buf.length < 20) throw new Error('File khali hai.');
    const isZip = buf[0] === 0x50 && buf[1] === 0x4b;
    if (buf.slice(0, 4).toString() === '%PDF') throw new Error('PDF nahi chalega. Stoxkart se Excel (.xlsx) ya CSV download karo.');
    if (buf[0] === 0xd0 && buf[1] === 0xcf) throw new Error('Purana .xls format hai. Excel mein "Save as .xlsx" ya CSV karke upload karo.');
    const rows = isZip ? parseXlsx(buf) : parseCsv(buf.toString('utf8'));
    const { trades, skipped } = rowsToTrades(rows);
    if (!trades.length) throw new Error('Koi valid trade row nahi mili.');
    const { days, openQty, lots } = dailyFromTrades(trades);
    const warnings = [];
    if (openQty > 0) warnings.push('Kuch position band nahi hui (' + openQty + ' qty open). Shayad file ka period beech se shuru hota hai; us contract ka P&L adhura ho sakta hai.');
    if (skipped > 0) warnings.push(skipped + ' row skip hui (header/footer ya samajh nahi aayi).');
    return {
        extra: compact({ lots }, days.map(x => [x.d, x.n])),
        days: days.map(x => [x.d, Math.round(x.net)]),
        summary: { rows: rows.length, trades: trades.length, from: days[0].d, to: days[days.length - 1].d, tradingDays: days.length, openQty, skipped, total: Math.round(days.reduce((a, x) => a + x.net, 0)), warnings }
    };
}

// uploaded days override same-date static days; other static days stay.
function mergeDaily(staticDaily, uploaded) {
    const map = {}; (staticDaily || []).forEach(([d, v]) => { map[d] = v; }); (uploaded || []).forEach(([d, v]) => { map[d] = v; });
    return Object.keys(map).sort().map(d => [d, map[d]]);
}

// A new upload replaces the dates it contains; dates only in the older upload are kept (lots/eps/ntr follow the same rule).
function mergeStore(old, nw) {
    if (!old) return { days: nw.days, extra: nw.extra };
    const set = new Set(nw.days.map(x => x[0]));
    const oe = old.extra || { lots: [], eps: [], ntr: [] };
    return {
        days: mergeDaily(old.days, nw.days),
        extra: {
            lots: oe.lots.filter(l => !set.has(l[0])).concat(nw.extra.lots).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0),
            eps: oe.eps.filter(e => !set.has(e[0])).concat(nw.extra.eps).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0),
            ntr: oe.ntr.filter(x => !set.has(x[0])).concat(nw.extra.ntr).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)
        }
    };
}

module.exports = { mergeStore, parseCsv, parseXlsx, rowsToTrades, dailyFromTrades, monthsFrom, processUpload, mergeDaily, parseStamp, CHARGE_RATE };
