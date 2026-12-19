/* "Mera Trade" tab — read-only review of the owner's own broker tradebook.
   The data is NOT in this repo (public). It is served by /api/my-trade-review (behind the app token) from a private server variable.
   Display only: touches no signal, gate, journal or Nifty data. */
(function () {
  'use strict';
  var D = null, hb = 'all', from = '2026-10-10', phase = 'profit', busy = false, upMsg = '', rFrom = '', rTo = '';
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function inr(n) { var a = Math.abs(Math.round(n)); return (n < 0 ? '−' : n > 0 ? '+' : '') + '₹' + a.toLocaleString('en-IN'); }
  function kfmt(v) { return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1) + 'K'; }
  var G = 'var(--green)', R = 'var(--red)', DIM = 'var(--dim)';


  // Interactivity: touch / hover on a chart shows the exact value (readout line) and a crosshair. Display only.
  function dyn(svg, kind, pts, g) {
    svg = svg.replace('<svg ', '<svg data-k="' + kind + '" data-g="' + esc(JSON.stringify(g)) + '" data-p="' + esc(JSON.stringify(pts)) + '" ')
      .replace('style="display:block"', 'style="display:block;touch-action:pan-y;cursor:crosshair"');
    svg = svg.replace('</svg>', '<line class="mt-x" x1="0" x2="0" y1="0" y2="' + g.h + '" stroke="#ffbb00" stroke-width="1" stroke-dasharray="2 2" style="display:none;pointer-events:none"/></svg>');
    return svg + '<div class="mt-ro" style="font-size:12px;color:' + DIM + ';min-height:18px;margin-top:4px">👆 Chart par touch / hover karke exact value dekho</div>';
  }
  // Maximise: full-screen overlay with a copy of the chart (same hover readout). Display only.
  function openMax(svg) {
    var ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;inset:0;z-index:99999;background:var(--bg,#0b0f14);padding:12px;overflow:auto;display:flex;flex-direction:column';
    var tt = svg.closest('[data-mtc]'); var title = tt ? tt.getAttribute('data-mtc') : 'Chart';
    ov.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><b style="color:var(--bright);font-size:14px">' + esc(title) + '</b>' +
      '<button class="mt-close" style="padding:7px 12px;border-radius:8px;border:1px solid var(--border);background:transparent;color:var(--bright);font-size:13px;cursor:pointer">✕ Band karo</button></div>' +
      '<div style="flex:1;display:flex;flex-direction:column;justify-content:center"></div>' +
      '<div style="font-size:11px;color:' + DIM + ';margin-top:6px">💡 Phone ko landscape mein ghumao for bada view.</div>';
    var box = ov.children[1], c = svg.cloneNode(true);
    c.setAttribute('width', '100%'); c.style.maxHeight = 'calc(100vh - 130px)';
    box.appendChild(c);
    var ro = document.createElement('div'); ro.className = 'mt-ro'; ro.style.cssText = 'font-size:13px;color:' + DIM + ';min-height:20px;margin-top:6px';
    ro.textContent = '👆 Chart par touch / hover karke exact value dekho'; box.appendChild(ro);
    var prevOv = document.body.style.overflow; document.body.style.overflow = 'hidden';
    function close() { ov.remove(); document.body.style.overflow = prevOv; document.removeEventListener('keydown', esck); }
    function esck(e) { if (e.key === 'Escape') close(); }
    ov.querySelector('.mt-close').addEventListener('click', close);
    document.addEventListener('keydown', esck);
    document.body.appendChild(ov);
    bindCharts(box, true);
  }
  function bindCharts(host, inMax) {
    host.querySelectorAll('svg[data-k]').forEach(function (svg) {
      if (!inMax) {
        var mb = document.createElement('button'); mb.type = 'button'; mb.textContent = '⤢ Bada karo';
        mb.style.cssText = 'padding:3px 8px;border-radius:7px;border:1px solid var(--border);background:transparent;color:' + DIM + ';font-size:11px;cursor:pointer';
        mb.addEventListener('click', function () { openMax(svg); });
        var wr = document.createElement('div'); wr.style.cssText = 'text-align:right;margin:0 0 4px'; wr.appendChild(mb); svg.parentNode.insertBefore(wr, svg);
      }
      var g = JSON.parse(svg.getAttribute('data-g')), pts = JSON.parse(svg.getAttribute('data-p'));
      var ro = svg.nextElementSibling, xl = svg.querySelector('.mt-x');
      function at(ev) {
        if (!pts.length) return;
        var r = svg.getBoundingClientRect(); if (!r.width) return;
        var vx = (ev.clientX - r.left) / r.width * g.w, i, cx;
        if (g.k === 'line') { i = Math.round((vx - g.pl) / g.iw * (pts.length - 1)); cx = g.pl + (pts.length === 1 ? g.iw / 2 : i * g.iw / (pts.length - 1)); }
        else { var sl = g.iw / pts.length; i = Math.floor((vx - g.pl) / sl); cx = g.pl + sl * (i + 0.5); }
        i = Math.max(0, Math.min(pts.length - 1, i));
        if (g.k === 'line') cx = g.pl + (pts.length === 1 ? g.iw / 2 : i * g.iw / (pts.length - 1)); else cx = g.pl + g.iw / pts.length * (i + 0.5);
        xl.setAttribute('x1', cx); xl.setAttribute('x2', cx); xl.style.display = '';
        var p = pts[i], col = p[1] >= 0 ? G : R, t;
        if (g.k === 'line') t = '<b>' + esc(p[0]) + '</b> · cumulative <b style="color:' + col + '">' + inr(p[1]) + '</b> · us din <b style="color:' + (p[2] >= 0 ? G : R) + '">' + inr(p[2]) + '</b>';
        else if (g.k === 'day') t = '<b>' + esc(p[0]) + '</b> · net <b style="color:' + col + '">' + inr(p[1]) + '</b>';
        else t = '<b>' + esc(p[0]) + '</b> · <b style="color:' + col + '">' + (p[1] >= 0 ? '+' : '−') + '₹' + Math.abs(p[1]).toFixed(1) + 'K</b> · ' + p[2] + '% jeet';
        ro.innerHTML = t;
      }
      svg.addEventListener('pointermove', at); svg.addEventListener('pointerdown', at);
    });
  }

  function lineChart(vals, labels, w, h, nets) {
    if (!vals.length) return '';
    var pl = 8, pr = 8, pt = 16, pb = 20, iw = w - pl - pr, ih = h - pt - pb;
    var mn = Math.min(0, Math.min.apply(null, vals)), mx = Math.max(0, Math.max.apply(null, vals));
    if (mx === mn) mx = mn + 1;
    var X = function (i) { return pl + (vals.length === 1 ? iw / 2 : i * iw / (vals.length - 1)); };
    var Y = function (v) { return pt + ih - (v - mn) / (mx - mn) * ih; };
    var d = vals.map(function (v, i) { return (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); }).join(' ');
    var peak = 0; vals.forEach(function (v, i) { if (v > vals[peak]) peak = i; });
    var last = vals.length - 1, up = vals[last] >= 0;
    var s = '<svg viewBox="0 0 ' + w + ' ' + h + '" width="100%" style="display:block">';
    s += '<line x1="' + pl + '" x2="' + (w - pr) + '" y1="' + Y(0).toFixed(1) + '" y2="' + Y(0).toFixed(1) + '" stroke="#555" stroke-dasharray="3 3"/>';
    s += '<path d="' + d + ' L' + X(last).toFixed(1) + ' ' + Y(0).toFixed(1) + ' L' + X(0).toFixed(1) + ' ' + Y(0).toFixed(1) + ' Z" fill="' + (up ? 'rgba(0,255,136,.10)' : 'rgba(255,34,68,.10)') + '"/>';
    s += '<path d="' + d + '" pathLength="1" class="mt-draw" fill="none" stroke="' + (up ? '#00e07a' : '#ff4466') + '" stroke-width="2"/>';
    s += '<circle cx="' + X(peak).toFixed(1) + '" cy="' + Y(vals[peak]).toFixed(1) + '" r="3.5" fill="#ffbb00"/>';
    s += '<text x="' + Math.min(Math.max(X(peak), 40), w - 60).toFixed(1) + '" y="' + (Y(vals[peak]) - 6).toFixed(1) + '" fill="#ffbb00" font-size="10" text-anchor="middle">peak ' + inr(vals[peak]) + ' (' + labels[peak] + ')</text>';
    s += '<circle cx="' + X(last).toFixed(1) + '" cy="' + Y(vals[last]).toFixed(1) + '" r="3.5" fill="' + (up ? '#00e07a' : '#ff4466') + '"/>';
    s += '<text x="' + (w - pr) + '" y="' + (h - 5) + '" fill="#9ab" font-size="10" text-anchor="end">' + labels[last] + ' · ' + inr(vals[last]) + '</text>';
    s += '<text x="' + pl + '" y="' + (h - 5) + '" fill="#9ab" font-size="10">' + labels[0] + '</text></svg>';
    return dyn(s, 'line', vals.map(function (v, i) { return [labels[i], Math.round(v), nets ? nets[i] : 0]; }), { k: 'line', w: w, h: h, pl: pl, iw: iw });
  }

  function dayBars(vals, labels, w, h) {
    var pl = 6, pr = 6, pt = 8, pb = 20, iw = w - pl - pr, ih = h - pt - pb;
    var mn = Math.min(0, Math.min.apply(null, vals)), mx = Math.max(0, Math.max.apply(null, vals));
    var Y = function (v) { return pt + ih - (v - mn) / (mx - mn) * ih; };
    var bw = iw / vals.length, s = '<svg viewBox="0 0 ' + w + ' ' + h + '" width="100%" style="display:block">';
    s += '<line x1="' + pl + '" x2="' + (w - pr) + '" y1="' + Y(0).toFixed(1) + '" y2="' + Y(0).toFixed(1) + '" stroke="#555"/>';
    var lastMonth = '';
    vals.forEach(function (v, i) {
      var x = pl + i * bw, y0 = Y(0), y1 = Y(v);
      s += '<rect x="' + (x + 0.5).toFixed(1) + '" y="' + Math.min(y0, y1).toFixed(1) + '" width="' + Math.max(bw - 1, 1).toFixed(1) + '" height="' + Math.max(Math.abs(y1 - y0), 0.8).toFixed(1) + '" fill="' + (v >= 0 ? '#00e07a' : '#ff4466') + '"/>';
      var mo = labels[i].slice(3);
      if (mo !== lastMonth) { lastMonth = mo; s += '<text x="' + x.toFixed(1) + '" y="' + (h - 5) + '" fill="#9ab" font-size="9">' + labels[i] + '</text>'; }
    });
    return dyn(s + '</svg>', 'day', vals.map(function (v, i) { return [labels[i], Math.round(v)]; }), { k: 'day', w: w, h: h, pl: pl, iw: iw });
  }

  function catBars(rows, w, h) {   // rows: [label, valueK, win%]
    var pl = 6, pr = 6, pt = 16, pb = 34, iw = w - pl - pr, ih = h - pt - pb;
    var vs = rows.map(function (r) { return r[1]; });
    var mn = Math.min(0, Math.min.apply(null, vs)), mx = Math.max(0, Math.max.apply(null, vs));
    if (mx === mn) mx = mn + 1;
    var Y = function (v) { return pt + ih - (v - mn) / (mx - mn) * ih; };
    var slot = iw / rows.length, bw = Math.min(slot * 0.62, 38);
    var s = '<svg viewBox="0 0 ' + w + ' ' + h + '" width="100%" style="display:block">';
    s += '<line x1="' + pl + '" x2="' + (w - pr) + '" y1="' + Y(0).toFixed(1) + '" y2="' + Y(0).toFixed(1) + '" stroke="#555"/>';
    rows.forEach(function (r, i) {
      var cx = pl + slot * (i + 0.5), y0 = Y(0), y1 = Y(r[1]), top = Math.min(y0, y1);
      s += '<rect x="' + (cx - bw / 2).toFixed(1) + '" y="' + top.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(Math.abs(y1 - y0), 1).toFixed(1) + '" rx="2" fill="' + (r[1] >= 0 ? '#00e07a' : '#ff4466') + '"/>';
      s += '<text x="' + cx.toFixed(1) + '" y="' + (r[1] >= 0 ? top - 3 : top + Math.abs(y1 - y0) + 10).toFixed(1) + '" fill="#cde" font-size="10" text-anchor="middle">' + kfmt(r[1]) + '</text>';
      s += '<text x="' + cx.toFixed(1) + '" y="' + (h - 18) + '" fill="#9ab" font-size="9.5" text-anchor="middle">' + esc(r[0]) + '</text>';
      s += '<text x="' + cx.toFixed(1) + '" y="' + (h - 6) + '" fill="' + (r[2] >= 65 ? '#00e07a' : r[2] >= 50 ? '#ffbb00' : '#ff4466') + '" font-size="9.5" text-anchor="middle">' + r[2] + '% jeet</text>';
    });
    return dyn(s + '</svg>', 'cat', rows.map(function (r) { return [r[0], r[1], r[2]]; }), { k: 'cat', w: w, h: h, pl: pl, iw: iw });
  }


  // Multi-broker history: daily P&L of earlier brokers (private data from ledgers / tradebooks) + live Stoxkart days.
  function historyCard() {
    var Hh = D.history; if (!Hh || !Hh.brokers) return '';
    var sets = Hh.brokers.map(function (b) { return { name: b.name, days: b.days }; });
    sets.push({ name: 'Stoxkart', days: D.daily });
    var names = ['all'].concat(sets.map(function (s) { return s.name; }));
    var pick = hb === 'all' ? sets : sets.filter(function (s) { return s.name === hb; });
    var m = {}; pick.forEach(function (s) { s.days.forEach(function (x) { m[x[0]] = (m[x[0]] || 0) + x[1]; }); });
    var days = Object.keys(m).sort().map(function (d) { return [d, m[d]]; });
    if (!days.length) return '';
    var cum = 0, cv = days.map(function (x) { cum += x[1]; return cum; });
    var lb = days.map(function (x) { return x[0].slice(8) + '/' + x[0].slice(5, 7) + '/' + x[0].slice(2, 4); });
    var tot = cum, win = days.filter(function (x) { return x[1] > 0; }).length;
    var mo = {}; days.forEach(function (x) { var k = x[0].slice(0, 7), o = mo[k] || (mo[k] = [0, 0, 0]); o[0] += x[1]; o[1]++; if (x[1] > 0) o[2]++; });
    var rows = Object.keys(mo).sort().map(function (k) { var o = mo[k]; return [k.slice(5) + '/' + k.slice(2, 4), Math.round(o[0] / 100) / 10, Math.round(100 * o[2] / o[1])]; });
    var segHtml = '<table style="width:100%;border-collapse:collapse;font-size:12px"><tr style="color:' + DIM + '"><td>Broker</td><td style="text-align:right">Net</td><td style="text-align:right">Din</td></tr>' +
      sets.map(function (s) { var t = s.days.reduce(function (a, x) { return a + x[1]; }, 0); return '<tr style="border-top:1px solid rgba(255,255,255,.06)"><td style="padding:4px 0">' + esc(s.name) + '</td><td style="text-align:right;color:' + (t >= 0 ? G : R) + '">' + inr(t) + '</td><td style="text-align:right;color:' + DIM + '">' + s.days.length + '</td></tr>'; }).join('') + '</table>';
    var b = '<div style="display:flex;gap:6px;flex-wrap:wrap;margin:0 0 8px">' + names.map(function (n) {
      var on = n === hb; return '<button data-hb="' + esc(n) + '" style="padding:6px 9px;border-radius:8px;border:1px solid ' + (on ? 'var(--accent)' : 'var(--border)') + ';background:' + (on ? 'rgba(129,140,248,.18)' : 'transparent') + ';color:' + (on ? 'var(--bright)' : DIM) + ';font-size:11.5px;cursor:pointer">' + (n === 'all' ? 'Sab' : esc(n)) + '</button>'; }).join('') + '</div>';
    b += '<div style="font-size:12px;margin:0 0 6px">' + days[0][0] + ' → ' + days[days.length - 1][0] + ' · <b style="color:' + (tot >= 0 ? G : R) + '">' + inr(tot) + '</b> · ' + days.length + ' din</div>';
    b += lineChart(cv, lb, 360, 190, days.map(function (x) { return Math.round(x[1]); }));
    b += '<div style="font-size:12px;font-weight:700;margin:12px 0 4px;color:var(--bright)">Mahine-wise net</div>' + catBars(rows, Math.max(360, rows.length * 34), 190);
    b += '<div style="font-size:12px;font-weight:700;margin:12px 0 4px;color:var(--bright)">Broker-wise</div>' + segHtml;
    b += '<div style="font-size:11px;color:' + DIM + ';line-height:1.5;margin-top:8px">' + esc(Hh.note || '') + '</div>';
    if (hb === 'all') b += '<div style="font-size:11px;color:' + DIM + ';line-height:1.5;margin-top:6px">Upar "Ab tak kul kitna gaya" (deposit − withdraw / realised) aur is chart/table (din-wise bill, FIFO) ka total alag tareeke se bante hain, isliye broker-wise kuch hazaar ka farak dikhta hai; kul total lagbhag barabar rehta hai.</div>';
    return card('📚 Poori history — Aug 2024 se aaj tak', b);
  }


  // 19 Dec — drawdown, win/loss size, streaks and "the day after" (display only; pure maths lives in my-trade-stats.js).
  function insightCards(days, lb) {
    var S = window.MyTradeStats, A = S && S.analyze(days);
    if (!A) return '';
    var dmy = function (d) { return d ? d.slice(8) + '/' + d.slice(5, 7) : 'shuru'; };
    var tl = function (t, v, c, sub) { return '<div style="background:var(--bg2);border:1px solid var(--border);border-radius:10px;padding:8px;text-align:center"><div style="font-size:10px;color:' + DIM + '">' + esc(t) + '</div><div style="font-size:13px;font-weight:700;color:' + (c || 'var(--bright)') + '">' + esc(v) + '</div>' + (sub ? '<div style="font-size:10px;color:' + DIM + '">' + esc(sub) + '</div>' : '') + '</div>'; };
    var grid = function (a) { return '<div style="display:grid;grid-template-columns:repeat(2,1fr);gap:6px;margin-bottom:8px">' + a.join('') + '</div>'; };
    var note = function (t) { return '<div style="font-size:11px;color:' + DIM + ';line-height:1.5;margin-top:8px">' + t + '</div>'; };
    var out = '';
    // 1) drawdown
    var m = A.maxDD, lu = A.longestUnderwater, cur = A.current;
    out += card('🧊 Peak se kitna neeche (drawdown)',
      grid([
        tl('Sabse bada drawdown', inr(m.value), m.value < 0 ? R : G, m.value < 0 ? dmy(m.peakDate) + ' → ' + dmy(m.troughDate) : ''),
        tl('Abhi peak se', cur.atPeak ? 'Peak par' : inr(cur.dd), cur.atPeak ? G : R, cur.atPeak ? '' : cur.sincePeakDays + ' trading din se'),
        tl('Sabse bada drawdown wapas bhara?', m.value === 0 ? '—' : m.recoverDate ? 'Haan, ' + m.days + ' din mein' : 'Nahi abhi tak', m.recoverDate ? G : '#ffbb00', m.recoverDate ? dmy(m.recoverDate) + ' ko' : m.value ? m.days + ' din se' : ''),
        tl('Sabse lamba neeche rehne ka daur', lu.days + ' trading din', 'var(--bright)', lu.recovered ? 'wapas bhar gaya' : 'abhi bhi chal raha')
      ]) +
      dayBars(A.series.map(function (x) { return x[1]; }), lb, 360, 110) +
      note('Har bar = us din ka cumulative P&L, apne ab tak ke peak se kitna neeche. Jitna lamba laal daur, utna der se recover. Peak = is period ki shuruaat se ab tak ka sabse upar ka cumulative.'));
    // 2) win vs loss size
    var z = A.size;
    if (z.avgWin !== null && z.avgLoss !== null) {
      out += card('⚖️ Jeet vs haar ka size', grid([
          tl('Jeetne wale din', z.winPct + '%', G, z.wins + ' / ' + z.n + ' din'),
          tl('Break-even ke liye chahiye', z.breakEvenWinPct + '%', z.above ? G : R, z.above ? 'abhi us se upar' : 'abhi us se neeche'),
          tl('Avg jeet ka din', inr(z.avgWin), G),
          tl('Avg haar ka din', inr(-z.avgLoss), R, 'haar jeet se ' + (z.avgLoss / z.avgWin).toFixed(1) + 'x badi')
        ]) +
        '<div style="font-size:12.5px;line-height:1.6;color:var(--text)">' + (z.above
          ? 'Itne size (jeet ' + inr(z.avgWin) + ', haar ' + inr(-z.avgLoss) + ') par break-even ke liye ' + z.breakEvenWinPct + '% din jeetne chahiye; aap ' + z.winPct + '% jeet rahe ho, yani abhi us se upar.'
          : 'Itne size par break-even ke liye ' + z.breakEvenWinPct + '% din jeetne chahiye; aap ' + z.winPct + '% jeet rahe ho, yani abhi us se neeche.') +
        ' Ek din ka average: ' + inr(z.expectancy) + '.</div>' +
        note('Break-even % = avg haar ÷ (avg jeet + avg haar). Jab haar jeet se badi ho to bahut zyada din jeetne padte hain. Sirf is period ke din-ba-din net par; process dekhne ke liye, advice nahi.'));
    }
    // 3) streaks and the day after
    var st = A.streaks, af = A.after;
    var row = function (t, r) { return r && r.n ? '<tr style="border-top:1px solid rgba(255,255,255,.06)"><td style="padding:5px 0">' + esc(t) + (r.thin ? ' <span title="8 se kam din: natija bharose layak nahi">⚠</span>' : '') + '</td><td style="text-align:right">' + r.n + '</td><td style="text-align:right">' + r.winPct + '%</td><td style="text-align:right;color:' + (r.avg >= 0 ? G : R) + '">' + inr(r.avg) + '</td></tr>' : ''; };
    out += card('🔁 Streak aur agle din ka haal', grid([
        tl('Sabse lambi jeet ki streak', st.longestWin + ' din', G),
        tl('Sabse lambi haar ki streak', st.longestLoss + ' din', R),
        tl('Abhi', st.current.type === 'flat' ? 'Flat din' : st.current.len + ' din ' + st.current.type, st.current.type === 'jeet' ? G : st.current.type === 'haar' ? R : 'var(--bright)')
      ].concat([''])) +
      '<table style="width:100%;border-collapse:collapse;font-size:12.5px"><tr style="color:' + DIM + '"><td>Agla trading din</td><td style="text-align:right">din</td><td style="text-align:right">jeet</td><td style="text-align:right">avg</td></tr>' +
      row('Jeet ke baad', af.win) + row('Haar ke baad', af.loss) + (af.bigWin ? row('Badi jeet (≥ ' + inr(af.bigWin.threshold) + ') ke baad', af.bigWin) : '') + '</table>' +
      note('"Badi jeet" = jeetne wale dinon mein upar ka chauthai hissa, tabhi dikhti hai jab kam se kam 4 aise din hon. ⚠ = 8 se kam din, ise sirf ishara maano. Agar badi jeet ke baad ka din aksar laal ho to wahi overconfidence ka dhyan rakhne wala pal hai.'));
    return out;
  }

  function card(title, body, sub) {
    return '<div data-mtc="' + esc(String(title).replace(/<[^>]*>/g, '')) + '" style="background:var(--bg2);border:1px solid var(--border);border-radius:12px;padding:12px;margin:0 0 12px;">' +
      '<div style="font-weight:700;color:var(--bright);font-size:13px;letter-spacing:.4px;margin-bottom:' + (sub ? 2 : 8) + 'px">' + title + '</div>' +
      (sub ? '<div style="font-size:11px;color:' + DIM + ';margin-bottom:8px">' + sub + '</div>' : '') + body + '</div>';
  }
  function list(items, col, icon) {
    return '<ul style="margin:0;padding:0;list-style:none">' + items.map(function (t) {
      return '<li style="display:flex;gap:8px;padding:6px 0;border-top:1px solid rgba(255,255,255,.06);font-size:12.5px;line-height:1.45;color:var(--text)"><span style="color:' + col + ';flex:none">' + icon + '</span><span>' + esc(t) + '</span></li>';
    }).join('') + '</ul>';
  }
  function seg(id, opts, cur) {
    return '<div style="display:flex;gap:6px;flex-wrap:wrap;margin:0 0 8px">' + opts.map(function (o) {
      var on = o[0] === cur;
      return '<button data-' + id + '="' + o[0] + '" style="flex:1 1 auto;padding:7px 10px;border-radius:8px;border:1px solid ' + (on ? 'var(--accent)' : 'var(--border)') + ';background:' + (on ? 'rgba(129,140,248,.18)' : 'transparent') + ';color:' + (on ? 'var(--bright)' : DIM) + ';font-size:12px;cursor:pointer">' + o[1] + '</button>';
    }).join('') + '</div>';
  }


  // Range analysis from the uploaded tradebook's lots / episodes (computed in the browser from private data). Same definitions as the static phases.
  function rangeDates() { return (D.extra && D.extra.ntr || []).map(function (x) { return x[0]; }); }
  function presetRange(n) { var ds = rangeDates(); if (!ds.length) return; rTo = ds[ds.length - 1]; rFrom = n ? ds[Math.max(0, ds.length - n)] : ds[0]; }
  function rangePhase() {
    var X = D.extra, a = rFrom, b = rTo;
    var L = X.lots.filter(function (l) { return l[0] >= a && l[0] <= b; });
    var E = X.eps.filter(function (e) { return e[0] >= a && e[0] <= b; });
    var dd2 = D.daily.filter(function (x) { return x[0] >= a && x[0] <= b; });
    var nt = X.ntr.filter(function (x) { return x[0] >= a && x[0] <= b; });
    function grp(keyFn, labels) {
      var m = {}; L.forEach(function (l) { var k = keyFn(l); if (k === null) return; var o = m[k] || (m[k] = [0, 0, 0]); o[0] += l[3]; o[1]++; if (l[3] > 0) o[2]++; });
      return labels.filter(function (lb) { return m[lb[0]]; }).map(function (lb) { var o = m[lb[0]]; return [lb[1], Math.round(o[0] / 100) / 10, Math.round(100 * o[2] / o[1])]; });
    }
    var hrs = [[9, '09:xx'], [10, '10:xx'], [11, '11:xx'], [12, '12:xx'], [13, '13:xx'], [14, '14:xx'], [15, '15:xx']];
    var hold = grp(function (l) { return l[2] < 120 ? 0 : l[2] < 600 ? 1 : l[2] < 1800 ? 2 : 3; }, [[0, '<2 min'], [1, '2-10 min'], [2, '10-30 min'], [3, '30+ min']]);
    var dte = grp(function (l) { return l[4] < 0 ? null : Math.min(l[4], 4); }, [[0, 'Expiry din'], [1, '1 din'], [2, '2 din'], [3, '3 din'], [4, '4+ din']]);
    var w = E.filter(function (e) { return e[1] > 0; }), lo = E.filter(function (e) { return e[1] <= 0; });
    var sum = function (arr) { return arr.reduce(function (t, e) { return t + e[1]; }, 0); };
    var worst = E.reduce(function (m, e) { return e[1] < m ? e[1] : m; }, 0);
    var net = dd2.reduce(function (t, x) { return t + x[1]; }, 0), wd = dd2.filter(function (x) { return x[1] > 0; }).length;
    var dn = nt.length ? nt.reduce(function (t, x) { return t + x[1]; }, 0) / nt.length : 0;
    return {
      label: 'Meri range: ' + a.slice(8) + '/' + a.slice(5, 7) + ' – ' + b.slice(8) + '/' + b.slice(5, 7) + ' · net ' + inr(net) + ' · sabse bada haar ' + inr(worst),
      stats: [['Episodes', String(E.length)], ['Win rate', E.length ? Math.round(100 * w.length / E.length) + '%' : '-'], ['Avg jeet', w.length ? inr(sum(w) / w.length) : '-'],
        ['Avg haar', lo.length ? inr(sum(lo) / lo.length) : '-'], ['Jeet wale din', wd + ' / ' + dd2.length], ['Trades/din', dn.toFixed(1)]],
      hour: grp(function (l) { return l[1]; }, hrs), hold: hold, dte: dte, empty: !L.length
    };
  }

  function render() {
    var host = $('mt-root'); if (!host || !D) return;
    var days = D.daily.filter(function (x) { return x[0] >= from; });
    var cum = 0, cv = days.map(function (x) { cum += x[1]; return cum; });
    var lb = days.map(function (x) { return x[0].slice(8) + '/' + x[0].slice(5, 7); });
    var tot = D.daily.reduce(function (a, x) { return a + x[1]; }, 0);
    var win = days.filter(function (x) { return x[1] > 0; }).length;
    if (phase === 'range' && !D.extra) phase = 'profit';
    if (phase === 'range' && (!rFrom || !rTo)) presetRange(20);
    var ph = phase === 'range' ? rangePhase() : D.phases[phase];
    var h = '';
    h += '<div style="font-size:11px;color:' + DIM + ';margin:0 0 10px;line-height:1.5">' + esc(D.source) + (D.upload ? ' · daily upload se ' + esc(D.upload.to) + ' tak update' : '') + '. Sirf record, signals ya trades par koi asar nahi. Advice nahi.</div>';
    if (D.lifetime && D.lifetime.brokers) {
      var L = D.lifetime, rows = '', lt = 0;
      // Stoxkart is live (daily uploads keep it current); the other brokers' figures are fixed from their ledgers/statements.
      var stoxLive = D.daily && D.daily.length ? D.daily.reduce(function (a, x) { return a + x[1]; }, 0) : null;
      var rs = function (n) { return '₹' + Math.abs(Math.round(n)).toLocaleString('en-IN'); };
      var sg = function (n) { return (n < 0 ? '−' : '+') + rs(n); };
      L.brokers.forEach(function (b) {
        var net = (b.name === 'Stoxkart' && stoxLive != null) ? stoxLive : -b.loss;   // net P&L: negative = loss
        lt += net;
        rows += '<tr><td style="padding:5px 6px"><b>' + esc(b.name) + '</b><div style="font-size:10px;color:' + DIM + '">' + esc(b.period) + ' · ' + esc(b.how) + '</div></td><td style="padding:5px 6px;text-align:right;color:' + (net < 0 ? R : G) + ';white-space:nowrap">' + sg(net) + '</td></tr>';
      });
      rows += '<tr style="border-top:1px solid var(--border)"><td style="padding:6px"><b>Total</b></td><td style="padding:6px;text-align:right;color:' + (lt < 0 ? R : G) + ';font-weight:700">' + sg(lt) + '</td></tr>';
      var ins = '';
      (L.insights || []).forEach(function (s) {
        ins += '<div style="margin-top:10px"><div style="font-size:12px;font-weight:700;color:' + (s.c === 'g' ? G : s.c === 'r' ? R : 'inherit') + '">' + esc(s.t) + '</div>' +
          s.items.map(function (x) { return '<div style="font-size:12px;color:' + DIM + ';line-height:1.5;padding-left:10px">• ' + esc(x) + '</div>'; }).join('') + '</div>';
      });
      rows = rows + '';
      h += card('🧾 Ab tak kul kitna gaya (sab brokers)', '<table style="width:100%;border-collapse:collapse;font-size:12px">' + rows + '</table><div style="font-size:11px;color:' + DIM + ';line-height:1.5;margin-top:8px">' + esc(L.note || '') + '</div>' + ins);
    }
    h += historyCard();
    var up = D.upload, upTxt = up ? ('Last upload: ' + esc(up.from) + ' → ' + esc(up.to) + ' · ' + up.trades + ' trades · ' + up.tradingDays + ' din · net ' + inr(up.total) + (up.warnings && up.warnings.length ? '<br>⚠️ ' + up.warnings.map(esc).join('<br>⚠️ ') : '')) : 'Abhi koi upload nahi. Data 15 Dec tak ka (analysis wala).';
    h += card('⬆️ Naya tradebook upload (CSV / Excel)',
      '<div style="font-size:12px;color:' + DIM + ';line-height:1.5;margin-bottom:8px">' + upTxt + '</div>' +
      '<input type="file" id="mt-file" accept=".csv,.xlsx,.txt" style="display:none">' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap"><button id="mt-up" style="flex:1 1 auto;padding:9px 12px;border-radius:8px;border:1px solid var(--accent);background:rgba(129,140,248,.18);color:var(--bright);font-size:12.5px;cursor:pointer">📂 File chuno aur upload karo</button>' +
      (up ? '<button id="mt-reset" style="padding:9px 12px;border-radius:8px;border:1px solid var(--border);background:transparent;color:' + DIM + ';font-size:12px;cursor:pointer">Upload hatao</button>' : '') + '</div>' +
      '<div id="mt-upmsg" style="font-size:12px;margin-top:8px;line-height:1.5">' + upMsg + '</div>' +
      '<div style="font-size:10.5px;color:' + DIM + ';margin-top:6px;line-height:1.5">Same din ka data naye upload se badal jata hai, purane din bache rehte hain. Sirf din-ba-din P&L, cumulative aur mahine ka hisaab update hota hai. Entry hour / hold time / DTE graphs aur pros-cons 15 Dec ke analysis ke hain. File server par save nahi hoti.</div>');
    var all = 0, peakV = -Infinity, peakD = '', best = D.daily[0], worst = D.daily[0], from10 = 0, c10 = 0;
    D.daily.forEach(function (x) {
      all += x[1]; if (x[0] >= '2026-10-10') { c10 += x[1]; if (c10 > peakV) { peakV = c10; peakD = x[0]; } }
      if (x[1] > best[1]) best = x; if (x[1] < worst[1]) worst = x;
    });
    var dd = function (s) { return s.slice(8) + '/' + s.slice(5, 7); };
    var tile = function (t, v, c) { return '<div style="background:var(--bg2);border:1px solid var(--border);border-radius:10px;padding:8px;text-align:center"><div style="font-size:10px;color:' + DIM + '">' + t + '</div><div style="font-size:13px;font-weight:700;color:' + c + '">' + v + '</div></div>'; };
    h += '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:12px">' +
      tile('Total net (28 Jul se)', inr(all), all >= 0 ? G : R) +
      tile('10 Oct se net', inr(c10), c10 >= 0 ? G : R) +
      tile('Peak (10 Oct se)', inr(peakV) + ' · ' + dd(peakD), G) +
      tile('Peak se ab tak', inr(c10 - peakV), R) +
      tile('Best din', inr(best[1]) + ' · ' + dd(best[0]), G) +
      tile('Worst din', inr(worst[1]) + ' · ' + dd(worst[0]), R) + '</div>';
    h += card('📈 Cumulative net P&L',
      seg('from', [['2026-07-01', '28 Jul se'], ['2026-10-10', '10 Oct se']], from) + lineChart(cv, lb, 360, 190, days.map(function (x) { return x[1]; })) +
      '<div style="font-size:12px;color:' + DIM + ';margin-top:6px">' + days.length + ' din · ' + win + ' jeet / ' + (days.length - win) + ' haar · poora period (28 Jul se): ' + inr(tot) + '</div>');
    h += card('📊 Din ka net P&L', dayBars(days.map(function (x) { return x[1]; }), lb, 360, 130));
    try { h += insightCards(days, lb); } catch (e) { try { console.warn('[MyTrade] insight cards', e && e.message); } catch (_) { } }
    var run = 0;
    var rows = days.map(function (x) { run += x[1]; return [x[0], x[1], run]; }).reverse();
    h += card('🧾 Din-ba-din P&L (naya upar)', '<div style="max-height:320px;overflow:auto"><table style="width:100%;border-collapse:collapse;font-size:12.5px">' +
      '<tr style="color:' + DIM + '"><td>Din</td><td style="text-align:right">Net</td><td style="text-align:right">Cumulative</td></tr>' +
      rows.map(function (r) { return '<tr style="border-top:1px solid rgba(255,255,255,.06)"><td style="padding:5px 0">' + dd(r[0]) + '</td><td style="text-align:right;color:' + (r[1] >= 0 ? G : R) + '">' + inr(r[1]) + '</td><td style="text-align:right;color:' + DIM + '">' + inr(r[2]) + '</td></tr>'; }).join('') + '</table></div>');
    h += card('🗓️ Mahine ka hisaab', '<table style="width:100%;border-collapse:collapse;font-size:12.5px">' +
      '<tr style="color:' + DIM + '"><td>Mahina</td><td style="text-align:right">Net</td><td style="text-align:right">Jeet</td><td style="text-align:right">Haar</td></tr>' +
      D.months.map(function (m) { return '<tr style="border-top:1px solid rgba(255,255,255,.06)"><td style="padding:5px 0">' + m.m + '</td><td style="text-align:right;color:' + (m.net >= 0 ? G : R) + '">' + inr(m.net) + '</td><td style="text-align:right">' + m.win + '</td><td style="text-align:right">' + m.loss + '</td></tr>'; }).join('') + '</table>');
    h += '<div style="font-size:12px;color:' + DIM + ';margin:4px 2px 6px;letter-spacing:1px">PHASE KE HISAAB SE KYA KAAM KIYA</div>';
    h += seg('ph', [['profit', '✅ Profit phase'], ['loss1', '🔻 Aug–Sep'], ['loss2', '🔻 Dec']].concat(D.extra ? [['range', '📆 Meri range']] : []), phase);
    if (phase === 'range') {
      var ip = 'style="padding:6px;border-radius:8px;border:1px solid var(--border);background:var(--bg2);color:var(--bright);font-size:12px"';
      h += '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:0 0 8px"><input type="date" id="mt-rf" value="' + esc(rFrom) + '" ' + ip + '><span style="color:' + DIM + '">→</span><input type="date" id="mt-rt" value="' + esc(rTo) + '" ' + ip + '></div>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;margin:0 0 8px"><button data-pre="10" style="' + 'padding:5px 9px;border-radius:8px;border:1px solid var(--border);background:transparent;color:' + DIM + ';font-size:11.5px;cursor:pointer">Pichhle 10 din</button><button data-pre="20" style="padding:5px 9px;border-radius:8px;border:1px solid var(--border);background:transparent;color:' + DIM + ';font-size:11.5px;cursor:pointer">20 din</button><button data-pre="0" style="padding:5px 9px;border-radius:8px;border:1px solid var(--border);background:transparent;color:' + DIM + ';font-size:11.5px;cursor:pointer">Poora upload</button></div>' +
        '<div style="font-size:10.5px;color:' + DIM + ';margin:0 0 8px">Ye numbers upload ki hui file se auto bante hain. Pros/cons ka text neeche weekly aap likhwate ho.</div>';
    }
    h += '<div style="font-weight:700;color:var(--bright);font-size:13px;margin:2px 0 8px">' + esc(ph.label) + '</div>';
    h += '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:12px">' + ph.stats.map(function (s) {
      return '<div style="background:var(--bg2);border:1px solid var(--border);border-radius:10px;padding:8px;text-align:center"><div style="font-size:10px;color:' + DIM + '">' + esc(s[0]) + '</div><div style="font-size:13px;color:var(--bright);font-weight:700">' + esc(s[1]) + '</div></div>';
    }).join('') + '</div>';
    if (ph.empty) h += '<div style="font-size:12.5px;color:' + DIM + ';padding:10px 0">Is range mein koi band hua trade nahi mila.</div>';
    h += card('⏰ Entry ka samay (₹ hazaar)', catBars(ph.hour, 360, 170));
    h += card('⏱️ Kitni der pakda (₹ hazaar)', catBars(ph.hold, 360, 170), 'Isi phase mein jaldi exit aur der se pakadne ka farak.');
    h += card('📅 Expiry mein kitne din bache the (₹ hazaar)', catBars(ph.dte, 360, 170));
    h += card('✅ Profit journey — Pros', list(D.journeys.profit.pros, G, '✔'));
    h += card('⚠️ Profit journey — Cons (chhupa risk)', list(D.journeys.profit.cons, '#ffbb00', '!'));
    h += card('🔻 Loss journey — Pros (jo tab bhi sahi tha)', list(D.journeys.loss.pros, G, '✔'));
    h += card('❌ Loss journey — Cons (nuksaan ki wajah)', list(D.journeys.loss.cons, R, '✖'));
    h += card('🧭 Apne data se niyam (process, advice nahi)', list(D.rules, '#38bdf8', '→'));
    h += '<div style="font-size:10.5px;color:' + DIM + ';text-align:center;padding:6px 0 14px">Data: ' + esc(D.asOf) + ' tak. Gross P&L tradebook se, charges ka anuman. Not financial advice.</div>';
    host.innerHTML = '<style>.mt-draw{stroke-dasharray:1;stroke-dashoffset:1;animation:mtd 1.1s ease-out forwards}@keyframes mtd{to{stroke-dashoffset:0}}#mt-root rect{transition:opacity .15s}#mt-root rect:hover{opacity:.7}</style>' + h;
    bindCharts(host);
    bindUpload(host);
    host.querySelectorAll('[data-from]').forEach(function (b) { b.onclick = function () { from = b.getAttribute('data-from'); render(); }; });
    var rf = $('mt-rf'), rt = $('mt-rt');
    if (rf) rf.onchange = function () { if (rf.value) { rFrom = rf.value; if (rFrom > rTo) rTo = rFrom; render(); } };
    if (rt) rt.onchange = function () { if (rt.value) { rTo = rt.value; if (rTo < rFrom) rFrom = rTo; render(); } };
    host.querySelectorAll('[data-pre]').forEach(function (b) { b.onclick = function () { presetRange(+b.getAttribute('data-pre')); render(); }; });
    host.querySelectorAll('[data-hb]').forEach(function (b) { b.onclick = function () { hb = b.getAttribute('data-hb'); render(); }; });
    host.querySelectorAll('[data-ph]').forEach(function (b) { b.onclick = function () { phase = b.getAttribute('data-ph'); render(); }; });
  }

  function tokHdr() { var t = ''; try { t = localStorage.getItem('vn_token') || ''; } catch (e) { } return t ? { 'X-App-Token': t } : {}; }
  function setMsg(html) { upMsg = html; var m = $('mt-upmsg'); if (m) m.innerHTML = html; }
  function bindUpload(host) {
    var f = $('mt-file'), b = $('mt-up'), rs = $('mt-reset');
    if (b && f) b.onclick = function () { f.click(); };
    if (f) f.onchange = function () {
      var file = f.files && f.files[0]; if (!file) return;
      if (file.size > 5.5 * 1024 * 1024) { setMsg('<span style="color:' + R + '">File 5 MB se badi hai.</span>'); return; }
      setMsg('<span style="color:' + DIM + '">Upload ho raha hai… ' + esc(file.name) + '</span>');
      file.arrayBuffer().then(function (buf) {
        var hd = tokHdr(); hd['Content-Type'] = 'application/octet-stream';
        return fetch('/api/my-trade-upload', { method: 'POST', headers: hd, body: buf });
      }).then(function (r) { return r.json(); }).then(function (j) {
        if (!j.success) { setMsg('<span style="color:' + R + '">✖ ' + esc(j.msg || 'Upload fail') + '</span>'); return; }
        upMsg = '<span style="color:' + G + '">✔ ' + j.summary.trades + ' trades padhe, ' + j.summary.tradingDays + ' din (' + esc(j.summary.from) + ' → ' + esc(j.summary.to) + '). Net ' + inr(j.summary.total) + '.</span>';
        D = null; load(true);
      }).catch(function (e) { setMsg('<span style="color:' + R + '">✖ Upload nahi hua (' + esc(e.message) + ')</span>'); });
      f.value = '';
    };
    if (rs) rs.onclick = function () {
      fetch('/api/my-trade-upload', { method: 'DELETE', headers: tokHdr() }).then(function (r) { return r.json(); }).then(function (j) {
        upMsg = j.success ? '<span style="color:' + DIM + '">Upload hata diya, purana data wapas.</span>' : '<span style="color:' + R + '">✖ ' + esc(j.msg || 'fail') + '</span>';
        D = null; load(true);
      });
    };
  }

  function load() {
    var host = $('mt-root'); if (!host) return;
    if (D) { render(); return; }
    if (busy) return; busy = true;
    if (!upMsg) host.textContent = 'Load ho raha hai…';
    var tok = ''; try { tok = localStorage.getItem('vn_token') || ''; } catch (e) { }
    fetch('/api/my-trade-review', { headers: tok ? { 'X-App-Token': tok } : {}, cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) { busy = false; if (!j.success) { host.textContent = j.msg || 'Data nahi mila.'; return; } D = j.data; render(); })
      .catch(function (e) { busy = false; host.textContent = 'Load nahi hua (' + e.message + '). Dobara tab kholo.'; });
  }
  window.MyTrade = { load: load };
})();
