/* "COCKPIT" tab — one page with the sections that are looked at most while trading (19 Dec 2026). DISPLAY ONLY.
 * It re-uses numbers the app already computes (the same `s` state object the other tabs read, plus the Order Flow numbers already on the page).
 * Nothing here fetches data, changes a signal, a gate, a mute or a trade. compute() is pure (loadable in Node for tests); render never throws into the page.
 * Mobile: one column, two small tiles per row, decision strip pinned on top. Desktop (>= 900px): three-column grid.
 * Each tile jumps to the full section it summarises. Tiles can be hidden / shown with the gear (kept in localStorage, per browser). */
(function (root) {
  'use strict';
  var HIDE_KEY = 'vn_cockpit_hide_v1';

  function num(v) { return v !== null && v !== undefined && v !== '' && isFinite(Number(v)) ? Number(v) : null; }
  function f(v, d) { var x = num(v); return x === null ? '--' : x.toFixed(d === undefined ? 1 : d); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sg(v, d) { var x = num(v); return x === null ? '--' : (x > 0 ? '+' : '') + x.toFixed(d === undefined ? 0 : d); }
  function arr(v) { return Array.isArray(v) ? v : []; }
  function up(t) { return /BULL|CALL|BUY|UP|ABOVE|OPEN/i.test(String(t || '')) && !/NOT|NO /i.test(String(t || '')); }
  function dn(t) { return /BEAR|PUT|SELL|DOWN|BELOW|CLOSED/i.test(String(t || '')); }
  function toneOf(t) { return up(t) ? 'up' : dn(t) ? 'dn' : ''; }
  function rsiTone(v) { v = num(v); return v === null ? 'dim' : v < 30 ? 'dn' : v > 70 ? 'up' : v > 55 ? 'up' : v < 45 ? 'dn' : 'warn'; }   // same bands as the RSI gauges
  function ageSec(s, now) { var t = s && s.lastUpdated ? Date.parse(s.lastUpdated) : NaN; return isFinite(t) ? Math.max(0, Math.round((now - t) / 1000)) : null; }

  // ctx: { closed:bool, of:{title,bp,sp,delta}|null, sr:{res,sup}|null, now:ms }
  function compute(s, ctx) {
    s = s && typeof s === 'object' ? s : {};
    ctx = ctx || {};
    var now = ctx.now || Date.now(), closed = ctx.closed === true;
    var tiles = [], t;

    // ── 1. Decision strip (the app's own verdict, in one place) ──
    var nt = s.noTrade, tq = s.tradeQuality, mh = s.marketHealth, ew = s.entryWindow || {}, sig = s.signal || 'WAIT';
    var word, tone, why = [];
    if (closed) { word = 'MARKET BAND'; tone = 'dim'; why.push('Neeche aakhri reading hai, live ke liye 09:15 ka wait karo.'); }
    else if (nt && nt.active) {
      word = 'ABHI TRADE NAHI'; tone = 'dn';
      arr(nt.reasons).filter(function (r) { return String(r).indexOf('✅') < 0; }).slice(0, 2).forEach(function (r) { why.push(String(r)); });
    } else if (sig !== 'WAIT' && tq && (tq.grade === 'A+' || tq.grade === 'A')) { word = 'SETUP READY · ' + sig; tone = 'up'; why.push('Grade ' + tq.grade + (tq.sizeHint ? ' · ' + tq.sizeHint : '')); }
    else if (sig !== 'WAIT') { word = 'SETUP BANA · ' + sig; tone = 'warn'; why.push('Grade ' + (tq && tq.grade ? tq.grade : '-') + ' · chhota size ya skip'); }
    else { word = 'WAIT'; tone = 'warn'; why.push('Clean setup nahi.'); }
    var chips = [];
    if (num(s.confidence) !== null && sig !== 'WAIT') chips.push({ t: 'Confidence ' + Math.round(s.confidence) + '%', tone: '' });
    if (tq && tq.grade) chips.push({ t: 'Grade ' + tq.grade, tone: tq.grade === 'A+' || tq.grade === 'A' ? 'up' : tq.grade === 'B' ? 'warn' : 'dn' });
    if (mh && num(mh.total) !== null) chips.push({ t: 'Health ' + Math.round(mh.total) + '/100', tone: mh.total >= 60 ? 'up' : mh.total >= 40 ? 'warn' : 'dn' });
    if (ew.label) chips.push({ t: String(ew.label), tone: closed ? 'dim' : (ew.safe === false ? 'warn' : 'up') });
    var decision = { word: word, tone: tone, why: why, chips: chips };

    // ── 2. Price ──
    var px = num(s.nifty) > 0 ? num(s.nifty) : num(s.lastClose), chg = num(s.change), pct = num(s.changePct);
    var flat = (chg === 0 || chg === null) && (pct === 0 || pct === null);
    var vix = num(s.vix);
    t = { id: 'price', icon: '📊', title: 'NIFTY', big: px === null ? '--' : f(px, 2), tone: closed || flat ? '' : (chg > 0 ? 'up' : chg < 0 ? 'dn' : ''),
      sub: closed && flat ? 'aakhri close' : (chg === null ? '' : sg(chg, 1) + ' (' + sg(pct, 2) + '%)'),
      rows: [['ATM', num(s.atmStrike) !== null ? String(Math.round(s.atmStrike)) : '--', ''], ['Expiry mein', num(s.daysToExpiry) !== null ? f(s.daysToExpiry, 1) + ' din' : '--', ''],
        ['VIX', f(vix, 1), vix === null ? 'dim' : vix > 20 ? 'dn' : vix > 15 ? 'warn' : 'up']], jump: { tab: 'dashboard', id: 'price' } };
    tiles.push(t);

    // ── 3. Bias flip ──
    var bf = s.biasFlip;
    if (bf && typeof bf === 'object') {
      var live = !!bf.live, bw = bf.bias === 'BULL' ? '🟢 CALL' : bf.bias === 'BEAR' ? '🔴 PUT' : 'NEUTRAL';
      var sc = num(bf.score), nf = (bf.factors && bf.factors.length) || 10;
      tiles.push({ id: 'bias', icon: '🧭', title: 'BIAS', big: live ? bw : 'BAND', tone: live ? (bf.bias === 'BULL' ? 'up' : bf.bias === 'BEAR' ? 'dn' : '') : 'dim',
        sub: live ? ('score ' + sg(sc) + '/' + nf + (bf.early ? ' · turn ka shak → ' + (bf.early.toward === 'BULL' ? 'CALL' : 'PUT') : '')) : 'market band, tracking ruki hui', jump: { tab: 'insights', id: 'header-bias' } });
    }

    // ── 4. Regime ──
    var mr = s.marketRegime;
    if (mr) {
      var caution = arr(mr.tags).some(function (x) { return x !== 'NORMAL' && x !== 'TRENDING'; });
      tiles.push({ id: 'regime', icon: '🗺️', title: 'REGIME', big: String(mr.label || '--').slice(0, 40), tone: caution ? 'warn' : '', sub: String(mr.detail || '').slice(0, 110), wide: true, small: true, jump: { tab: 'insights', id: 'ins-regime-wrap' } });
    }

    // ── 5. RSI ──
    var m = s.mtf || {};
    var rs = [['1m', s.rsi], ['5m', m.tf5m && m.tf5m.rsi], ['15m', m.tf15m && m.tf15m.rsi], ['1h', m.tf1h && m.tf1h.rsi]];
    tiles.push({ id: 'rsi', icon: '📉', title: 'RSI', chips: rs.map(function (x) { return { t: x[0] + ' ' + f(x[1], 0), tone: rsiTone(x[1]) }; }), jump: { tab: 'dashboard', id: 'rsi-5m-compare' } });

    // ── 6. Trend: price vs VWAP and EMA9/21 ──
    var cur = px;
    var vw = [['1m', s.vwap], ['5m', m.tf5m && m.tf5m.vwap], ['15m', m.tf15m && m.tf15m.vwap]].map(function (x) {
      var v = num(x[1]); return { t: 'VWAP ' + x[0] + ' ' + (v === null || cur === null ? '--' : (cur >= v ? '▲' : '▼')), tone: v === null || cur === null ? 'dim' : cur >= v ? 'up' : 'dn' };
    });
    var em = [['1m', s.ema9, s.ema21], ['5m', m.tf5m && m.tf5m.ema9, m.tf5m && m.tf5m.ema21], ['15m', m.tf15m && m.tf15m.ema9, m.tf15m && m.tf15m.ema21]].map(function (x) {
      var a = num(x[1]), b = num(x[2]); return { t: 'EMA ' + x[0] + ' ' + (a === null || b === null ? '--' : (a >= b ? '▲' : '▼')), tone: a === null || b === null ? 'dim' : a >= b ? 'up' : 'dn' };
    });
    tiles.push({ id: 'trend', icon: '📐', title: 'TREND', chips: vw.concat(em), jump: { tab: 'dashboard', id: 'vwap-1m-pos' } });

    // ── 7. ADX ──
    var ad = s.adx && typeof s.adx === 'object' ? s.adx : null, av = ad ? num(ad.adx) : null;
    var gateFloor = num(s.adxGate && s.adxGate.floor) !== null ? s.adxGate.floor : 20, gateOpen = av !== null && (av >= gateFloor || !!(s.adxGate && s.adxGate.waived));
    tiles.push({ id: 'adx', icon: '💪', title: 'ADX', big: av === null ? '--' : f(av, 0), tone: av === null ? 'dim' : (gateOpen ? 'up' : 'dn'),
      sub: av === null ? 'warm-up (~35 min candles)' : (gateOpen ? 'gate khula' : 'gate band') + ' · floor ' + gateFloor,
      rows: [['5m', f(m.tf5m && m.tf5m.adx, 0), ''], ['15m', f(m.tf15m && m.tf15m.adx, 0), ''], ['1h', f(m.tf1h && m.tf1h.adx, 0), '']], jump: { tab: 'dashboard', id: 'adx-card' } });

    // ── 8. Options: PCR ──
    tiles.push({ id: 'pcr', icon: '⚖️', title: 'PCR', big: f(s.pcr, 2), tone: toneOf(s.pcrSignal), sub: s.pcrSignal ? String(s.pcrSignal).slice(0, 40) : (closed ? 'market band' : ''),
      rows: [['ATM PCR', f(s.atmPcr, 2), toneOf(s.atmPcrSignal)], ['Max pain', s.maxPain && num(s.maxPain.strike) !== null ? String(Math.round(s.maxPain.strike)) : '--', '']], jump: { tab: 'dashboard', id: 'pcr-sig' } });

    // ── 9. Sequence check ──
    var sq = s.agreementSequence;
    if (sq && typeof sq === 'object') {
      var steps = arr(sq.steps);
      tiles.push({ id: 'seq', icon: '🔗', title: 'SEQUENCE CHECK', wide: true,
        chips: steps.length ? steps.map(function (st) { return { t: st.step + ' ' + st.dir + (sq.failedAt === st.step ? ' ✗' : ''), tone: sq.failedAt === st.step ? 'dn' : st.dir === 'BULL' ? 'up' : st.dir === 'BEAR' ? 'dn' : 'dim' }; }) : [],
        sub: !steps.length ? 'koi active signal nahi' : sq.passed ? '✅ sab factors ek taraf' : '⛔ ' + sq.failedAt + ' par ruka, NO TRADE', tone: !steps.length ? 'dim' : sq.passed ? 'up' : 'dn', jump: { tab: 'insights', id: 'ins-seq-steps' } });
    }

    // ── 10. Contradiction ──
    var cs = s.contradictionScore;
    if (cs && typeof cs === 'object') {
      tiles.push({ id: 'contra', icon: '⚔️', title: 'BULL vs BEAR', wide: true, bar: { l: num(cs.bullWeight) || 0, r: num(cs.bearWeight) || 0 },
        sub: cs.result === 'NO_TRADE' ? '⛔ dono taraf bhaari: NO TRADE' : cs.result === 'BULLISH' ? '✅ Bullish jhukav (+' + cs.diff + '%)' : cs.result === 'BEARISH' ? '✅ Bearish jhukav (' + cs.diff + '%)' : 'Neutral',
        tone: cs.result === 'NO_TRADE' ? 'dn' : cs.result === 'BULLISH' ? 'up' : cs.result === 'BEARISH' ? 'dn' : 'dim', jump: { tab: 'insights', id: 'ins-contra-bull' } });
    }

    // ── 11. Order flow (numbers already on the page) ──
    var of = ctx.of;
    if (of && (of.title || of.bp !== null)) {
      tiles.push({ id: 'of', icon: '🌊', title: 'ORDER FLOW', wide: true, big: of.title || '--', tone: /BUYERS/i.test(of.title || '') ? 'up' : /SELLERS/i.test(of.title || '') ? 'dn' : '',
        bar: of.bp !== null && of.sp !== null ? { l: of.bp, r: of.sp, ll: 'BUY', rl: 'SELL' } : null, sub: of.delta ? 'Day delta ' + of.delta : '', jump: { tab: 'dashboard', id: 'of-verdict' } });
    }

    // ── 12. Levels ──
    var sr = ctx.sr || {}, res = sr.res && num(sr.res.price) !== null ? sr.res.price : null, sup = sr.sup && num(sr.sup.price) !== null ? sr.sup.price : null;
    var dl = s.dynamicLevels;
    tiles.push({ id: 'levels', icon: '📍', title: 'LEVELS', rows: [
      ['Resistance', res === null ? '--' : res + (cur !== null ? ' (+' + Math.round(res - cur) + ')' : ''), 'dn'],
      ['Support', sup === null ? '--' : sup + (cur !== null ? ' (−' + Math.round(cur - sup) + ')' : ''), 'up'],
      ['Day range', dl && dl.available ? (dl.noTradeZone ? 'H1–L1 ke andar' : 'edge / bahar') : '--', dl && dl.available && dl.noTradeZone ? 'warn' : '']], jump: { tab: 'dashboard', id: 'near-res' } });

    // ── 12b. Dynamic levels (H1-H3 / L1-L3 = day high/low +/- 0.5/1.0/1.5 ATR), same numbers as Insights ──
    if (dl && dl.available && num(dl.h1) !== null && num(dl.l1) !== null) {
      var ladder = [['H3', dl.h3, 'dn'], ['H2', dl.h2, 'dn'], ['H1', dl.h1, 'dn']];
      var dist = function (lv) { return cur === null ? '' : ' · ' + (lv - cur >= 0 ? '+' : '−') + Math.abs(Math.round(lv - cur)) + ' pt'; };
      var drows = ladder.map(function (r) { return [r[0], String(r[1]) + dist(r[1]), r[2]]; });
      drows.push(['NIFTY', cur === null ? '--' : f(cur, 1), 'warn']);
      [['L1', dl.l1], ['L2', dl.l2], ['L3', dl.l3]].forEach(function (r) { drows.push([r[0], String(r[1]) + dist(r[1]), 'up']); });
      var atr = num(dl.atr), liveUp = cur !== null && cur > dl.h1, liveDn = cur !== null && cur < dl.l1;
      var dsub = (closed ? 'aakhri reading · ' : '') + (liveUp || dl.aboveH1 ? 'H1 ke upar: candle CLOSE upar rahe tabhi breakout' : liveDn || dl.belowL1 ? 'L1 ke neeche: candle CLOSE neeche rahe tabhi breakdown' : dl.noTradeZone ? 'H1–L1 range pocket: false-breakout risk' : 'range ke kinare (edge zone)');
      drows.push(['Day H / L', f(dl.dayHigh, 0) + ' / ' + f(dl.dayLow, 0), '']);
      drows.push(['ATR(14)', atr === null ? '--' : f(atr, 1), '']);
      tiles.push({ id: 'dyn', icon: '📏', title: 'DYNAMIC LEVELS', wide: true, rows: drows, sub: dsub, tone: liveUp || dl.aboveH1 ? 'up' : liveDn || dl.belowL1 ? 'dn' : dl.noTradeZone ? 'warn' : '', jump: { tab: 'insights', id: 'ins-dynlevels-wrap' } });
    }

    // ── 13. Early momentum ──
    var e = s.earlyMom;
    if (e && typeof e === 'object') {
      var es = e.signal === 'BULL' || e.signal === 'BULLISH' ? 'BULL' : e.signal === 'BEAR' || e.signal === 'BEARISH' ? 'BEAR' : 'NEUTRAL';
      tiles.push({ id: 'em', icon: '⚡', title: 'EARLY MOMENTUM', big: es === 'BULL' ? '▲ BULL' : es === 'BEAR' ? '▼ BEAR' : '— NEUTRAL', tone: es === 'BULL' ? 'up' : es === 'BEAR' ? 'dn' : 'warn', sub: num(e.strength) !== null ? 'strength ' + e.strength : '', jump: { tab: 'dashboard', id: 'em-card' } });
    }

    // ── footer facts ──
    var age = ageSec(s, now), dh = s.dataHealth;
    var foot = { age: age, connected: s.connected !== false, health: dh && dh.healthy === false ? (closed ? 'market band: option chain/PCR nahi aate (normal)' : 'data mein dikkat: ' + String(dh.label || '').replace(/^.*?:\s*/, '').slice(0, 80)) : (dh ? 'data theek' : '') };
    return { decision: decision, tiles: tiles, foot: foot, closed: closed };
  }

  // ───────────────────────────── DOM part ─────────────────────────────
  function readHidden() { try { var v = JSON.parse(localStorage.getItem(HIDE_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
  function writeHidden(a) { try { localStorage.setItem(HIDE_KEY, JSON.stringify(a)); } catch (e) { /* storage is a convenience only */ } }

  function chip(c) { return '<span class="cp-chip ' + esc(c.tone || '') + '">' + esc(c.t) + '</span>'; }
  function tileHtml(t) {
    var h = '<div class="cp-tile' + (t.wide ? ' cp-wide' : '') + '" data-tile="' + esc(t.id) + '" data-tab="' + esc(t.jump ? t.jump.tab : '') + '" data-target="' + esc(t.jump ? t.jump.id : '') + '">' +
      '<div class="cp-th"><span>' + esc(t.icon) + ' ' + esc(t.title) + '</span><span class="cp-go">›</span></div>';
    if (t.big) h += '<div class="cp-big ' + esc(t.tone || '') + (t.small ? ' cp-bigs' : '') + '">' + esc(t.big) + '</div>';
    if (t.sub) h += '<div class="cp-sub ' + (t.big ? '' : esc(t.tone || '')) + '">' + esc(t.sub) + '</div>';
    if (t.bar) h += '<div class="cp-bar"><i class="u" style="width:' + Math.max(0, Math.min(100, t.bar.l)) + '%"></i><i class="d" style="width:' + Math.max(0, Math.min(100, t.bar.r)) + '%"></i></div>' +
      '<div class="cp-barl"><span class="up">' + esc(t.bar.ll || 'BULL') + ' ' + esc(Math.round(t.bar.l)) + '%</span><span class="dn">' + esc(t.bar.rl || 'BEAR') + ' ' + esc(Math.round(t.bar.r)) + '%</span></div>';
    if (t.chips && t.chips.length) h += '<div class="cp-chips">' + t.chips.map(chip).join('') + '</div>';
    if (t.rows && t.rows.length) h += '<div class="cp-rows">' + t.rows.map(function (r) { return '<div><span>' + esc(r[0]) + '</span><b class="' + esc(r[2] || '') + '">' + esc(r[1]) + '</b></div>'; }).join('') + '</div>';
    return h + '</div>';
  }
  function html(c, hidden) {
    hidden = hidden || [];
    var d = c.decision;
    var top = '<div class="cp-dec ' + esc(d.tone) + '"><div class="cp-dw">' + esc(d.word) + '</div>' +
      (d.why.length ? '<div class="cp-dwhy">' + d.why.map(function (w) { return '<div>' + esc(w) + '</div>'; }).join('') + '</div>' : '') +
      (d.chips.length ? '<div class="cp-chips">' + d.chips.map(chip).join('') + '</div>' : '') + '</div>';
    var tiles = c.tiles.filter(function (t) { return hidden.indexOf(t.id) < 0; });
    var foot = '<div class="cp-foot">' + (c.foot.age === null ? '' : 'data ' + c.foot.age + 's purana · ') + (c.foot.connected ? 'feed jura hai' : 'feed toota hua') + (c.foot.health ? ' · ' + esc(c.foot.health) : '') +
      '<br>Sirf dekhne ke liye: signal, gate, limit ya trade par koi asar nahi. Tile dabao to poora section khulta hai.</div>';
    return top + '<div class="cp-grid">' + tiles.map(tileHtml).join('') + '</div>' + foot;
  }

  function injectCss() {
    if (typeof document === 'undefined' || document.getElementById('cp-css')) return;
    var st = document.createElement('style'); st.id = 'cp-css';
    st.textContent = '#cp-root{padding:8px 10px 90px}' +
      '.cp-top{display:flex;justify-content:space-between;align-items:center;margin:2px 2px 8px}.cp-ttl{font-family:Orbitron,monospace;font-size:12px;letter-spacing:2px;color:var(--text)}' +
      '.cp-gear{background:rgba(255,255,255,0.05);border:1px solid var(--border);color:var(--dim);border-radius:10px;padding:4px 10px;font-size:13px;cursor:pointer}' +
      '.cp-pick{display:none;flex-wrap:wrap;gap:6px;margin:0 0 10px}.cp-pick.on{display:flex}.cp-pick label{font-size:12px;border:1px solid var(--border);border-radius:16px;padding:4px 10px;color:var(--dim);cursor:pointer}.cp-pick label.on{color:var(--text);border-color:var(--gold-line,var(--border));background:rgba(255,255,255,0.05)}.cp-pick input{display:none}' +
      '.cp-dec{position:sticky;top:0;z-index:5;border:1px solid var(--border);border-left-width:4px;border-radius:14px;padding:10px 12px;margin-bottom:10px;background:var(--bg2);backdrop-filter:blur(8px)}' +
      '.cp-dec.up{border-color:var(--green)}.cp-dec.dn{border-color:var(--red)}.cp-dec.warn{border-color:var(--amber)}.cp-dec.dim{border-color:var(--border)}' +
      '.cp-dw{font-family:Orbitron,monospace;font-weight:800;font-size:17px;letter-spacing:1.5px}.cp-dec.up .cp-dw{color:var(--green)}.cp-dec.dn .cp-dw{color:var(--red)}.cp-dec.warn .cp-dw{color:var(--amber)}.cp-dec.dim .cp-dw{color:var(--dim)}' +
      '.cp-dwhy{font-size:12.5px;color:var(--text);margin-top:4px;line-height:1.45}' +
      '.cp-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.cp-wide{grid-column:1/-1}' +
      '.cp-tile{background:linear-gradient(180deg,rgba(255,255,255,0.045),rgba(255,255,255,0.02));border:1px solid var(--border);border-radius:14px;padding:9px 10px;cursor:pointer;min-width:0}.cp-tile:active{transform:scale(0.985)}' +
      '.cp-th{display:flex;justify-content:space-between;font-size:10.5px;letter-spacing:1.2px;color:var(--dim);margin-bottom:4px}.cp-go{opacity:.5}' +
      '.cp-big{font-family:"Share Tech Mono",monospace;font-size:21px;font-weight:700;line-height:1.15;color:var(--text);word-break:break-word}.cp-bigs{font-size:15px}' +
      '.up{color:var(--green)}.dn{color:var(--red)}.warn{color:var(--amber)}.dim{color:var(--dim)}.cp-big.up{color:var(--green)}.cp-big.dn{color:var(--red)}.cp-big.warn{color:var(--amber)}' +
      '.cp-sub{font-size:11.5px;color:var(--dim);margin-top:3px;line-height:1.4}.cp-sub.up{color:var(--green)}.cp-sub.dn{color:var(--red)}.cp-sub.warn{color:var(--amber)}' +
      '.cp-chips{display:flex;flex-wrap:wrap;gap:5px;margin-top:5px}.cp-chip{font-family:"Share Tech Mono",monospace;font-size:11.5px;border:1px solid var(--border);border-radius:8px;padding:2px 7px;color:var(--text);background:rgba(255,255,255,0.03)}' +
      '.cp-chip.up{color:var(--green);border-color:rgba(61,220,151,.35)}.cp-chip.dn{color:var(--red);border-color:rgba(255,93,108,.35)}.cp-chip.warn{color:var(--amber);border-color:rgba(232,176,74,.35)}.cp-chip.dim{color:var(--dim)}' +
      '.cp-rows{margin-top:4px;font-size:12px}.cp-rows>div{display:flex;justify-content:space-between;gap:8px;padding:1px 0}.cp-rows span{color:var(--dim)}.cp-rows b{font-family:"Share Tech Mono",monospace;font-weight:600;color:var(--text)}' +
      '.cp-rows b.up{color:var(--green)}.cp-rows b.dn{color:var(--red)}.cp-rows b.warn{color:var(--amber)}.cp-rows b.dim{color:var(--dim)}' +
      '.cp-bar{display:flex;height:9px;border-radius:6px;overflow:hidden;background:rgba(255,255,255,0.06);margin-top:6px}.cp-bar i.u{background:var(--green)}.cp-bar i.d{background:var(--red)}' +
      '.cp-barl{display:flex;justify-content:space-between;font-family:"Share Tech Mono",monospace;font-size:11px;margin-top:3px}' +
      '.cp-foot{font-size:10.5px;color:var(--dim);margin:12px 2px 0;line-height:1.5;text-align:center}' +
      '@media (min-width:900px){#cp-root{padding:14px 18px 40px;max-width:1500px}.cp-grid{grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.cp-dec{position:static;margin-bottom:14px}.cp-grid{grid-auto-flow:dense}.cp-wide{grid-column:auto}.cp-dw{font-size:22px}.cp-big{font-size:26px}.cp-bigs{font-size:17px}.cp-tile:hover{border-color:var(--gold-line,var(--dim))}}' +
      '@media (min-width:1400px){.cp-grid{grid-template-columns:repeat(4,minmax(0,1fr))}}';
    document.head.appendChild(st);
  }

  var _last = null, _tilesAll = [];
  function ofFromDom() {
    try {
      var g = function (id) { var e = document.getElementById(id); return e ? String(e.textContent || '').trim() : ''; };
      var pi = function (v) { var m = /(\d+)\s*%/.exec(v); return m ? Number(m[1]) : null; };
      var title = g('of-vt'), bp = pi(g('of-m-bp')), sp = pi(g('of-m-sp'));
      if (!title || /ready nahi|Data nahi|kam hai|load nahi/i.test(title) && bp === null) return title ? { title: title, bp: null, sp: null, delta: '' } : null;
      return { title: title, bp: bp, sp: sp, delta: g('of-dd') };
    } catch (e) { return null; }
  }
  function ctxNow(s) {
    var stEl = typeof document !== 'undefined' ? document.getElementById('status-txt') : null;
    var cur = Number(s && s.nifty) > 0 ? Number(s.nifty) : Number(s && s.lastClose);
    var sr = null; try { if (typeof root.liveSR === 'function' && cur > 0) sr = root.liveSR(s, cur); } catch (e) { sr = null; }
    return { closed: !!stEl && stEl.textContent !== 'LIVE', of: ofFromDom(), sr: sr, now: Date.now() };
  }
  function panelActive() { var p = typeof document !== 'undefined' ? document.getElementById('panel-cockpit') : null; return !!p && p.classList.contains('active'); }

  function draw() {
    try {
      var host = document.getElementById('cp-root'); if (!host || !_last) return;
      var c = compute(_last, ctxNow(_last)); _tilesAll = c.tiles.map(function (t) { return { id: t.id, title: t.icon + ' ' + t.title }; });
      var hidden = readHidden();
      var keep = host.querySelector('.cp-pick.on') ? true : false;
      host.innerHTML = '<div class="cp-top"><div class="cp-ttl">🎛️ COCKPIT</div><button class="cp-gear" data-gear="1" title="Tiles chuno">⚙ tiles</button></div>' +
        '<div class="cp-pick' + (keep ? ' on' : '') + '">' + _tilesAll.map(function (t) { var on = hidden.indexOf(t.id) < 0; return '<label class="' + (on ? 'on' : '') + '"><input type="checkbox" data-pick="' + esc(t.id) + '"' + (on ? ' checked' : '') + '>' + esc(t.title) + '</label>'; }).join('') + '</div>' + html(c, hidden);
    } catch (e) { try { console.warn('[Cockpit]', e && e.message); } catch (_) { } }
  }
  function go(tab, id) {
    try {
      if (!tab) return;
      if (typeof root.switchTabFromMore === 'function') root.switchTabFromMore(tab);
      setTimeout(function () { try { var e = id ? document.getElementById(id) : null; if (e && e.scrollIntoView) e.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (_) { } }, 350);
    } catch (e) { /* display only */ }
  }
  function mount() {
    try {
      if (typeof document === 'undefined') return;
      var host = document.getElementById('cp-root'); if (!host || host.getAttribute('data-ready')) return;
      injectCss(); host.setAttribute('data-ready', '1');
      host.addEventListener('click', function (ev) {
        var t = ev.target; if (!t || !t.closest) return;
        if (t.closest('[data-gear]')) { var p = host.querySelector('.cp-pick'); if (p) p.classList.toggle('on'); return; }
        var pk = t.closest('[data-pick]'); if (pk) return;
        var tile = t.closest('.cp-tile'); if (tile) go(tile.getAttribute('data-tab'), tile.getAttribute('data-target'));
      });
      host.addEventListener('change', function (ev) {
        var t = ev.target; if (!t || !t.getAttribute || !t.getAttribute('data-pick')) return;
        var id = t.getAttribute('data-pick'), h = readHidden().filter(function (x) { return x !== id; });
        if (!t.checked) h.push(id);
        writeHidden(h); draw();
      });
      var panel = document.getElementById('panel-cockpit');
      if (panel && typeof MutationObserver === 'function') new MutationObserver(function () { if (panelActive()) draw(); }).observe(panel, { attributes: true, attributeFilter: ['class'] });
    } catch (e) { try { console.warn('[Cockpit] mount', e && e.message); } catch (_) { } }
  }
  var lastDraw = 0;
  function render(s) {
    _last = s;
    if (!panelActive()) return;
    var n = Date.now(); if (n - lastDraw < 900) return;   // state can arrive several times a second; the eye cannot tell
    lastDraw = n; draw();
  }
  if (typeof document !== 'undefined') { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount(); }

  var api = { compute: compute, html: html, render: render, mount: mount };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Cockpit = api;
})(typeof window !== 'undefined' ? window : this);
