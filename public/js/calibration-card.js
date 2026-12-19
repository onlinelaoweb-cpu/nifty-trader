/* "CALIBRATION" card — display only (19 Dec 2026), Track Record tab.
 * Shows what /api/calibration returns: does higher confidence / a time slot / a Dynamic-Levels zone / a VIX band really win more?
 * Loads ONLY when the person presses a period button (no polling, no extra load on the live data path).
 * It never changes a signal, a gate, a mute or a trade. html(d) is pure (loadable in Node for tests); the DOM part never throws into the page. */
(function (root) {
  'use strict';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pct(v) { return v === null || v === undefined ? '--' : v + '%'; }
  function sg(v) { return v === null || v === undefined ? '--' : (v > 0 ? '+' : '') + v + '%'; }

  function table(title, rows) {
    if (!rows || !rows.length) return '<div class="cal-t"><div class="cal-th">' + esc(title) + '</div><div class="cal-n">is hisse ka data nahi.</div></div>';
    return '<div class="cal-t"><div class="cal-th">' + esc(title) + '</div><table class="cal-tb"><tr><th></th><th>trades</th><th>win</th><th>95% range</th><th>SL</th><th>avg result</th></tr>' +
      rows.map(function (r) {
        return '<tr class="' + (r.thin ? 'thin' : '') + '"><td>' + esc(r.key) + (r.thin ? ' <span title="20 se kam trades: natija bharose layak nahi">⚠</span>' : '') + '</td><td>' + esc(r.n) + '</td><td>' + esc(pct(r.winPct)) +
          '</td><td>' + (r.winLo === null ? '--' : esc(r.winLo + '–' + r.winHi + '%')) + '</td><td>' + esc(pct(r.slPct)) + '</td><td class="' + (r.avgResultPct > 0 ? 'up' : r.avgResultPct < 0 ? 'dn' : '') + '">' + esc(sg(r.avgResultPct)) + '</td></tr>';
      }).join('') + '</table></div>';
  }

  function kindsTable(k) {
    if (!k || !k.n) return '';
    return '<div class="cal-t"><div class="cal-th">Direction sahi, premium kyun nahi? Har trade ka haal (' + esc(k.n) + ' trades)</div><table class="cal-tb"><tr><th></th><th>trades</th><th>hissa</th><th>avg result</th></tr>' +
      (k.kinds || []).map(function (r) { return '<tr><td>' + esc(r.key) + '</td><td>' + esc(r.n) + '</td><td>' + esc(pct(r.share)) + '</td><td class="' + (r.avgResultPct > 0 ? 'up' : r.avgResultPct < 0 ? 'dn' : '') + '">' + esc(sg(r.avgResultPct)) + '</td></tr>'; }).join('') + '</table>' +
      '<div class="cal-n">Trade ke dauran premium ka average sabse acha ' + esc(sg(k.avgBestPct)) + ' aur sabse bura ' + esc(sg(k.avgWorstPct)) + ' tak gaya. Jitni badi "Faayda dikha par wapas gaya" wali line, utna exit/theta ka masla; jitni badi "Seedha ulta" wali, utna entry/direction ka masla.</div></div>';
  }
  function bets(i) {
    if (!i || !i.trades) return '';
    var a = i.stats || {}, b = i.byTrades || {};
    return '<div class="cal-n">🔁 ' + esc(i.trades) + ' trades mein se asli alag bets ~' + esc(i.bets) + ' (same din, side, strike, 90 min ke andar dobara = ek hi bet, pehli ginti). Sab trades ka win ' + esc(pct(b.winPct)) + ' · alag bets ka win ' + esc(pct(a.winPct)) + ' (range ' + (a.winLo === null || a.winLo === undefined ? '--' : esc(a.winLo + '–' + a.winHi + '%')) + '). Sach ka sample ' + esc(i.bets) + ' hai, ' + esc(i.trades) + ' nahi.</div>';
  }
  function html(d, days) {
    if (!d || d.success === false) return '<div class="cal-n">Report nahi aayi' + (d && d.error ? ': ' + esc(d.error) : '') + '.</div>';
    if (!d.total) return '<div class="cal-n">Is period mein band hui Main-engine trades nahi mili.</div>';
    var o = d.overall || {};
    var head = '<div class="cal-v ' + esc(d.verdict && d.verdict.code) + '">' + esc(d.verdict && d.verdict.text) + '</div>' +
      '<div class="cal-n">' + esc(d.total) + ' band trades · inme se ' + esc(d.confMatched) + ' ka confidence mila · overall win ' + esc(pct(o.winPct)) + ' (range ' + (o.winLo === null ? '--' : esc(o.winLo + '–' + o.winHi + '%')) + ') · avg result ' + esc(sg(o.avgResultPct)) + '</div>';
    var dg = d.diagnosis || {};
    return head + bets(d.independent) + table('Confidence ke hisaab se', d.byConfidence) + table('Time slot (IST)', d.byTime) + table('Entry window (app ka label)', d.byWindow) + table('Dynamic Levels zone', d.byZone) + table('VIX', d.byVix) + kindsTable(dg.kinds) + table('Expiry se kitne din pehle (approx, holiday ignore)', dg.byDte) + table('Usi din band ya raat ko carry', dg.byCarry) + table('Strike spot se kitna door', dg.byStrike) +
      '<div class="cal-n">Win = target hit ya +30% tak pahunchi. ⚠ = 20 se kam trades. Sirf dekhne ke liye: koi rule, gate ya signal isse nahi badalta. Natija dekh ke rules badalna overfitting hai, pehle zyada data jama karo.</div>';
  }

  function injectCss() {
    if (typeof document === 'undefined' || document.getElementById('cal-css')) return;
    var st = document.createElement('style'); st.id = 'cal-css';
    st.textContent = '#cal-card{margin-bottom:14px}.cal-box{border:1px solid rgba(255,255,255,0.1);border-radius:10px;padding:10px}.cal-hd{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px}' +
      '.cal-h{font-size:11px;color:var(--dim);letter-spacing:.5px}.cal-b{display:flex;gap:4px}.cal-b button{padding:3px 8px;font-size:11px}' +
      '.cal-v{font-size:12.5px;line-height:1.45;color:var(--text);margin-bottom:6px}.cal-v.inverted{color:var(--red)}.cal-v.works{color:var(--green)}.cal-v.maybe,.cal-v.flat,.cal-v.few,.cal-v.noisy{color:var(--amber)}' +
      '.cal-n{font-size:10.5px;color:var(--dim);line-height:1.4;margin-top:6px;opacity:.85}.cal-t{margin-top:10px}.cal-th{font-size:11px;color:var(--dim);margin-bottom:3px}' +
      '.cal-tb{width:100%;border-collapse:collapse;font-size:11.5px;font-family:"Share Tech Mono",monospace}.cal-tb th{font-weight:400;color:var(--dim);text-align:right;padding:2px 4px;font-size:10px}.cal-tb th:first-child,.cal-tb td:first-child{text-align:left}' +
      '.cal-tb td{text-align:right;padding:2px 4px;border-top:1px solid rgba(255,255,255,0.05)}.cal-tb tr.thin td{opacity:.6}.cal-tb td.up{color:var(--green)}.cal-tb td.dn{color:var(--red)}';
    document.head.appendChild(st);
  }
  var cur = null, busy = false;
  function draw(body) { var el = document.getElementById('cal-body'); if (el) el.innerHTML = body; }
  function load(days) {
    if (busy || typeof fetch !== 'function') return; busy = true; cur = days; draw('<div class="cal-n">Load ho raha hai…</div>');
    fetch('/api/calibration?days=' + days).then(function (r) { return r.json(); }).then(function (d) { draw(html(d, days)); }).catch(function (e) { draw('<div class="cal-n">Report nahi aayi: ' + esc(e && e.message) + '</div>'); }).then(function () { busy = false; });
  }
  function mount() {
    try {
      if (typeof document === 'undefined') return;
      var host = document.getElementById('cal-card'); if (!host || host.getAttribute('data-ready')) return;
      injectCss(); host.setAttribute('data-ready', '1');
      host.innerHTML = '<div class="cal-box"><div class="cal-hd"><div class="cal-h">🎯 CALIBRATION — kya zyada confidence sach mein zyada jeet deti hai?</div><div class="cal-b">' +
        [[30, '30 din'], [90, '90 din'], [0, 'sab']].map(function (p) { return '<button class="tg-btn" data-cal="' + p[0] + '">' + p[1] + '</button>'; }).join('') + '</div></div>' +
        '<div id="cal-body"><div class="cal-n">Upar se period dabao. Ye Main-engine ki band hui trades ko confidence, time, zone aur VIX ke hisaab se todta hai.</div></div></div>';
      host.addEventListener('click', function (ev) { var b = ev.target && ev.target.closest ? ev.target.closest('[data-cal]') : null; if (b) load(parseInt(b.getAttribute('data-cal'), 10)); });
    } catch (e) { try { console.warn('[Calibration]', e && e.message); } catch (_) {} }
  }
  if (typeof document !== 'undefined') { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount(); }

  var api = { html: html, table: table, mount: mount };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CalibrationCard = api;
})(typeof window !== 'undefined' ? window : this);
