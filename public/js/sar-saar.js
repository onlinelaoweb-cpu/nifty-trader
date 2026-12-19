/* "AAJ KA SAR-SAAR" top summary card — display only (19 Dec 2026).
 * One compact card built ONLY from fields the server already sends in the live state, plus the PAPER account kept in this browser (localStorage).
 * No network call, no AI, no cost, no new server field. It never changes a signal, a gate, a journal row, a limit or a trade.
 * compute(s, nowMs, paper) is pure (loadable in Node for tests); render(s) touches the DOM and never throws into the page.
 * Mount: <div id="ss-card"></div> above #gw-card / #mb-card. */
(function (root) {
  'use strict';

  function num(v) { return v !== null && v !== undefined && v !== '' && isFinite(Number(v)) ? Number(v) : null; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sgn(n, d) { return (n > 0 ? '+' : '') + n.toFixed(d == null ? 0 : d); }
  function inr(n) { var r = Math.round(n); return (r < 0 ? '-' : r > 0 ? '+' : '') + '₹' + Math.abs(r).toLocaleString('en-IN'); }
  function istParts(ms) { var d = new Date(ms + 5.5 * 3600 * 1000); return { date: d.toISOString().slice(0, 10), hm: d.toISOString().slice(11, 16), dow: d.getUTCDay() }; }
  var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  // paper = { pnl:number, limit:number|null, openN:number } or null (no paper account yet)
  // closedHint: true when the page's own status pill (#status-txt) says the market is not LIVE. entryWindow alone is not enough:
  // isSafeEntryWindow() reads the clock only, so on a weekend/holiday it still says 'trade' (Safe Entry).
  function compute(s, nowMs, paper, closedHint) {
    s = s && typeof s === 'object' ? s : {};
    var ew = s.entryWindow && s.entryWindow.status;
    var closed = closedHint === true || ew === 'closed' || ew === 'pre';
    var t = istParts(nowMs == null ? Date.now() : nowMs);
    var when = DAYS[t.dow] + ' ' + t.date.slice(8, 10) + '/' + t.date.slice(5, 7) + ' · ' + t.hm + ' IST';
    var tiles = [], lines = [];

    // 1. Nifty
    var px = num(s.nifty), chg = num(s.change), pct = num(s.changePct);
    if (px !== null && px > 0) {
      var flat = chg === 0 && (pct === null || pct === 0);   // a frozen/closed feed reports 0 change: do not present it as a real move
      var sub = (chg !== null && pct !== null && !(closed && flat)) ? sgn(chg, 0) + ' · ' + sgn(pct, 2) + '%' : '';
      if (closed) sub = (sub ? sub + ' · ' : '') + (ew === 'pre' ? 'pichhla close' : 'aakhri close');
      tiles.push({ k: 'nifty', label: 'Nifty', value: Math.round(px).toLocaleString('en-IN'), sub: sub, tone: chg === null || chg === 0 ? '' : chg > 0 ? 'up' : 'dn' });
    } else tiles.push({ k: 'nifty', label: 'Nifty', value: '--', sub: 'data aa raha hai', tone: '' });

    // 2. Signal
    var sig = s.signal || 'WAIT', conf = num(s.confidence), tq = s.tradeQuality && s.tradeQuality.grade, nt = s.noTrade;
    if (closed) tiles.push({ k: 'sig', label: 'Signal', value: 'Band market', sub: 'entry window band', tone: '' });
    else if (nt && nt.active) tiles.push({ k: 'sig', label: 'Signal', value: 'ABHI TRADE NAHI', sub: 'wajah Insights mein', tone: 'dn' });
    else tiles.push({ k: 'sig', label: 'Signal', value: sig, sub: (conf !== null ? 'confidence ' + Math.round(conf) + '%' : '') + (tq && tq !== '—' ? ' · grade ' + tq : ''), tone: sig === 'BUY CALL' ? 'up' : sig === 'BUY PUT' ? 'dn' : '' });

    // 3. Paper P&L today
    if (paper && num(paper.pnl) !== null) {
      var L = num(paper.limit), p = paper.pnl, psub;
      if (L !== null && L > 0) {
        if (p <= -L) psub = 'LIMIT LAG CHUKA (₹' + Math.round(L).toLocaleString('en-IN') + ')';
        else psub = p < 0 ? 'limit ₹' + Math.round(L).toLocaleString('en-IN') + ' mein se ' + Math.round(-p / L * 100) + '%' : 'limit ₹' + Math.round(L).toLocaleString('en-IN');
      } else psub = 'loss limit set nahi';
      tiles.push({ k: 'paper', label: 'Paper P&L aaj', value: Math.round(p) === 0 ? '₹0' : inr(p), sub: psub, tone: L > 0 && p <= -L ? 'dn' : p > 0 ? 'up' : p < 0 ? 'dn' : '' });
    } else tiles.push({ k: 'paper', label: 'Paper P&L aaj', value: '--', sub: 'paper account shuru nahi', tone: '' });

    // 4. Dynamic levels
    var dl = s.dynamicLevels;
    if (dl && dl.available) {
      var a = num(dl.atr);
      tiles.push({ k: 'dl', label: 'Dynamic levels', value: dl.noTradeZone ? 'H1–L1 ke andar' : 'Edge / bahar', sub: a !== null ? 'ATR ' + a.toFixed(0) + ' pts (session)' : '', tone: '' });
    } else tiles.push({ k: 'dl', label: 'Dynamic levels', value: '--', sub: 'day high/low ka wait', tone: '' });

    // lines
    var dh = s.dataHealth;
    if (dh && typeof dh === 'object') {
      if (dh.healthy === false) {
        var iss = Array.isArray(dh.issues) && dh.issues.length ? dh.issues[0] : null;
        var it = iss && typeof iss === 'object' ? (iss.msg || iss.label || iss.text || '') : (iss || '');
        if (closed) lines.push({ icon: 'ℹ️', tone: '', text: 'Market band hai: ' + (String(it).slice(0, 80) || 'kuch feeds') + ' tab tak nahi aate (normal).' });
        else lines.push({ icon: '⚠️', tone: 'warn', text: 'Data mein dikkat: ' + (String(it).slice(0, 140) || (dh.label || 'Insights → Data Health dekho')) + '.' });
      } else lines.push({ icon: '✅', tone: 'ok', text: 'Data theek hai (Data Health pass).' });
    }
    if (!closed && dl && dl.available) {
      if (dl.noTradeZone) lines.push({ icon: '⚠️', tone: 'warn', text: 'Range-pocket cap lag raha hai: price H1–L1 ke andar hai, confidence 55% se upar nahi jayegi.' });
      else lines.push({ icon: '✅', tone: 'ok', text: 'Range-pocket cap nahi lag raha (price din ke edge ke paas ya bahar).' });
    }
    var mh = s.marketHealth;
    if (mh && num(mh.total) !== null) lines.push({ icon: '📊', tone: '', text: 'Market health ' + Math.round(mh.total) + '/100' + (mh.label ? ' (' + mh.label + ')' : '') + (closed ? ' — band market, purani reading.' : '.') });
    var dte = num(s.daysToExpiry);
    if (dte !== null && dte >= 0 && dte <= 1.5) lines.push({ icon: '⏳', tone: 'warn', text: 'Expiry ' + (dte < 0.5 ? 'aaj' : dte < 1.5 ? 'kal' : 'paas') + ' hai — premium tezi se ghat-badh sakta hai.' });
    if (paper && num(paper.openN) > 0) lines.push({ icon: '📌', tone: '', text: 'Paper account mein ' + paper.openN + ' position khuli hain.' });

    return { show: true, when: when, closed: closed, tiles: tiles, lines: lines };
  }

  function injectCss() {
    if (typeof document === 'undefined' || document.getElementById('ss-css')) return;
    var st = document.createElement('style'); st.id = 'ss-css';
    st.textContent =
      '.ss-box{background:var(--bg2);border:1px solid var(--border);border-radius:12px;padding:10px 12px;margin:6px 0 8px;}' +
      '.ss-hd{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-bottom:8px;}' +
      '.ss-h{font-size:12px;font-weight:700;letter-spacing:1px;font-family:Orbitron,monospace;color:var(--text);}' +
      '.ss-w{font-size:10.5px;color:var(--dim);font-family:"Share Tech Mono",monospace;}' +
      '.ss-g{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:6px;}' +
      '.ss-t{background:rgba(255,255,255,0.04);border-radius:8px;padding:6px 8px;}' +
      '.ss-l{font-size:10px;color:var(--dim);letter-spacing:.5px;}' +
      '.ss-v{font-size:15px;font-family:"Share Tech Mono",monospace;color:var(--text);margin-top:1px;}' +
      '.ss-v.up{color:var(--green);}.ss-v.dn{color:var(--red);}' +
      '.ss-s{font-size:10.5px;color:var(--dim);margin-top:1px;}' +
      '.ss-ln{font-size:12px;line-height:1.45;color:var(--dim);margin-top:5px;}.ss-ln.warn{color:var(--amber);}' +
      '.ss-n{font-size:10.5px;color:var(--dim);margin-top:6px;opacity:.8;}';
    document.head.appendChild(st);
  }
  function html(r) {
    return '<div class="ss-box"><div class="ss-hd"><div class="ss-h">AAJ KA SAR-SAAR</div><div class="ss-w">' + esc(r.when) + '</div></div>' +
      '<div class="ss-g">' + r.tiles.map(function (x) { return '<div class="ss-t"><div class="ss-l">' + esc(x.label) + '</div><div class="ss-v ' + esc(x.tone) + '">' + esc(x.value) + '</div><div class="ss-s">' + esc(x.sub) + '</div></div>'; }).join('') + '</div>' +
      r.lines.map(function (x) { return '<div class="ss-ln ' + esc(x.tone) + '">' + x.icon + ' ' + esc(x.text) + '</div>'; }).join('') +
      '<div class="ss-n">Sirf dekhne ke liye — signal, gate, limit ya trade par koi asar nahi.</div></div>';
  }

  // paper account lives in this browser only (vn_paper_v1); realised + open P&L for today via PaperTrade.dayPnl, never written back
  function readPaper(s, nowMs) {
    try {
      var raw = root.localStorage && root.localStorage.getItem('vn_paper_v1'); if (!raw) return null;
      var o = JSON.parse(raw); if (!o || !Array.isArray(o.open) || !Array.isArray(o.closed)) return null;
      var pnl = null;
      if (root.PaperTrade && typeof root.PaperTrade.dayPnl === 'function') pnl = root.PaperTrade.dayPnl(o, num(s && s.nifty), nowMs);
      if (num(pnl) === null) return null;
      return { pnl: pnl, limit: num(o.dayLimit), openN: o.open.length };
    } catch (e) { return null; }
  }
  function render(s) {
    try {
      if (typeof document === 'undefined') return;
      var host = document.getElementById('ss-card'); if (!host) return;
      var now = Date.now();
      var pill = document.getElementById('status-txt');
      var r = compute(s, now, readPaper(s, now), !!pill && pill.textContent !== 'LIVE');
      injectCss();
      host.style.display = 'block';
      host.innerHTML = html(r);
    } catch (e) { try { console.warn('[SarSaar]', e && e.message); } catch (_) {} }
  }

  var api = { compute: compute, render: render };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SarSaar = api;
})(typeof window !== 'undefined' ? window : this);
