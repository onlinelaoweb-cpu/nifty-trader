
// Error handler — never let any JS error kill the whole page
window.onerror=function(msg,src,line){console.warn('JS Error:',msg,'at line',line);return true;};
window.addEventListener('unhandledrejection',function(e){console.warn('Unhandled promise:',e.reason);e.preventDefault();});

// ── Desktop layout init ───────────────────────────────────────────────────────
function _initDesktopLayout() {
  if (window.innerWidth < 900) return;

  const TAB_META = [
    { id: 'cockpit',   icon: '🎛️', label: 'COCKPIT' },
    { id: 'dashboard', icon: '📊', label: 'NIFTY LIVE' },
    { id: 'insights',  icon: '🧠', label: 'INSIGHTS' },
    { id: 'breadth',   icon: '📈', label: 'BREADTH' },
    { id: 'paper',     icon: '📝', label: 'PAPER TRADE' },
    { id: 'global',    icon: '🌍', label: 'GLOBAL' },
    { id: 'scanner',   icon: '🔥', label: 'SCANNER' },
    { id: 'tools',     icon: '🔧', label: 'TOOLS' },
    { id: 'journal',   icon: '📔', label: 'JOURNAL' },
    { id: 'crude',     icon: '🛢️', label: 'CRUDE LIVE' },
    { id: 'bitcoin',   icon: '₿', label: 'BITCOIN' },
    { id: 'signalAccuracy', icon: '🎯', label: 'TRACK RECORD' },
    { id: 'mytrade',   icon: '🧾', label: 'MERA TRADE' },
  ];

  // Build sidebar
  const sidebar = document.createElement('nav');
  sidebar.id = 'desktop-sidebar';
  const sideLabel = document.createElement('div');
  sideLabel.className = 'sidebar-label'; sideLabel.textContent = 'NAVIGATION';
  sidebar.appendChild(sideLabel);

  TAB_META.forEach(t => {
    const btn = document.createElement('button');
    btn.className = 'btab' + (t.id === 'cockpit' ? ' active' : '');
    btn.dataset.tab = t.id;
    btn.innerHTML = `<span class="bi">${t.icon}</span>${t.label}`;
    btn.onclick = () => {
      // Mobile nav is now a single collapsible list (no individual btab-<id>
      // buttons left), so every tab routes through switchTabFromMore uniformly.
      switchTabFromMore(t.id);
    };
    sidebar.appendChild(btn);
  });

  // Guard: don't double-init, and ensure panels exist
  if (document.getElementById('desktop-shell')) return;
  // Wrap all panels in content div
  const content = document.createElement('div');
  content.id = 'desktop-content';
  const panels = [...document.querySelectorAll('.panel')];
  if (!panels.length) return; // panels not yet in DOM — abort
  const firstPanel = panels[0];
  firstPanel.parentNode.insertBefore(content, firstPanel);
  panels.forEach(p => content.appendChild(p));

  // Build shell
  const shell = document.createElement('div');
  shell.id = 'desktop-shell';
  content.parentNode.insertBefore(shell, content);
  shell.appendChild(sidebar);
  shell.appendChild(content);

  // Sync sidebar active state on tab switch — patch switchTab (called after DOMContentLoaded so switchTab is defined)
  const _sidebarSyncTab = (id) => {
    sidebar.querySelectorAll('.btab').forEach(b => b.classList.toggle('active', b.dataset.tab === id));
  };
  const _orig = window.switchTab;
  window.switchTab = function(id, btn) {
    _orig && _orig(id, btn);
    _sidebarSyncTab(id);
  };

  // Re-run on resize crossing breakpoint
  window.addEventListener('resize', () => {
    if (window.innerWidth < 900 && document.getElementById('desktop-shell')) location.reload();
  });
}
// Call after DOM is ready so panels exist to wrap
document.addEventListener('DOMContentLoaded', _initDesktopLayout);

// PWA — only register sw.js if it actually exists (Railway may not have it)
if('serviceWorker' in navigator){
  fetch('/sw.js',{method:'HEAD'}).then(r=>{
    if(r.ok) navigator.serviceWorker.register('/sw.js').catch(()=>{});
  }).catch(()=>{});
}
// ── PWA Install Prompt ────────────────────────────────────────────────────────
let deferredPrompt = null;
const _installBanner = () => document.getElementById('install-banner');
const _installTxt    = () => document.querySelector('.install-txt');

// Browser fires this when PWA install criteria are met (usually 2nd+ visit)
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferredPrompt = e;
  // Update text to native install CTA
  if (_installTxt()) _installTxt().textContent = '📲 Install Vardaan AI as app!';
  _installBanner()?.classList.add('show');
});

// Hide banner permanently once installed
window.addEventListener('appinstalled', () => {
  localStorage.setItem('vn_pwa_installed', '1');
  _installBanner()?.classList.remove('show');
  deferredPrompt = null;
});

// First-visit nudge — show banner even before browser fires beforeinstallprompt
(function initInstallNudge() {
  const alreadyInstalled = localStorage.getItem('vn_pwa_installed');
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches
                       || window.navigator.standalone === true;
  if (alreadyInstalled || isStandalone) return;

  const firstVisit = !localStorage.getItem('vn_visited');
  localStorage.setItem('vn_visited', '1');

  if (firstVisit) {
    // Show a soft guidance nudge immediately on first visit
    if (_installTxt()) _installTxt().textContent = '📱 Tap ⋮ → "Add to Home Screen" for best experience!';
    _installBanner()?.classList.add('show');
    // Auto-hide after 8 seconds so it's not permanently blocking
    setTimeout(() => {
      if (!deferredPrompt) _installBanner()?.classList.remove('show');
    }, 8000);
  }
})();

function installPWA() {
  if (deferredPrompt) {
    deferredPrompt.prompt();
    deferredPrompt.userChoice.then(() => {
      deferredPrompt = null;
      _installBanner()?.classList.remove('show');
    });
  } else {
    // Fallback manual instruction for browsers that don't expose the prompt
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
    if (isIOS) {
      alert('To install on iOS:\nSafari → Share button (□↑) → "Add to Home Screen"');
    } else {
      alert('To install:\nChrome → ⋮ menu → "Add to Home Screen"\nEdge → … menu → "Add to phone"');
    }
  }
}

// TABS
function switchJournalTab(tab) {
  document.querySelectorAll('.j-section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.j-stab').forEach(b => b.classList.remove('active'));
  document.getElementById('jsec-' + tab).classList.add('active');
  document.getElementById('jstab-' + tab).classList.add('active');
  if (tab === 'auto') { loadAutoJournal(); } else { clearInterval(window._ajTimer); window._ajTimer = null; }
}

// ── Auto Journal (10 Oct): strategy-wise paper trades logged automatically by the server ──
function _ajEsc(v) { return String(v === null || v === undefined ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function _ajCls(v) { return v === null || v === undefined ? 'aj-flat' : v > 0 ? 'aj-pos' : v < 0 ? 'aj-neg' : 'aj-flat'; }
function _ajPct(v) { return v === null || v === undefined ? '–' : (v > 0 ? '+' : '') + Number(v).toFixed(1) + '%'; }
// 18 Oct - when the rupee total is known it is the headline (real money: it weights each trade by its premium and lots), and the per-trade % average is shown as a smaller second figure.
// A simple % average counts a Rs 23 premium trade the same as a Rs 150 one, so it can be green while the rupee total is red.
function _ajHeadline(g) {
  if (!g.closed) return '<span class="aj-flat"><b>no closed trade</b></span>';
  const pct = '<span class="' + _ajCls(g.avgPct) + '">' + _ajPct(g.avgPct) + ' avg/trade</span>';
  if (g.totalRs === null || g.totalRs === undefined) return '<span class="' + _ajCls(g.avgPct) + '"><b>' + _ajPct(g.avgPct) + ' avg</b></span>';
  return '<span class="' + _ajCls(g.totalRs) + '"><b>' + (g.totalRs > 0 ? '+' : g.totalRs < 0 ? '-' : '') + '₹' + Math.abs(Math.round(g.totalRs)).toLocaleString('en-IN') + ' net</b></span> · ' + pct;
}
function _ajRs(v) { return v === null || v === undefined ? '' : ' · ' + (v > 0 ? '+' : '') + '₹' + Math.round(v).toLocaleString('en-IN'); }
function _ajTime(ts) { try { return new Date(ts).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }); } catch (e) { return ''; } }
const _AJ_REASON = { stop_loss: 'Stop-loss', breakeven_stop: 'Breakeven stop', full_target: 'Target hit', trail_stop: 'Trailing stop', time_exit: 'Time stop', eod_exit: 'End-of-day exit', no_data: 'No price data' };
function _ajTradeHtml(t) {
  const open = t.state === 'OPEN', pct = open ? t.livePct : t.realized_pct, rs = open ? t.liveRs : t.realized_rs;
  const exits = (t.exits || []).map(e => (e.reason === 'half_book' ? 'half booked @ ' : (_AJ_REASON[e.reason] || e.reason) + ' @ ') + e.premium).join(' → ');
  const status = open ? '<span class="aj-badge open">OPEN</span>' : '<span class="aj-badge">' + _ajEsc(_AJ_REASON[t.exit_reason] || t.exit_reason || 'closed') + '</span>';
  const lvl = open ? ' · SL ' + _ajEsc(t.stopPrem) + (t.stop_pct > 0 ? ' (locked profit)' : t.stop_pct === 0 ? ' (breakeven)' : '') + ' · target ' + _ajEsc(t.tgtPrem) + (t.halfBooked ? ' · ½ booked' : '') : '';
  return '<div class="aj-tr"><div class="aj-tr1"><span>' + _ajTime(t.fire_ts) + ' · <b>' + _ajEsc(t.strike) + ' ' + _ajEsc(t.side) + '</b>' + status + (t.muted ? '<span class="aj-badge">muted</span>' : '') + (t.stackN > 1 ? '<span class="aj-badge" title="Same strike + side fired by multiple strategies within 90 min — one bet, taken ' + t.stackN + ' times">🔁 stack x' + t.stackN + '</span>' : '') + '</span>' +
    '<span class="' + _ajCls(pct) + '"><b>' + _ajPct(pct) + '</b>' + _ajRs(rs) + '</span></div>' +
    '<div class="aj-tr2">in ' + _ajEsc(t.entry_premium) + (open ? ' · now ' + _ajEsc(t.last_premium) : '') + (exits ? ' · ' + _ajEsc(exits) : '') + lvl + ' · ' + _ajEsc(t.lots) + ' lots</div></div>';
}
async function loadAutoJournal() {
  const days = (document.getElementById('aj-days') || {}).value || 14;
  const note = document.getElementById('aj-note'), listEl = document.getElementById('aj-list'), openEl = document.getElementById('aj-open');
  if (!listEl) return;
  try {
    const r = await fetch('/api/auto-journal?days=' + encodeURIComponent(days));
    const d = await r.json();
    if (!d.success) { note.textContent = 'Could not load: ' + (d.error || d.msg || 'error'); return; }
    if (d.enabled === false) { note.textContent = 'Auto Journal is switched off or still starting. ' + (d.msg || ''); listEl.innerHTML = ''; openEl.innerHTML = ''; return; }
    const all = (d.strategies || []).flatMap(g => g.trades);
    const nOpen = all.filter(t => t.state === 'OPEN').length;
    const sk = d.skipped || {};
    note.textContent = all.length + ' paper trades in ' + d.days + ' day(s) · ' + nOpen + ' open · ' + (d.config ? d.config.lots + ' lots each, trailing ' + (d.config.trailPts ? d.config.trailPts + ' pts' : 'off') : '') +
      ((sk.noChain || sk.duplicate || sk.late) ? ' · not journaled since boot: ' + (sk.noChain || 0) + ' no option price, ' + (sk.duplicate || 0) + ' repeat while open, ' + (sk.late || 0) + ' after square-off' : '');
    const bt = d.bets;   // 19 Dec: the trade count overstates how many separate decisions there were (display only)
    if (bt && bt.trades > 0 && bt.bets < bt.trades) note.textContent += ' · 🎯 ' + bt.trades + ' trades = sirf ~' + bt.bets + ' alag bets' + (bt.closedBets ? ' · win: trades ' + bt.tradeWinPct + '% vs bets ' + bt.betWinPct + '% (' + bt.closedBets + ' closed bets)' : '');
    const stk = d.stacking || [];
    if (stk.length) note.textContent += ' · 🔁 same-bet stacks: ' + stk.slice(0, 3).map(c => c.strike + c.side + ' x' + c.trades + (c.totalRs !== null ? ' (' + (c.totalRs >= 0 ? '+' : '') + '₹' + c.totalRs + ')' : '')).join(', ') + (stk.length > 3 ? ' +' + (stk.length - 3) + ' more' : '');
    const openT = all.filter(t => t.state === 'OPEN').sort((a, b) => new Date(b.fire_ts) - new Date(a.fire_ts));
    openEl.innerHTML = openT.length ? '<div class="aj-grp" style="padding:6px 8px;"><div class="aj-gname" style="padding:4px 2px;">🔵 OPEN NOW</div>' + openT.map(t => '<div class="aj-ginst" style="margin-top:4px;">' + _ajEsc(t.instrument) + ' · ' + _ajEsc(t.source) + '</div>' + _ajTradeHtml(t)).join('') + '</div>' : '';
    const openIds = new Set(JSON.parse(listEl.dataset.open || '[]'));
    listEl.innerHTML = (d.strategies || []).map(g => {
      const key = g.key, isOpen = openIds.has(key) ? ' open' : '';
      const shown = g.trades.slice(0, 40), more = g.trades.length - shown.length;
      return '<details class="aj-grp" data-key="' + _ajEsc(key) + '"' + isOpen + '><summary><span><span class="aj-ginst">' + _ajEsc(g.instrument) + '</span><span class="aj-gname">' + _ajEsc(g.source) + '</span>' + (g.muted ? '<span class="aj-muted">muted</span>' : '') + '</span>' +
        '<span class="aj-gstats">' + _ajHeadline(g) + '<br>' + g.total + ' trades · ' + g.open + ' open' + (g.winPct !== null ? ' · win ' + g.winPct + '%' : '') + '</span></summary>' +
        '<div class="aj-trades">' + shown.map(_ajTradeHtml).join('') + (more > 0 ? '<div class="aj-more">+ ' + more + ' older trades</div>' : '') + '</div></details>';
    }).join('') || '<div class="aj-note">No live Telegram signals yet in this period. A trade appears here the moment a qualifying signal is sent.</div>';
    listEl.querySelectorAll('details').forEach(el => el.addEventListener('toggle', () => {
      const ids = [...listEl.querySelectorAll('details[open]')].map(x => x.dataset.key); listEl.dataset.open = JSON.stringify(ids);
    }));
  } catch (e) { if (note) note.textContent = 'Could not load Auto Journal (' + e.message + ')'; }
  if (!window._ajTimer) window._ajTimer = setInterval(() => { const sec = document.getElementById('jsec-auto'); if (sec && sec.classList.contains('active')) loadAutoJournal(); }, 20000);
}

// ── More menu toggle ──────────────────────────────────────────────────────────
function toggleMoreMenu(btn) {
  const menu = document.getElementById('more-menu');
  const isOpen = menu.style.display !== 'none';
  menu.style.display = isOpen ? 'none' : 'block';
  btn.classList.toggle('active', !isOpen);
  const chevron = document.getElementById('collapsed-chevron');
  if (chevron) chevron.textContent = isOpen ? '▲ MENU' : '▼ CLOSE';
  // Close menu when tapping outside
  if (!isOpen) {
    setTimeout(() => {
      document.addEventListener('click', _closeMoreMenu, { once: true, capture: true });
    }, 0);
  }
}
function _closeMoreMenu(e) {
  const menu = document.getElementById('more-menu');
  const btn  = document.getElementById('btab-more');
  if (menu && !menu.contains(e.target) && e.target !== btn) {
    menu.style.display = 'none';
    if (btn) btn.classList.remove('active');
    const chevron = document.getElementById('collapsed-chevron');
    if (chevron) chevron.textContent = '▲ MENU';
  }
}
function switchTabFromMore(name) {
  // Close the more menu
  const menu = document.getElementById('more-menu');
  const moreBtn = document.getElementById('btab-more');
  if (menu) menu.style.display = 'none';
  const chevron = document.getElementById('collapsed-chevron');
  if (chevron) chevron.textContent = '▲ MENU';

  // Deactivate all primary tabs, mark MORE as active-proxy
  document.querySelectorAll('.btab').forEach(b => b.classList.remove('active'));
  if (moreBtn) moreBtn.classList.add('active');

  // Highlight the selected more-item
  document.querySelectorAll('.more-item').forEach(b => b.classList.remove('active-more'));
  const activeItem = document.querySelector(`.more-item[onclick*="${name}"]`);
  if (activeItem) activeItem.classList.add('active-more');

  // Switch panel — pass moreBtn as the "active" button so switchTab doesn't crash
  switchTab(name, moreBtn);
}


// ═══ 7 Nov: page-turn tab switching + swipe left/right (display-only; same switch logic underneath) ═══
let _pfBusy = false;
function _pfOrder() {
  const out = [];
  document.querySelectorAll('.more-item[onclick*="switchTabFromMore"]').forEach(b => {
    const m = /switchTabFromMore\('([^']+)'\)/.exec(b.getAttribute('onclick') || '');
    if (!m || b.hidden || b.style.display === 'none' || getComputedStyle(b).display === 'none') return;
    if (!document.getElementById('panel-' + m[1]) || out.includes(m[1])) return;
    out.push(m[1]);
  });
  return out;
}

function _pfDots() {
  try {
    const order = _pfOrder(), cur = _pfCurName(), box = document.getElementById('pf-dots');
    const i = order.indexOf(cur);
    if (box) {
      if (box.children.length !== order.length) box.innerHTML = order.map(() => '<i></i>').join('');
      Array.prototype.forEach.call(box.children, (d, k) => d.classList.toggle('on', k === i));
    }
    const no = document.getElementById('collapsed-page-no');
    if (no) no.textContent = i >= 0 ? (i + 1) + '/' + order.length : '';
  } catch (e) { /* display only */ }
}
document.addEventListener('DOMContentLoaded', _pfDots);
function _pfCurName() { const c = document.querySelector('.panel.active'); return c ? c.id.replace(/^panel-/, '') : null; }
function switchTab(name, btn) {
  let animated = false;
  try {
    const cur = document.querySelector('.panel.active'), nxt = document.getElementById('panel-' + name);
    const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (cur && nxt && cur !== nxt && !_pfBusy && !reduce && !document.hidden) {
      const order = _pfOrder(), ci = order.indexOf(cur.id.replace(/^panel-/, '')), ni = order.indexOf(name);
      const fwd = (ci < 0 || ni < 0) ? true : ni > ci;
      const hdr = document.querySelector('.header');
      const top = hdr ? Math.max(0, Math.round(hdr.getBoundingClientRect().bottom)) : 0;
      _pfBusy = true; animated = true;
      try { window.scrollTo(0, 0); } catch (e) { /* ignore */ }
      _switchTabCore(name, btn);                 // real switch first (fetches/timers unchanged)
      _pfDots();
      try { if (navigator.vibrate) navigator.vibrate([14, 70, 8]); } catch (e) { /* haptic is optional */ }   // soft page-flip tick (Android; iOS Safari ignores)
      const over = fwd ? cur : nxt, under = fwd ? nxt : cur;
      const bg = getComputedStyle(document.body).backgroundColor;
      over.style.setProperty('--pf-top', (hdr ? Math.round(hdr.getBoundingClientRect().bottom) : top) + 'px');
      over.style.backgroundColor = (bg && bg !== 'rgba(0, 0, 0, 0)') ? bg : '#09111F';
      under.classList.add('pf-under');
      over.classList.add('pf-over', fwd ? 'pf-fwd' : 'pf-back');
      let done = false;
      const finish = () => {
        if (done) return; done = true;
        over.classList.remove('pf-over', 'pf-fwd', 'pf-back'); over.style.backgroundColor = ''; over.style.removeProperty('--pf-top');
        under.classList.remove('pf-under'); _pfBusy = false;
      };
      over.addEventListener('animationend', function h(e) { if (e.target === over && /^pf(Out|In)$/.test(e.animationName)) { over.removeEventListener('animationend', h); finish(); } });
      setTimeout(finish, 900);                  // safety net
      return;
    }
  } catch (e) { _pfBusy = false; if (animated) return; }
  const _r = _switchTabCore(name, btn); _pfDots(); return _r;
}
function _pfStep(dir) {
  const order = _pfOrder(), cur = _pfCurName(), i = order.indexOf(cur);
  if (i < 0) return;
  const n = order[i + dir];
  if (n) switchTabFromMore(n);
}
(function _pfSwipeInit() {
  let sx = 0, sy = 0, st = 0, ok = false;
  const blocked = el => {
    const login = document.getElementById('vn-login'), splash = document.getElementById('vn-splash'), mm = document.getElementById('more-menu');
    if (login && !login.classList.contains('hide')) return true;
    if (splash && splash.offsetParent !== null && getComputedStyle(splash).opacity !== '0' && getComputedStyle(splash).display !== 'none' && getComputedStyle(splash).visibility !== 'hidden') return true;
    if (mm && mm.style.display !== 'none' && mm.style.display !== '') return true;
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      const tag = e.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'CANVAS' || tag === 'IFRAME' || e.hasAttribute('data-noswipe')) return true;
      const cs = getComputedStyle(e);
      if ((cs.overflowX === 'auto' || cs.overflowX === 'scroll') && e.scrollWidth > e.clientWidth + 2) return true;
      if (cs.position === 'fixed' && e.id && e.id !== 'bottom-tabs-bar') { if (!/^panel-/.test(e.id)) return true; }
    }
    return false;
  };
  document.addEventListener('touchstart', e => {
    ok = false;
    if (e.touches.length !== 1 || _pfBusy) return;
    const t = e.touches[0];
    if (t.clientX < 24 || t.clientX > window.innerWidth - 24) return;   // keep OS back-gesture edges free
    if (blocked(e.target)) return;
    sx = t.clientX; sy = t.clientY; st = Date.now(); ok = true;
  }, { passive: true });
  document.addEventListener('touchend', e => {
    if (!ok) return; ok = false;
    const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    if (Date.now() - st > 700 || Math.abs(dx) < 80 || Math.abs(dx) < Math.abs(dy) * 1.8) return;
    _pfStep(dx < 0 ? 1 : -1);
  }, { passive: true });
})();

const TAB_LABELS = {
  dashboard: { icon: '📊', label: 'NIFTY LIVE' },
  cockpit:   { icon: '🎛️', label: 'COCKPIT' },
  breadth:   { icon: '📈', label: 'BREADTH' },
  insights:  { icon: '🧠', label: 'INSIGHTS' },
  journal:   { icon: '📔', label: 'JOURNAL' },
  tools:     { icon: '🔧', label: 'TOOLS' },
  global:    { icon: '🌍', label: 'GLOBAL' },
  scanner:   { icon: '🔥', label: 'SCANNER' },
  crude:     { icon: '🛢️', label: 'CRUDE LIVE' },
  bitcoin:   { icon: '₿', label: 'BITCOIN' },
  paper: { icon: '📝', label: 'PAPER TRADE' },
  signalAccuracy: { icon: '🎯', label: 'TRACK RECORD' },
  mytrade: { icon: '🧾', label: 'MERA TRADE' },
};

function _switchTabCore(name,btn){
  document.querySelectorAll('.panel').forEach(p=>p.classList.remove('active'));
  document.querySelectorAll('.btab').forEach(b=>b.classList.remove('active'));
  document.getElementById('panel-'+name).classList.add('active');
  btn.classList.add('active');
  // Keep the collapsed nav button's icon/label in sync with whichever tab is active
  const meta = TAB_LABELS[name];
  if (meta) {
    const iconEl = document.getElementById('collapsed-tab-icon');
    const labelEl = document.getElementById('collapsed-tab-label');
    if (iconEl) iconEl.textContent = meta.icon;
    if (labelEl) labelEl.textContent = meta.label;
  }
  if(name==='tools' && _lastState){
    // Auto-fill live values so user doesn't have to type them
    const niftyEl=document.getElementById('calc-nifty'); if(niftyEl && !niftyEl.value && _lastState.nifty>0) niftyEl.value=_lastState.nifty.toFixed(0);
    const vixEl=document.getElementById('calc-vix'); if(vixEl && !vixEl.value && _lastState.vix) vixEl.value=_lastState.vix.toFixed(2);
    const slVixEl=document.getElementById('sl-vix'); if(slVixEl && !slVixEl.value && _lastState.vix) slVixEl.value=_lastState.vix.toFixed(2);
    const dteEl=document.getElementById('calc-dte'); if(dteEl && !dteEl.value && _lastState.daysToExpiry!=null) dteEl.value=Math.round(_lastState.daysToExpiry);
    const thDteEl=document.getElementById('th-dte'); if(thDteEl && !thDteEl.value && _lastState.daysToExpiry!=null) thDteEl.value=Math.round(_lastState.daysToExpiry);
    autoATM();
  }
  if(name==='journal'){loadJournal(); if (typeof loadAutoJournal === 'function') loadAutoJournal();}
  if(name==='insights'){ fetchSignalPerformance(); if(_lastState) updateInsightsUI(_lastState); }
  if(name==='breadth'){
    // Always fetch full breadth (with stocks[]) when tab opens — /api/signal strips stocks
    fetchBreadthFull();
    if (_breadthTabTimer) clearInterval(_breadthTabTimer);
    _breadthTabTimer = setInterval(fetchBreadthFull, 60000);
  } else {
    // Stop polling when leaving breadth tab
    if (_breadthTabTimer) { clearInterval(_breadthTabTimer); _breadthTabTimer = null; }
  }
  if(name==='scanner'){
    fetchVolumeScanner();
    if (_scannerTabTimer) clearInterval(_scannerTabTimer);
    _scannerTabTimer = setInterval(fetchVolumeScanner, 60000);
  } else {
    if (_scannerTabTimer) { clearInterval(_scannerTabTimer); _scannerTabTimer = null; }
  }
  if(name==='crude'){
    fetchCrudeLive();
    if (_crudeTabTimer) clearInterval(_crudeTabTimer);
    // 23 Sep — FIX: was 20s, which felt static compared to NIFTY's instant
    // SSE-push updates. /api/crude-live is cheap (in-memory state read, no
    // external calls — see its own comment in server.js), and this timer
    // only runs while the crude tab is actively open, so 3s is safe.
    _crudeTabTimer = setInterval(fetchCrudeLive, 3000);
  } else {
    if (_crudeTabTimer) { clearInterval(_crudeTabTimer); _crudeTabTimer = null; }
  }
  if(name==='bitcoin'){
    fetchBitcoinLive();
    if (_bitcoinTabTimer) clearInterval(_bitcoinTabTimer);
    _bitcoinTabTimer = setInterval(fetchBitcoinLive, 5000);
  } else {
    if (_bitcoinTabTimer) { clearInterval(_bitcoinTabTimer); _bitcoinTabTimer = null; }
  }
  if(name==='signalAccuracy'){
    fetchEngineTrackRecord();
    fetchSignalAccuracy();
    fetchExhaustionReversalAccuracy();
    if (_signalAccuracyTabTimer) clearInterval(_signalAccuracyTabTimer);
    _signalAccuracyTabTimer = setInterval(() => { fetchEngineTrackRecord(); fetchSignalAccuracy(); fetchExhaustionReversalAccuracy(); }, 30000);
  } else {
    if (_signalAccuracyTabTimer) { clearInterval(_signalAccuracyTabTimer); _signalAccuracyTabTimer = null; }
  }
  if(name==='mytrade' && window.MyTrade) window.MyTrade.load();
  if(name==='breadth'||name==='global'){
    // Render immediately from cache — no loading flicker
    if(_lastState){
      if(_lastState.breadth)updateBreadthUI(_lastState.breadth);
      if(_lastState.global){updateGlobalUI(_lastState.global);updateSectorHeatmap(_lastState.global.sectors);}
      // 4 Oct FIX: this called updateState(), a function that has never existed (broken since 1 Jun, 'auto premiums'),
      // so opening Breadth/Global threw a ReferenceError that also skipped the PCR trend / Fibo / Physics / FII-DII lines
      // below. renderDashboard(s) is what actually paints the option-flow card; same try/catch as every other call site.
      if(_lastState.optionFlow){ try { renderDashboard(_lastState); } catch(e) { console.warn('renderDashboard (tab cache):', e.message); } }
      if(_lastState.pcrHistory){updatePCRTrend(_lastState.pcrHistory);drawPCRSlopeChart(_lastState.pcrHistory);}
      if(_lastState.pcrSlope)updatePCRSlopeLabel(_lastState.pcrSlope);
      if(_lastState.fiboCard)updateFiboCard(_lastState.fiboCard);
      if(_lastState.fii||_lastState.dii) updateFIIDIIDisplay(_lastState.fii,_lastState.dii);
    } else {
      // No cache yet — do a single fetch to populate
      fetchSignal();
    }
  }
}

// NSE trading holidays 2026 (weekday closures). ONE list for the whole page. MUST equal NSE_HOLIDAYS in src/api/nseData.js
// (test/holidayListSync.test.js fails if they differ). 24 Oct: the old copies here had 7 wrong/missing dates (e.g. 4 Nov instead of 10 Nov).
const NSE_HOLIDAYS_2026 = new Set([
  '2026-01-15','2026-01-26','2026-03-03','2026-03-26','2026-03-31',
  '2026-04-03','2026-04-14','2026-05-01','2026-05-28','2026-06-26',
  '2026-08-15','2026-09-14','2026-10-02','2026-10-20','2026-11-10',
  '2026-11-24','2026-12-25',
]);
const nseYmd = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const nseIsSessionDay = d => { const wd = d.getDay(); return wd >= 1 && wd <= 5 && !NSE_HOLIDAYS_2026.has(nseYmd(d)); };

// CLOCK - runs immediately
function updateClock(){
  try{
    const t=new Date().toLocaleTimeString('en-IN',{hour12:false,hour:'2-digit',minute:'2-digit',second:'2-digit'});
    document.getElementById('live-clock').textContent=t;
  }catch(e){
    document.getElementById('live-clock').textContent=new Date().toTimeString().slice(0,8);
  }
}
setInterval(updateClock,500);
updateClock();

// Display only: when market is closed, RSI/ADX are computed on frozen price — tag them so they are not read as live
function markFrozenIndicators(frozen){
  [['rsi-multi-signal','rsi-frozen-tag'],['adx-zone','adx-frozen-tag']].forEach(function(p){
    const host=document.getElementById(p[0]); if(!host||!host.parentNode) return;
    let tag=document.getElementById(p[1]);
    if(frozen){
      if(!tag){tag=document.createElement('span');tag.id=p[1];tag.textContent='❄ FROZEN';
        tag.title='Market closed — value is from frozen last-close data, not live';
        tag.style.cssText='font-size:9px;color:var(--dim);margin-left:6px;font-family:Orbitron,monospace;letter-spacing:1px;';
        host.parentNode.insertBefore(tag,host);}
    } else if(tag){tag.remove();}
  });
}
// MARKET + EXPIRY COUNTDOWN
function updateHeaderBadges(){
  const ist=new Date(new Date().toLocaleString('en-US',{timeZone:'Asia/Kolkata'}));
  const h=ist.getHours(),m=ist.getMinutes(),s=ist.getSeconds();
  const secs=h*3600+m*60+s;
  const open=9*3600+15*60,cls=15*3600+30*60;
  const isWk=ist.getDay()>=1&&ist.getDay()<=5; // Sat/Sun = closed all day
  const badge=document.getElementById('market-badge');
  function fmt(sec){const hh=Math.floor(sec/3600),mm=Math.floor((sec%3600)/60),ss=sec%60;return hh>0?`${hh}:${String(mm).padStart(2,'0')}:${String(ss).padStart(2,'0')}`:`${String(mm).padStart(2,'0')}:${String(ss).padStart(2,'0')}`;}
  if(!isWk){badge.className='hbadge market-closed';badge.textContent='🔴 CLOSED';}
  else if(secs<open){badge.className='hbadge market-pre';badge.textContent='⏰ '+fmt(open-secs);}
  else if(secs<=cls){badge.className='hbadge market-open';badge.textContent='🟢 '+fmt(cls-secs);}
  else{badge.className='hbadge market-closed';badge.textContent='🔴 CLOSED';}
  // Sync status dot on strike banner (ticker only manages CLOSED/PRE-MARKET text;
  // LIVE text is owned by renderDashboard to avoid blinking conflict)
  const statusDot=document.getElementById('status-dot');
  const statusTxt=document.getElementById('status-txt');
  if(statusDot&&statusTxt){
    const isOpen=isWk&&secs>=open&&secs<=cls;
    if(!isOpen){
      statusDot.className='dot-off';
      statusTxt.textContent=(isWk&&secs<open)?'PRE-MARKET':'CLOSED · last close';
    }
    // when isOpen: leave dot+text alone — renderDashboard sets them via s.connected
  }
  markFrozenIndicators(!(isWk&&secs>=open&&secs<=cls));
  const day=ist.getDay();
  let daysToExp=day<=2?(2-day):(2+7-day);
  // 9 Nov fix: server's daysToExpiry already walks back off holiday Tuesdays (10 Nov holiday -> Monday expiry); use it so the badge says EXPIRY TODAY
  try { if (typeof _lastState !== 'undefined' && _lastState && _lastState.daysToExpiry != null && isFinite(_lastState.daysToExpiry)) daysToExp = Math.floor(_lastState.daysToExpiry + 0.0001); } catch (e) {}
  const expBadge=document.getElementById('expiry-badge');
  if(daysToExp===0){
    const minsToClose=(15*60+30)-(h*60+m);
    expBadge.textContent=minsToClose>0?`⚡ EXPIRY TODAY ${minsToClose}m`:'⚡ EXPIRY TODAY';
    expBadge.style.color='var(--red)';expBadge.style.borderColor='var(--red)';
  }else{
    expBadge.textContent=`⏳ Expiry: ${daysToExp}d`;
    expBadge.style.color='var(--accent)';expBadge.style.borderColor='var(--accent)';
  }
}
updateHeaderBadges();
setInterval(updateHeaderBadges, 1000);

// ── Market Closed Banner ─────────────────────────────────────────────────────
function updateMarketClosedBanner() {
  const banner   = document.getElementById('mkt-closed-banner');
  const iconEl   = document.getElementById('mcb-icon');
  const titleEl  = document.getElementById('mcb-title');
  const subEl    = document.getElementById('mcb-sub');
  const cntEl    = document.getElementById('mcb-countdown');
  if (!banner) return;

  const now  = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const day  = now.getDay(); // 0=Sun, 6=Sat
  const h    = now.getHours(), m = now.getMinutes(), s = now.getSeconds();
  const secs = h * 3600 + m * 60 + s;
  const OPEN = 9 * 3600 + 15 * 60;   // 09:15
  const CLOSE= 15 * 3600 + 30 * 60;  // 15:30

  const isWeekday  = day >= 1 && day <= 5;
  const isMarketOpen = isWeekday && secs >= OPEN && secs <= CLOSE;

  if (isMarketOpen) { banner.classList.remove('show', 'weekend'); return; }

  banner.classList.add('show');

  // Calculate seconds until next market open
  function secsUntilOpen() {
    // If today is a trading day and before open -> same day
    if (isWeekday && !NSE_HOLIDAYS_2026.has(nseYmd(now)) && secs < OPEN) return OPEN - secs;
    // Otherwise the next trading day (skips weekends AND NSE holidays, same list as the label below)
    let add = 1;
    while (add <= 14) {
      const nd = new Date(now); nd.setDate(now.getDate() + add);
      if (nseIsSessionDay(nd)) break;
      add++;
    }
    return add * 86400 - secs + OPEN;
  }

  function fmtHMS(sec) {
    const hh = Math.floor(sec / 3600);
    const mm = Math.floor((sec % 3600) / 60);
    const ss = sec % 60;
    return `${String(hh).padStart(2,'0')}:${String(mm).padStart(2,'0')}:${String(ss).padStart(2,'0')}`;
  }

  function nextSessionLabel() {
    const holidays = NSE_HOLIDAYS_2026, toStr = nseYmd, isSessionDay = nseIsSessionDay;
    if (isWeekday && secs < OPEN) {
      // check if today itself is a holiday
      const todayStr = toStr(now);
      if (!holidays.has(todayStr)) return 'Today 09:15 AM';
    }
    let d = new Date(now); let add = 1;
    while (add <= 14) {
      d = new Date(now);
      d.setDate(now.getDate() + add);
      if (isSessionDay(d)) break;
      add++;
    }
    const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
    return `${days[d.getDay()]} 09:15 AM`;
  }

  const isWeekend = (day === 0 || day === 6);
  const NSE_HOLIDAYS = NSE_HOLIDAYS_2026;
  const istStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
  const isHoliday = NSE_HOLIDAYS.has(istStr);
  const isPostMkt = isWeekday && !isHoliday && secs > CLOSE;
  const isPreMkt  = isWeekday && !isHoliday && secs < OPEN;
  const isHolidayToday = isWeekday && isHoliday;

  if (isWeekend || isHolidayToday) {
    banner.classList.add('weekend');
    iconEl.textContent  = isHolidayToday ? '🎉' : '🗓';
    titleEl.textContent = isHolidayToday ? 'NSE HOLIDAY — MARKET CLOSED'
                        : day === 0 ? 'SUNDAY — MARKET CLOSED' : 'SATURDAY — MARKET CLOSED';
    subEl.textContent   = `Next session: ${nextSessionLabel()} · Data frozen`;
  } else if (isPostMkt) {
    banner.classList.remove('weekend');
    iconEl.textContent  = '🔴';
    titleEl.textContent = 'MARKET CLOSED · POST SESSION';
    subEl.textContent   = `Next session: ${nextSessionLabel()} · Showing last data`;
  } else if (isPreMkt) {
    banner.classList.remove('weekend');
    iconEl.textContent  = '⏰';
    titleEl.textContent = 'PRE-MARKET · OPENS SOON';
    subEl.textContent   = `Opens: Today 09:15 AM`;
  }

  cntEl.textContent = fmtHMS(secsUntilOpen());
}
updateMarketClosedBanner();
setInterval(updateMarketClosedBanner, 1000);

// ─── STATE ───────────────────────────────────────────────
let _lastState = null;
let _lastSRUpdatedAt = null;  // dirty flag: skip SR table rebuild when levels haven't changed
let _lastSRDrawPrice = 0;
let _pollTimer    = null;
let _sseConn      = null;   // EventSource connection
let _sseFallback  = false;  // true if SSE failed, using polling
let _pollFallbackActive = false;  // true when 3s emergency fallback poll is running (distinct from 30s safety-net)
// FIX: LOT_SIZE was hardcoded as 65 in 8 places in the frontend.
// Now synced from server via s.lotSize on every poll — when NSE revises the lot size,
// update server.js LOT_SIZE once and all P&L / position-size calcs auto-update here.
let LOT_SIZE = 65;  // default; overwritten on first /api/signal response
let _soundOn = false;
let _prevSignal = null;   // tracks last rendered signal for sound change detection
let _lastKnownNifty = 0;   // persists last live price across market-closed cycles
let _lastKnownChange = null;
let _lastKnownChangePct = null;
let _audioCtx = null;     // shared AudioContext — created lazily on first user gesture

// Plays a short tone. type: "call" (ascending), "put" (descending), "warn" (flat)
function playAlert(type) {
  if (!_soundOn) return;
  try {
    if (!_audioCtx) _audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const ctx = _audioCtx;
    const now = ctx.currentTime;
    const tones = type === 'call' ? [440, 550, 660] : type === 'put' ? [660, 550, 440] : [440, 440];
    tones.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.12);
      gain.gain.setValueAtTime(0.18, now + i * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.12 + 0.11);
      osc.start(now + i * 0.12);
      osc.stop(now + i * 0.12 + 0.12);
    });
  } catch(e) { console.warn('playAlert:', e.message); }
}
let _clCalendarReady = false; // becomes true once calendar API returns data

// ─── POLL /api/signal ────────────────────────────────────

// ── Splash state ─────────────────────────────────────────
const _splashMinMs  = 4000;          // minimum visible time (ms)
const _splashShownAt = Date.now();   // set at parse time — conservative (slightly early)
let   _splashDone   = false;         // guard: run dismiss + render exactly once
let   _splashTimer  = null;          // pending min-wait timer — cancelled on early dismiss
let   _pendingState = null;          // data received before min-wait expires

function dismissSplash() {
  // Idempotent — safe to call from any number of paths
  if (_splashDone) return;
  _splashDone = true;

  // Cancel any pending min-wait timer so it doesn't fire again
  if (_splashTimer) { clearTimeout(_splashTimer); _splashTimer = null; }

  // If data already arrived (min-wait was still counting), render it now
  if (_pendingState) {
    try { renderDashboard(_pendingState); } catch(e) { console.warn('renderDashboard:', e.message); }
    _pendingState = null;
  }

  const splash = document.getElementById('vn-splash');
  if (!splash) return;
  splash.classList.add('hide');
  setTimeout(() => { try { if (splash.parentNode) splash.parentNode.removeChild(splash); } catch(e){} }, 700);
}

async function fetchSignal() {
  try {
    const r = await fetch('/api/signal');
    if (!r.ok) {
      // Server alive but error — still dismiss after min wait
      if (!_splashDone) {
        const wait = Math.max(0, _splashMinMs - (Date.now() - _splashShownAt));
        _splashTimer = setTimeout(dismissSplash, wait);
      }
      return;
    }
    const s = await r.json();
    _lastState = s;
    // Sync lot size from server so all P&L calcs stay correct after NSE revisions
    if (s.lotSize && s.lotSize > 0) LOT_SIZE = s.lotSize;

    if (_splashDone) {
      // Splash already gone (safety nets fired) — render immediately
      try { renderDashboard(s); } catch(e) { console.warn('renderDashboard:', e.message); }
      return;
    }

    const wait = Math.max(0, _splashMinMs - (Date.now() - _splashShownAt));
    if (wait <= 0) {
      // Min time already passed — dismiss + render right now
      dismissSplash();
      try { renderDashboard(s); } catch(e) { console.warn('renderDashboard:', e.message); }
    } else {
      // Still within min display window — store data and schedule dismiss
      _pendingState = s;
      _splashTimer = setTimeout(dismissSplash, wait);
    }
  } catch(e) {
    console.warn('fetchSignal:', e.message);
    // Network error — server cold-starting, keep splash, safety net handles it
  }
}

// Safety net 1 — absolute maximum 9s, covers Railway cold-start + slow network
setTimeout(dismissSplash, 9000);

// Safety net 2 — any user tap/click immediately unblocks the app
// (uses dismissSplash which also triggers pending renderDashboard if data is ready)
['touchstart', 'click', 'keydown'].forEach(ev =>
  document.addEventListener(ev, dismissSplash, { once: true, passive: true })
);

// ── SSE connection — instant push from server ────────────────────────────────
function startSSE() {
  if (_sseConn) { _sseConn.close(); _sseConn = null; }

  try {
    _sseConn = new EventSource('/api/stream');
  } catch(e) {
    console.warn('[SSE] EventSource not supported — falling back to polling');
    _sseFallback = true;
    _pollFallbackActive = true;
    if (_pollTimer) clearInterval(_pollTimer);
    _pollTimer = setInterval(fetchSignal, 3000);
    return;
  }

  _sseConn.onopen = () => {
    console.log('[SSE] Connected — live updates active');
    _sseFallback = false;
    // If we had started a 3s fallback poll after SSE dropped, kill it now.
    // The 30s safety-net poll (started in startPolling) stays alive — it's intentional.
    if (_pollTimer && _pollFallbackActive) {
      clearInterval(_pollTimer);
      _pollTimer = null;
      _pollFallbackActive = false;
      // Restart the 30s safety-net poll
      _pollTimer = setInterval(fetchSignal, 30000);
      console.log('[SSE] Fallback poll stopped — back on SSE');
    }
    // Show live indicator
    const dot = document.getElementById('sse-dot');
    if (dot) { dot.style.background = 'var(--green)'; dot.title = 'Live (SSE)'; }
  };

  // ── orderflow event (24 Oct) — live volume/delta bars for the ORDER FLOW card ──
  _sseConn.addEventListener('orderflow', e => { try { renderOrderFlow(JSON.parse(e.data), true); } catch (err) { /* display only */ } });
  _sseConn.addEventListener('orderbook', e => { try { const o = JSON.parse(e.data); if (o && o.book) _obRender(o.book, o.source); } catch (err) { /* display only */ } });   // 12 Dec — Fyers fallback book

  // ── signal event — full marketState update (same as /api/signal) ──────────
  _sseConn.addEventListener('signal', e => {
    try {
      const s = JSON.parse(e.data);
      // Merge cached stocks[] back in (stripped from signal endpoint to save bandwidth)
      if (s.breadth && _lastBreadthStocks && !s.breadth.stocks) {
        s.breadth.stocks = _lastBreadthStocks;
      }
      _lastState = s;
      if (s.lotSize && s.lotSize > 0) LOT_SIZE = s.lotSize;
      // Spread/hedge strategy card DISABLED — pure option-buyer approach only
      // (renderSpreadStrategy call removed; see spread-section div below)
      if (_splashDone) {
        try { renderDashboard(s); } catch(err) { console.warn('renderDashboard SSE:', err.message); }
      } else {
        // Respect the splash minimum (same rule as fetchSignal): dismissing the instant the first SSE state lands removed the splash
        // before the tagline (fades in at 0.6s) was ever visible. Data is held and rendered when the splash goes.
        _pendingState = s;
        const wait = Math.max(0, _splashMinMs - (Date.now() - _splashShownAt));
        if (wait <= 0) dismissSplash();
        else if (!_splashTimer) _splashTimer = setTimeout(dismissSplash, wait);
      }
    } catch(err) { console.warn('[SSE] signal parse error:', err); }
  });

  // ── tick event — lightweight price-only update ────────────────────────────
  _sseConn.addEventListener('tick', e => {
    try {
      const t = JSON.parse(e.data);
      // FIX 2026-06-29: Use correct element IDs ('price'/'change', not 'nifty-price'/'nifty-change')
      // Old IDs didn't exist in HTML — tick updates were silently dropped, price froze.
      if (t.nifty > 0) {
        _lastKnownNifty = t.nifty;
        _lastKnownChange = t.change;
        _lastKnownChangePct = t.changePct;
        const priceEl = document.getElementById('price');
        if (priceEl) priceEl.textContent = t.nifty.toFixed(2);
        // Flash price element briefly to indicate live tick
        if (priceEl) {
          priceEl.style.transition = 'color 0.15s';
          priceEl.style.color = t.change >= 0 ? 'var(--green)' : 'var(--red)';
          setTimeout(() => { priceEl.style.color = ''; }, 400);
        }
        const changeEl = document.getElementById('change');
        if (changeEl && t.change != null) {
          const sign = t.change >= 0 ? '+' : '';
          changeEl.textContent = `${sign}${t.change.toFixed(2)}  (${sign}${t.changePct.toFixed(2)}%)`;
          changeEl.className = 'price-change ' + (t.change > 0 ? 'up' : t.change < 0 ? 'down' : 'flat');
          const hdrTick = document.getElementById('header-nifty-chg');   // 3 Nov — header was only updated by the slower state path, so it could differ from the hero (+213 vs +205 at pre-open)
          if (hdrTick) { hdrTick.textContent = sign + t.change.toFixed(0) + ' pts  ' + sign + t.changePct.toFixed(2) + '%'; hdrTick.className = 'hbadge ' + (t.change > 0 ? 'pnl-pos' : t.change < 0 ? 'pnl-neg' : 'pnl-zero'); }
        }
        // Also update ATM strike in hero (recalc on each tick)
        const atmEl = document.getElementById('atm-strike-display-hero');
        if (atmEl) atmEl.textContent = (Math.round(t.nifty / 50) * 50);

      }
    } catch(_) {}
  });

  // 26 Sep — crude_tick event, same real-time-push idea as NIFTY's own
  // 'tick' listener above, now that crude's WS ticks are broadcast too
  // (previously the frontend only polled /api/crude-live every 3s).
  _sseConn.addEventListener('crude_tick', e => {
    try {
      const t = JSON.parse(e.data);
      if (t.crude > 0) {
        const priceEl = document.getElementById('crude-price');
        if (priceEl) {
          priceEl.textContent = '₹' + t.crude.toFixed(2);
          priceEl.style.transition = 'color 0.15s';
          priceEl.style.color = t.change >= 0 ? 'var(--green)' : 'var(--red)';
          setTimeout(() => { priceEl.style.color = ''; }, 400);
        }
        const changeEl = document.getElementById('crude-change');
        if (changeEl && t.change != null) {
          const up = t.change >= 0;
          changeEl.textContent = `${up ? '▲' : '▼'} ${up ? '+' : ''}${t.change.toFixed(2)} (${up ? '+' : ''}${t.changePct.toFixed(2)}%)`;
          changeEl.style.color = up ? 'var(--green)' : 'var(--red)';
        }
      }
    } catch(_) {}
  });

  // 26 Sep — bitcoin_tick event, same real-time-push idea, 1s cadence
  // (Delta's ticker is a snapshot endpoint, not a genuine push stream — see
  // refreshBitcoinFastTick()'s own comment in server.js for why this is the
  // honest equivalent: poll fast, push what changed).
  _sseConn.addEventListener('bitcoin_tick', e => {
    try {
      const t = JSON.parse(e.data);
      if (t.bitcoin > 0) {
        const priceEl = document.getElementById('bitcoin-price');
        if (priceEl) {
          priceEl.textContent = '$' + t.bitcoin.toFixed(2);
          if (t.change != null) {
            priceEl.style.transition = 'color 0.15s';
            priceEl.style.color = t.change >= 0 ? 'var(--green)' : 'var(--red)';
            setTimeout(() => { priceEl.style.color = ''; }, 400);
          }
        }
      }
    } catch(_) {}
  });


  // ── error — reconnect after 5s ────────────────────────────────────────────
  _sseConn.onerror = () => {
    console.warn('[SSE] Connection lost — reconnecting in 5s');
    const dot = document.getElementById('sse-dot');
    if (dot) { dot.style.background = '#ffcc00'; dot.title = 'Reconnecting...'; }
    _sseConn.close();
    _sseConn = null;
    setTimeout(startSSE, 5000);
  };
}

function startPolling() {
  // Try SSE first — instant updates, no polling overhead
  startSSE();
  // 6 Oct: ALSO fetch the first state right now. Before this, the first data on open depended entirely on the
  // live stream connecting (or the 3 s/30 s fallback timers) — if the stream was slow or blocked the screen
  // sat on '--' for 10-12 s. Whichever arrives first renders; the other just refreshes it.
  fetchSignal();
  // Always keep a slow poll as safety net (30s) — catches missed SSE events
  if (_pollTimer) clearInterval(_pollTimer);
  _pollTimer = setInterval(fetchSignal, 30000);
}
startPolling();

// ─── DASHBOARD RENDERER ──────────────────────────────────
function renderDashboard(s) {
  try { updateInsightsUI(s); } catch(e) { console.warn('updateInsightsUI call:', e.message); }
  // ── Compact header metrics bar + Price hero ────────────────────────────────
  // FIX: wrapped in try/catch — this was the LAST unguarded section in
  // renderDashboard (see the s.adx.toFixed bug fixed above for what happens
  // when code here throws unguarded: the entire rest of the function dies for
  // every subsequent render). All other sections already have their own
  // try/catch from earlier hardening passes.
  try {
  var _set = function(id, val, color) {
    var el = document.getElementById(id);
    if (el) { el.textContent = val; if (color) el.style.color = color; }
  };
  var vixColor = s.vix > 20 ? 'var(--red)' : s.vix > 15 ? 'var(--amber)' : 'var(--green)';
  var rsiColor = s.rsi > 70 ? 'var(--red)' : s.rsi < 30 ? 'var(--green)' : 'var(--text)';
  var adxVal = s.adx && s.adx.adx != null ? s.adx.adx : null;
  var adxColor = adxVal > 25 ? 'var(--green)' : adxVal > 20 ? 'var(--amber)' : 'var(--red)';
  _set('hdr-vix', s.vix ? s.vix.toFixed(1) : '--', vixColor);
  _set('hdr-rsi', s.rsi ? s.rsi.toFixed(1) : '--', rsiColor);
  _set('hdr-pcr', s.pcr ? s.pcr.toFixed(2) : '--', null);
  // FIX: s.adx is an OBJECT ({adx, diPlus, diMinus}), not a plain number —
  // calling s.adx.toFixed(1) directly threw "s.adx.toFixed is not a function"
  // EVERY time ADX successfully computed (60+ session candles reached), and
  // since this runs at the very top of renderDashboard with no surrounding
  // try/catch, the exception killed the ENTIRE rest of the function for every
  // subsequent 'signal' event for the rest of the session — header badge, ADX
  // panel, PCR/MTF panels, ATM Strike, DTE, Trades count, Suggested Trade all
  // froze at their last value, while price/change kept updating fine because
  // those come from the separate, unaffected 'tick' event handler. This is
  // why "some fields work, some don't" and why it always broke partway
  // through the morning (exactly when ADX first got enough candles).
  _set('hdr-adx', adxVal != null ? adxVal.toFixed(1) : '--', adxColor);
  // ATM + DTE in price hero
  if (s.nifty > 0) {
    var atm = Math.round(s.nifty / 50) * 50;
    _set('atm-strike-display-hero', atm, null);
  }
  if (s.daysToExpiry !== undefined) _set('dte-display-hero', (s.daysToExpiry||0).toFixed(1) + 'd DTE', null);

  // Price
  if (s.nifty > 0) {
    _lastKnownNifty = s.nifty;
    _lastKnownChange = s.change;
    _lastKnownChangePct = s.changePct;
    document.getElementById('price').textContent = s.nifty.toFixed(2);
    const chg = s.change, pct = s.changePct;
    const chgEl = document.getElementById('change');
    chgEl.textContent = (chg >= 0 ? '+' : '') + chg.toFixed(2) + '  (' + (pct >= 0 ? '+' : '') + pct.toFixed(2) + '%)';
    chgEl.className = 'price-change ' + (chg > 0 ? 'up' : chg < 0 ? 'down' : 'flat');
    // Compact top-bar badge — same data, "Punch"-style quick glance (no need to scroll to price hero)
    const hdrChgEl = document.getElementById('header-nifty-chg');
    if (hdrChgEl) {
      hdrChgEl.textContent = (chg >= 0 ? '+' : '') + chg.toFixed(0) + ' pts  ' + (pct >= 0 ? '+' : '') + pct.toFixed(2) + '%';
      hdrChgEl.className = 'hbadge ' + (chg > 0 ? 'pnl-pos' : chg < 0 ? 'pnl-neg' : 'pnl-zero');
    }
  } else {
    // Market closed — use server lastClose or in-memory _lastKnownNifty, whichever available
    const closedPrice = _lastKnownNifty > 0 ? _lastKnownNifty : (s.lastClose > 0 ? s.lastClose : 0);
    if (closedPrice > 0) {
      if (_lastKnownNifty === 0 && s.lastClose > 0) { _lastKnownNifty = s.lastClose; }
      document.getElementById('price').textContent = closedPrice.toFixed(2);
      const chgEl = document.getElementById('change');
      // FIX: _lastKnownChange only ever gets set from a LIVE tick this session.
      // On a fresh page load on a day the market never opens (weekend/holiday
      // restart), no live tick ever arrives, so it stays at its initial 0 —
      // showing a misleading "+0 pts +0.00%" even though the backend now
      // correctly computes the real last-session change. Fall back to the
      // API payload's own s.change/s.changePct (now populated by the backend
      // even on closed days) whenever the local cache hasn't been set yet.
      // 23 Sep — FIX: was `||`, which treats a genuinely-zero
      // _lastKnownChange (market closed exactly flat) the same as
      // never-set, incorrectly falling through to s.change. Now that the
      // initial value above is null (not 0), ?? correctly distinguishes
      // "never set this session" from "genuinely zero".
      const chg = _lastKnownChange ?? s.change ?? 0, pct = _lastKnownChangePct ?? s.changePct ?? 0;
      chgEl.textContent = (chg >= 0 ? '+' : '') + chg.toFixed(2) + '  (' + (pct >= 0 ? '+' : '') + pct.toFixed(2) + '%)  · CLOSED';
      chgEl.className = 'price-change flat';
      const hdrChgEl = document.getElementById('header-nifty-chg');
      if (hdrChgEl && (chg !== 0 || pct !== 0)) {
        hdrChgEl.textContent = (chg >= 0 ? '+' : '') + chg.toFixed(0) + ' pts  ' + (pct >= 0 ? '+' : '') + pct.toFixed(2) + '%';
        hdrChgEl.className = 'hbadge ' + (chg > 0 ? 'pnl-pos' : chg < 0 ? 'pnl-neg' : 'pnl-zero');
      } else if (hdrChgEl) {
        // 19 Dec — on a weekend the feed's "previous close" is Friday's close itself, so the change is exactly 0: say so instead of a fake flat move.
        hdrChgEl.textContent = 'aakhri close';
        hdrChgEl.className = 'hbadge pnl-zero';
      }
    } else {
      document.getElementById('price').textContent = '--';
      document.getElementById('change').textContent = 'Market Closed';
      document.getElementById('change').className = 'price-change flat';
    }
  }
  } catch(e) { console.warn('[renderDashboard] header/price section failed:', e.message); }

  // Signal card
  const sig = s.signal || 'WAIT';
  const conf = s.confidence || 0;
  const sigEl = document.getElementById('signal');
  sigEl.textContent = sig;
  const card = document.getElementById('signal-card');
  card.className = 'signal-card ' + (sig === 'BUY CALL' ? 'buy-call' : sig === 'BUY PUT' ? 'buy-put' : 'wait');
  // 7 Nov: the WAIT box (big WAIT + "kyun ruke hain" strip) is clutter for this user — hide the whole block while the signal is WAIT,
  // show it again the moment a real BUY CALL / BUY PUT appears. Display-only: every element id stays in the DOM, so no JS is affected.
  const _sigWrap = card.closest ? card.closest('.signal-wrap') : null;
  if (_sigWrap) _sigWrap.style.display = (sig === 'BUY CALL' || sig === 'BUY PUT') ? '' : 'none';
  document.getElementById('conf-bar').style.width = conf + '%';
  document.getElementById('conf-text').textContent = 'CONFIDENCE: ' + conf + '%';
  // Conf-bar glow animation — applies when signal is strong conviction
  const confBarEl = document.getElementById('conf-bar');
  if (confBarEl) {
    confBarEl.classList.remove('strong-bull', 'strong-bear');
    if (sig === 'BUY CALL' && conf >= 75) confBarEl.classList.add('strong-bull');
    else if (sig === 'BUY PUT' && conf >= 75) confBarEl.classList.add('strong-bear');
  }
  // Sound alert on signal change
  if (_soundOn && _prevSignal !== null && sig !== _prevSignal) {
    if      (sig === 'BUY CALL') playAlert('call');
    else if (sig === 'BUY PUT')  playAlert('put');
    else                         playAlert('warn');
  }
  // Analytics + tab flash now handled via SSE new_signal event (instant, no delay needed)
  _prevSignal = sig;
  // Confidence strength badge
  const csEl = document.getElementById('conf-strength');
  if (csEl && s.strength && s.strength !== 'WEAK' && sig !== 'WAIT') {
    csEl.textContent = s.strength;
    csEl.className = 'conf-strength ' + (sig === 'BUY CALL' ? 'bull' : 'bear');
    csEl.style.display = 'inline-block';
  } else if (csEl) { csEl.style.display = 'none'; }
  const tick65 = document.getElementById('conf-tick65');
  if (tick65) tick65.style.color = conf >= 65 ? 'var(--green)' : 'var(--dim)';
  try { if (window.WaitStrip) window.WaitStrip.render(s); } catch (e) { console.warn('[WaitStrip] render failed:', e.message); }
  try { if (window.GapWatch) window.GapWatch.render(s); } catch (e) { console.warn('[GapWatch] render failed:', e.message); }
  try { if (window.MarketBrief) window.MarketBrief.render(s); } catch (e) { console.warn('[MarketBrief] render failed:', e.message); }
  try { if (window.SarSaar) window.SarSaar.render(s); } catch (e) { console.warn('[SarSaar] render failed:', e.message); }
  try { if (window.Cockpit) window.Cockpit.render(s); } catch (e) { console.warn('[Cockpit] render failed:', e.message); }

  // RSI
  if (s.rsi != null) {
    document.getElementById('rsi-val').textContent = s.rsi.toFixed(1);
    const srcBadgeEl = document.getElementById('candle-source-badge');
    if (srcBadgeEl) {
      if (s.candleSource === 'yahoo_5m') {
        srcBadgeEl.textContent = '⚠ 5m candles (RSI less precise)';
        srcBadgeEl.style.color = 'var(--amber)';
      } else if (s.candleSource === 'yahoo_1m') {
        srcBadgeEl.textContent = 'Yahoo 1m';
        srcBadgeEl.style.color = 'var(--dim)';
      } else {
        srcBadgeEl.textContent = 'WS 1m ✓';
        srcBadgeEl.style.color = 'var(--dim)';
      }
    }
    const needle = document.getElementById('rsi-needle-g');
    if (needle) {
      const angle = ((s.rsi / 100) * 180) - 90;
      needle.setAttribute('transform', `rotate(${angle}, 65, 65)`);
    }
    const zone = s.rsi < 30 ? 'OVERSOLD' : s.rsi > 70 ? 'OVERBOUGHT' : 'NEUTRAL';
    const zoneEl = document.getElementById('rsi-dial-zone');
    if (zoneEl) { zoneEl.textContent = zone; zoneEl.className = 'rsi-dial-zone ' + (s.rsi < 30 ? 'os' : s.rsi > 70 ? 'ob' : 'neut'); }
    const rsiZone = document.getElementById('rsi-zone');
    if (rsiZone) rsiZone.textContent = zone;
    document.getElementById('rsi-val').style.color = s.rsi < 30 ? 'var(--red)' : 'var(--green)';

    // ── Multi-TF RSI comparison row (1m / 5m / 15m) ──────────────────────────
    const rsiZoneLabel = (v) => v == null ? '--' : v < 30 ? 'OVERSOLD' : v > 70 ? 'OVERBOUGHT' : v > 55 ? 'BULLISH' : v < 45 ? 'BEARISH' : 'NEUTRAL';
    const rsiZoneColor = (v) => v == null ? 'var(--dim)' : v < 30 ? 'var(--red)' : v > 70 ? 'var(--green)' : v > 55 ? 'var(--green)' : v < 45 ? 'var(--red)' : 'var(--amber)';
    const rsi1mV  = s.rsi;
    const rsi5mV  = s.mtf?.tf5m?.rsi  ?? null;
    const rsi15mV = s.mtf?.tf15m?.rsi ?? null;
    [['1m', rsi1mV], ['5m', rsi5mV], ['15m', rsi15mV]].forEach(([tf, val]) => {
      const vEl = document.getElementById('rsi-' + tf + '-compare');
      const zEl = document.getElementById('rsi-' + tf + '-zone');
      if (vEl) { vEl.textContent = val != null ? val.toFixed(1) : '--'; vEl.style.color = rsiZoneColor(val); }
      if (zEl) { zEl.textContent = rsiZoneLabel(val); zEl.style.color = rsiZoneColor(val); }
    });
    const sigEl = document.getElementById('rsi-multi-signal');
    if (sigEl) {
      if (rsi5mV != null && rsi15mV != null) {
        const bull = rsi5mV > 55 && rsi15mV > 55;
        const bear = rsi5mV < 45 && rsi15mV < 45;
        sigEl.textContent = bull ? '✅ BULL' : bear ? '🔴 BEAR' : '⚠️ MIX';
        sigEl.style.color = bull ? 'var(--green)' : bear ? 'var(--red)' : 'var(--amber)';
      } else { sigEl.textContent = '--'; sigEl.style.color = 'var(--dim)'; }
    }

    // ── Update the 3 individual RSI mini meters ───────────────────────────────
    const rsi1hV = s.mtf?.tf1h?.rsi ?? null;
    updateRsiMiniMeter('5m',  rsi5mV);
    updateRsiMiniMeter('15m', rsi15mV);
    updateRsiMiniMeter('1h',  rsi1hV);

    // Candle source badge (visible version)
    const srcVis = document.getElementById('candle-source-badge-vis');
    if (srcVis && s.candleSource) srcVis.textContent = s.candleSource === 'yahoo' ? 'Yahoo Finance' : s.candleSource === 'angel' ? 'AngelOne WS ✓' : s.candleSource;
  }

  // VWAP
  if (s.vwap != null) {
    document.getElementById('vwap-val').textContent = s.vwap.toFixed(2);
    if (s.nifty > 0) {
      const pos = s.nifty > s.vwap ? 'ABOVE VWAP ✅' : 'BELOW VWAP ⚠️';
      document.getElementById('vwap-pos').textContent = pos;
      document.getElementById('vwap-sub').textContent = s.nifty > s.vwap ? 'Bullish bias' : 'Bearish bias';
    }
  }
  // VWAP multi-TF
  {
    const vwapAbove = (vwap, price) => vwap != null && price > 0 ? price > vwap : null;
    const vwapLabel = (a) => a == null ? '--' : a ? '↑ ABOVE' : '↓ BELOW';
    const vwapColor = (a) => a == null ? 'var(--dim)' : a ? 'var(--green)' : 'var(--red)';
    const v1m  = vwapAbove(s.vwap,             s.nifty);
    const v5m  = vwapAbove(s.mtf?.tf5m?.vwap,  s.nifty);
    const v15m = vwapAbove(s.mtf?.tf15m?.vwap, s.nifty);
    [['1m', v1m], ['5m', v5m], ['15m', v15m]].forEach(([tf, a]) => {
      const el = document.getElementById('vwap-' + tf + '-pos');
      if (el) { el.textContent = vwapLabel(a); el.style.color = vwapColor(a); }
    });
    const vsig = document.getElementById('vwap-multi-signal');
    if (vsig) {
      if (v5m != null && v15m != null) {
        const bull = v5m && v15m, bear = !v5m && !v15m;
        vsig.textContent = bull ? '✅ BULL' : bear ? '🔴 BEAR' : '⚠️ MIX';
        vsig.style.color = bull ? 'var(--green)' : bear ? 'var(--red)' : 'var(--amber)';
      } else { vsig.textContent = '--'; vsig.style.color = 'var(--dim)'; }
    }
  }

  // EMA
  if (s.ema9 != null) {
    document.getElementById('ema9-val').textContent = s.ema9.toFixed(1);
    document.getElementById('ema21-val').textContent = s.ema21.toFixed(1);
    const crossTrend = s.ema9 > s.ema21 ? '↑ BULL' : '↓ BEAR';
    document.getElementById('ema-trend').textContent = crossTrend;
  }
  // EMA multi-TF
  {
    const emaLabel = (e9, e21) => e9 == null || e21 == null ? '--' : e9 > e21 ? '↑ BULL' : '↓ BEAR';
    const emaColor = (e9, e21) => e9 == null || e21 == null ? 'var(--dim)' : e9 > e21 ? 'var(--green)' : 'var(--red)';
    [
      ['1m',  s.ema9,            s.ema21],
      ['5m',  s.mtf?.tf5m?.ema9, s.mtf?.tf5m?.ema21],
      ['15m', s.mtf?.tf15m?.ema9,s.mtf?.tf15m?.ema21],
    ].forEach(([tf, e9, e21]) => {
      const el = document.getElementById('ema-' + tf + '-cross');
      if (el) { el.textContent = emaLabel(e9, e21); el.style.color = emaColor(e9, e21); }
    });
    const esig = document.getElementById('ema-multi-signal');
    if (esig) {
      const e5n = s.mtf?.tf5m?.ema9, e5x = s.mtf?.tf5m?.ema21;
      const e15n = s.mtf?.tf15m?.ema9, e15x = s.mtf?.tf15m?.ema21;
      if (e5n != null && e5x != null && e15n != null && e15x != null) {
        const bull = e5n > e5x && e15n > e15x, bear = e5n < e5x && e15n < e15x;
        esig.textContent = bull ? '✅ BULL' : bear ? '🔴 BEAR' : '⚠️ MIX';
        esig.style.color = bull ? 'var(--green)' : bear ? 'var(--red)' : 'var(--amber)';
      } else { esig.textContent = '--'; esig.style.color = 'var(--dim)'; }
    }
  }

  // Candle Pattern — multi-timeframe (5m / 15m / 1h) + 1m
  {
    const nameMap = {
      'HAMMER'            : '🔨 HAMMER',
      'SHOOTING_STAR'     : '⭐ SHOOT STAR',
      'INVERTED_HAMMER'   : '🕯️ INV HAMMER',
      'DOJI'              : '➕ DOJI',
      'BULLISH_ENGULFING' : '🟢 BULL ENGULF',
      'BEARISH_ENGULFING' : '🔴 BEAR ENGULF',
      'STRONG_BULL'       : '📈 STRONG BULL',
      'STRONG_BEAR'       : '📉 STRONG BEAR',
      'NONE'              : '--',
    };
    const dirCol = d => d === 'BULLISH' ? 'var(--green)' : d === 'BEARISH' ? 'var(--red)' : 'var(--dim)';

    function paintTFRow(prefix, cp) {
      if (!cp) return;
      const nm  = document.getElementById(prefix + '-name');
      const dr  = document.getElementById(prefix + '-dir');
      const col = dirCol(cp.direction);
      if (nm) { nm.textContent = nameMap[cp.pattern] || cp.pattern || '--'; nm.style.color = cp.pattern === 'NONE' ? 'var(--dim)' : col; }
      if (dr) { dr.textContent = (cp.direction && cp.direction !== 'NEUTRAL') ? cp.direction : ''; dr.style.color = col; }
      [1,2,3].forEach(i => {
        const dot = document.getElementById(prefix + '-dot' + i);
        if (dot) dot.style.background = i <= (cp.strength || 0) ? col : 'var(--border)';
      });
    }

    // MTF rows (5m / 15m / 1h) from cpMTF
    if (s.cpMTF) {
      paintTFRow('cp5',  s.cpMTF.cp5m);
      paintTFRow('cp15', s.cpMTF.cp15m);
      paintTFRow('cp1h', s.cpMTF.cp1h);
      const badge = document.getElementById('cp-consensus-badge');
      if (badge) {
        badge.textContent = s.cpMTF.cpConsensusLabel || '--';
        badge.style.background = s.cpMTF.cpConsensus === 'BULLISH' ? 'rgba(0,255,136,0.15)'
                                : s.cpMTF.cpConsensus === 'BEARISH' ? 'rgba(255,60,60,0.15)'
                                : 'var(--border)';
        badge.style.color = s.cpMTF.cpConsensus === 'BULLISH' ? 'var(--green)'
                          : s.cpMTF.cpConsensus === 'BEARISH' ? 'var(--red)'
                          : 'var(--dim)';
      }
    }

    // 1m legacy row
    if (s.candlePattern) {
      const cp = s.candlePattern;
      const col = dirCol(cp.direction);
      const nm  = document.getElementById('cp-name');
      const dr  = document.getElementById('cp-direction');
      const rs  = document.getElementById('cp-reason');
      if (nm) { nm.textContent = nameMap[cp.pattern] || cp.pattern || '--'; nm.style.color = cp.pattern === 'NONE' ? 'var(--dim)' : col; }
      if (dr) { dr.textContent = cp.direction || '--'; dr.style.color = col; }
      if (rs)   rs.textContent = cp.reason || 'No pattern detected';
      [1,2,3].forEach(i => {
        const dot = document.getElementById('cp-dot' + i);
        if (dot) dot.style.background = i <= (cp.strength || 0) ? col : 'var(--border)';
      });
    }
  }



  // VIX
  try {
  if (s.vix != null) {
    document.getElementById('vix-val').textContent = s.vix.toFixed(2);
    document.getElementById('vix-sig').textContent = s.vixSignal || 'AUTO ✅';
    const vixCard = document.getElementById('vix-card');
    if (vixCard) { if (s.vix > 20) vixCard.classList.add('pv-card-alert'); else vixCard.classList.remove('pv-card-alert'); }
  }
  } catch(e) { console.warn('[renderDashboard] VIX section failed:', e.message); }

  // ADX
  // FIX: previously unguarded — a throw anywhere in this block (or any block
  // below it) would silently kill the rest of this 780-line function, leaving
  // every widget after the failure point stuck on its placeholder text
  // indefinitely (this is exactly what caused ADX/momentum/checklist panels
  // to freeze for hours while VIX/RSI/PCR above kept updating fine).
  try {
  // 5m/15m/1h ADX comparison chip — populated regardless of whether the 1m
  // ADX below is ready yet, so the chart-comparable numbers show up as soon
  // as the MTF engine has them, independent of the 1m warmup gate.
  {
    const _a5  = s.mtf?.tf5m?.adx,  _a15 = s.mtf?.tf15m?.adx,  _a1h = s.mtf?.tf1h?.adx;
    const cmp = document.getElementById('adx-mtf-compare');
    if (cmp) {
      cmp.textContent =
        '5m ' + (_a5  != null ? _a5.toFixed(1)  : '--') + ' · ' +
        '15m ' + (_a15 != null ? _a15.toFixed(1) : '--') + ' · ' +
        '1h ' + (_a1h != null ? _a1h.toFixed(1) : '--');
    }
  }
  if (s.adx && s.adx.adx != null) {
    const adx = s.adx.adx; const dip = s.adx.diPlus; const dim = s.adx.diMinus;
    document.getElementById('adx-val').textContent = adx.toFixed(1);
    document.getElementById('adx-dip').textContent = dip != null ? dip.toFixed(1) : '--';
    document.getElementById('adx-dim').textContent = dim != null ? dim.toFixed(1) : '--';
    const bar = document.getElementById('adx-bar');
    const pct = Math.min((adx / 40) * 100, 100);
    bar.style.width = pct + '%';
    bar.style.background = adx < 20 ? 'var(--red)' : adx < 25 ? 'var(--amber)' : adx < 40 ? 'var(--green)' : 'var(--blue)';
    const label = adx < 20 ? 'CHOPPY' : adx < 25 ? 'WEAK TREND' : adx < 40 ? 'TRENDING' : 'EXPLOSIVE';
    document.getElementById('adx-zone').textContent = label;
    // 14 Oct — use the engine's real gate (VIX-dynamic floor, short-TF breakout waiver) instead of a hardcoded 20
    const _gFloor = s.adxGate?.floor ?? 20, _gWaived = !!s.adxGate?.waived;
    const _gOpen  = adx >= _gFloor || _gWaived;
    document.getElementById('adx-trend-label').textContent = _gOpen
      ? (_gWaived ? 'GATE OPEN ✅ (5m/15m ADX waiver)' : 'GATE OPEN ✅ (floor ' + _gFloor + ')')
      : 'GATE CLOSED ⛔ (floor ' + _gFloor + ')';
    document.getElementById('adx-card').style.borderLeft = _gOpen ? '2px solid var(--green)' : '2px solid var(--red)';
  } else {
    // Pre-market / closed — reset to waiting state
    document.getElementById('adx-val').textContent = '--';
    document.getElementById('adx-dip').textContent = '--';
    document.getElementById('adx-dim').textContent = '--';
    document.getElementById('adx-bar').style.width = '0%';
    document.getElementById('adx-zone').textContent = '--';
    document.getElementById('adx-trend-label').textContent = s.adx === null ? '⏳ ADX warming up (1m needs 60 candles, ~10:15) — gate inactive, not closed' : 'LOADING';
    document.getElementById('adx-card').style.borderLeft = '2px solid var(--amber)';
  }
  } catch(e) { console.warn('[renderDashboard] ADX section failed:', e.message); }

  // MTF
  try {
  const mtf = s.mtf;
  if (mtf) {
    const badge = document.getElementById('mtf-badge');
    if (badge) { badge.textContent = mtf.signal || 'WAIT';
    badge.className = 'mtf-align-badge ' + (mtf.signal === 'BUY CALL' ? 'bull' : mtf.signal === 'BUY PUT' ? 'bear' : 'wait'); }

    // Show/hide the 5m warmup notice
    const warming5m = document.getElementById('mtf-5m-warming');
    if (warming5m) {
      warming5m.style.display = mtf.tf5mWarming ? 'inline-block' : 'none';
      if (mtf.tf5mWarming && mtf.tf5mBarsNeeded > 0) {
        warming5m.title = `5m needs ${mtf.tf5mBarsNeeded} more bars (~${mtf.tf5mBarsNeeded * 5} min) to be ready`;
      }
    }
    ['5m','15m','1h'].forEach(tf => {
      const tfData = tf === '5m' ? mtf.tf5m : tf === '15m' ? mtf.tf15m : mtf.tf1h;
      if (!tfData) return;
      const sigEl = document.getElementById('mtf-' + tf + '-sig');
      if (sigEl) {
        sigEl.textContent = tfData.signal || 'NEUTRAL';
        sigEl.className = 'mtf-sig ' + (tfData.signal === 'BULLISH' ? 'sig-bull' : tfData.signal === 'BEARISH' ? 'sig-bear' : 'sig-neut');
      }
      const rsiEl = document.getElementById('mtf-' + tf + '-rsi');
      if (rsiEl) rsiEl.textContent = tfData.rsi != null ? tfData.rsi.toFixed(1) : '--';
      const emaEl = document.getElementById('mtf-' + tf + '-ema');
      if (emaEl) emaEl.textContent = tfData.ema9 != null ? (tfData.ema9 > tfData.ema21 ? '↑' : '↓') : '--';
      const vwapEl = document.getElementById('mtf-' + tf + '-vwap');
      if (vwapEl && s.nifty > 0 && tfData.vwap != null) vwapEl.textContent = s.nifty > tfData.vwap ? '↑' : '↓';
      // Alignment bar
      const alignEl = document.getElementById('align-' + tf);
      if (alignEl) {
        alignEl.style.background = tfData.signal === 'BULLISH' ? 'var(--green)' : tfData.signal === 'BEARISH' ? 'var(--red)' : 'var(--amber)';
        alignEl.style.opacity = '0.8';
      }
    });
  }
  } catch(e) { console.warn('[renderDashboard] MTF section failed:', e.message); }

  // PCR — auto-fetched from NSE option chain every 3 min
  try {
  if (s.pcr != null) {
    document.getElementById('pcr-val').textContent = s.pcr.toFixed(2);
    document.getElementById('pcr-sig').textContent = s.pcrSignal || '--';
    const pcrCard = document.getElementById('pcr-card');
    if (pcrCard) { if (s.pcr < 0.7 || s.pcr > 1.5) pcrCard.classList.add('pv-card-alert'); else pcrCard.classList.remove('pv-card-alert'); }
  }
  } catch(e) { console.warn('[renderDashboard] PCR section failed:', e.message); }
  if (s.atmPcr != null) {
    document.getElementById('atm-pcr-val').textContent = s.atmPcr.toFixed(2);
    document.getElementById('atm-pcr-sig').textContent = s.atmPcrSignal || '--';
    try { _atmPcrContext(s); } catch (e) { console.warn('[atmPcrContext]', e.message); }
  }
  // Show AUTO ✅, FETCHING… or NSE UNAVAILABLE based on pcrSource + pcrUnavailable
  const isAuto = s.pcrSource === 'auto';
  const nseUnavailable = s.pcrUnavailable === true;
  const isBNProxy = s.pcrFromIndex === 'BANKNIFTY';
  let srcLbl = isAuto ? 'AUTO ✅' : nseUnavailable ? 'NSE UNAVAIL' : (s.pcr != null ? 'MANUAL' : 'FETCHING…');
  let srcColor = isAuto ? 'var(--green)' : nseUnavailable ? 'var(--red)' : (s.pcr != null ? 'var(--amber)' : 'var(--dim)');
  if (isAuto && isBNProxy) { srcLbl = 'BANKNIFTY PROXY'; srcColor = 'var(--amber)'; }
  // When NSE is unavailable, update the signal labels too so they don't stay on "FETCHING…"
  if (nseUnavailable && s.pcr == null) {
    document.getElementById('pcr-sig').textContent = 'NSE UNAVAIL';
    document.getElementById('atm-pcr-sig').textContent = 'NSE UNAVAIL';
  }
  const pcrSrcEl = document.getElementById('pcr-source-lbl');
  const atmSrcEl = document.getElementById('atm-pcr-source-lbl');
  const bnTitle = isBNProxy ? 'Nifty PCR sources unavailable — showing BankNifty option chain PCR as a sentiment proxy' : '';
  if (pcrSrcEl) { pcrSrcEl.textContent = srcLbl; pcrSrcEl.style.color = srcColor; pcrSrcEl.title = bnTitle; }
  if (atmSrcEl) { atmSrcEl.textContent = srcLbl; atmSrcEl.style.color = srcColor; atmSrcEl.title = bnTitle; }

  // Strike range
  // FIX: everything from here to just before renderMomentum()/renderBTST() at
  // the end of this function was previously unguarded — one bad field access
  // anywhere in this ~320-line middle section would silently stop the function,
  // and Momentum/BTST (rendered last) would never update. Wrapped so those
  // final widgets still get a chance to render even if something here fails.
  try {
  document.getElementById('strike-range').textContent = s.strikeRange || 'ATM ±200';

  // FIX: ATM strike display — the #1 thing an option buyer needs to see
  const atmEl = document.getElementById('atm-strike-display');
  if (atmEl) {
    const atm = s.atmStrike || (s.nifty > 0 ? Math.round(s.nifty / 50) * 50 : null);
    atmEl.textContent = atm ? atm.toString() : '--';
  }

  // FIX: DTE display — theta risk is very different at 6 DTE vs 1 DTE
  const dteEl = document.getElementById('dte-display');
  if (dteEl) {
    const dte = s.daysToExpiry;
    dteEl.textContent = dte != null ? parseFloat(dte).toFixed(1) + ' d' : '-- d';
    // Color code: red on expiry day (DTE < 1), amber on penultimate day (DTE < 2)
    dteEl.style.color = dte != null && dte < 1 ? 'var(--red)' : dte != null && dte < 2 ? 'var(--amber)' : 'var(--purple)';
  }

  const cur = s.nifty > 0 ? s.nifty : _lastKnownNifty;

  // Status dot + entry window label
  // During market hours, show LIVE as long as we have a price (WS→Yahoo fallback
  // switching should NOT flash WAITING — that's an internal source switch, not an outage).
  // Only show WAITING if genuinely no price data at all.
  const dot = document.getElementById('status-dot');
  const statusTxt = document.getElementById('status-txt');
  if (dot && statusTxt) {
    const hasPrice = (s.nifty > 0) || (s.lastClose > 0);
    const marketHours = (() => {
      const ist = new Date(new Date().toLocaleString('en-US', {timeZone:'Asia/Kolkata'}));
      const secs = ist.getHours()*3600 + ist.getMinutes()*60 + ist.getSeconds();
      return ist.getDay() >= 1 && ist.getDay() <= 5 && secs >= 9*3600+15*60 && secs <= 15*3600+30*60;
    })();
    const isLive = marketHours && hasPrice;
    dot.className = isLive ? 'dot-live' : 'dot-off';
    statusTxt.textContent = isLive ? 'LIVE' : (marketHours ? 'WAITING' : 'CLOSED · last close');
    // when closed, ticker (updateHeaderBadges) owns the text — don't overwrite here
  }

  // Entry window badge
  const ewEl = document.getElementById('entry-window-badge');
  if (ewEl && s.entryWindow) {
    const ew = s.entryWindow;
    if (ew.status === 'closed') {
      ewEl.style.display = 'none';
    } else {
      const ewColor = ew.status === 'trade' ? 'var(--green)' : ew.status === 'caution' ? 'var(--amber)' : 'var(--red)';
      const ewBg    = ew.status === 'trade' ? 'rgba(0,255,136,0.08)' : ew.status === 'caution' ? 'rgba(255,187,0,0.08)' : 'rgba(255,34,68,0.08)';
      ewEl.textContent  = ew.label;
      ewEl.style.color  = ewColor;
      ewEl.style.background = ewBg;
      ewEl.style.borderColor = ewColor;
      ewEl.style.display = 'inline-block';
    }
  }

  // Signal streak confirmation badge
  const streakEl = document.getElementById('signal-streak');
  if (streakEl) {
    const streak = s.signalStreak || 0;
    if (s.signal !== 'WAIT' && streak >= 2) {
      streakEl.textContent = `✅ CONFIRMED (${streak} cycles)`;
      streakEl.style.color = 'var(--green)';
      streakEl.style.display = 'block';
    } else if (streak === 1) {
      streakEl.textContent = `⏳ CONFIRMING… (1/2)`;
      streakEl.style.color = 'var(--amber)';
      streakEl.style.display = 'block';
    } else {
      streakEl.style.display = 'none';
    }
  }

  // Reasons
  const reasonsEl = document.getElementById('reasons');
  if (reasonsEl && s.reason && s.reason.length) {
    // 7 Nov: band market mein pichle session ki lines "live" jaisi dikhti thi (RSI 96 Strong bullish ✅ + Market not open yet).
    // Ab pehli line "market band/khula nahi" ho to baaki lines ko "pichle session ka data" ke label ke saath dikhate hain. Display-only.
    const _closedRe = /Market (not open yet|closed)/i;
    const _isClosed = _closedRe.test(String(s.reason[0] || ''));
    const _rows = s.reason.map(r => `<div class="reason-row"${_isClosed && !_closedRe.test(String(r)) ? ' style="opacity:.55"' : ''}>${_ajEsc(r)}</div>`);
    if (_isClosed && _rows.length > 1) _rows.splice(1, 0, '<div class="reason-row" style="opacity:.8;font-size:11px">⏸ Neeche ki lines pichle session ka data hain (abhi live nahi)</div>');
    reasonsEl.innerHTML = _rows.join('');
  }

  // Footer
  const footDot = document.getElementById('foot-dot');
  const footTxt = document.getElementById('footer-txt');
  if (footDot) footDot.className = (s.connected || s.nifty > 0) ? 'dot-live' : 'dot-off';
  if (footTxt) {
    if (s.lastUpdated) {
      const d = new Date(s.lastUpdated);
      const srcLabel = s.source === 'websocket' ? 'WS ✓' : s.source === 'yahoo' ? 'Yahoo' : (s.source || '--');
      footTxt.textContent = 'Last update: ' + d.toLocaleTimeString('en-IN') + ' | Source: ' + srcLabel;
    } else {
      footTxt.textContent = s.connected ? 'Connected' : 'Waiting for data...';
    }
  }

  // SR Levels
  if (s.srLevels) {
    const cur = s.nifty > 0 ? s.nifty : _lastKnownNifty;  // use last known price when market closed
    const _lsr = liveSR(s, cur);
    const res = _lsr.res;
    const sup = _lsr.sup;
    if (res) {
      document.getElementById('near-res').textContent = res.price;
      document.getElementById('near-res-dist').textContent = cur > 0 ? Math.abs(cur - res.price).toFixed(0) + ' points away' : '-- points away';
    }
    if (sup) {
      document.getElementById('near-sup').textContent = sup.price;
      document.getElementById('near-sup-dist').textContent = cur > 0 ? Math.abs(cur - sup.price).toFixed(0) + ' points away' : '-- points away';
    }
    if (cur > 0) document.getElementById('sr-current').textContent = cur.toFixed(2);

    // PA Signal display
    const paEl = document.getElementById('pa-signal-box');
    if (paEl) {
      const pa = s.paSignal;
      if (pa) {
        const icons  = { SUPPORT_BOUNCE:'🔄 Bouncing from Support', SUPPORT_BREAK:'💥 Support Broken — Bearish!', RESISTANCE_REJECT:'🔄 Rejected at Resistance', RESISTANCE_BREAK:'🚀 Resistance Broken — Bullish!' };
        const colors = { SUPPORT_BOUNCE:'var(--green)', SUPPORT_BREAK:'var(--red)', RESISTANCE_REJECT:'var(--red)', RESISTANCE_BREAK:'var(--green)' };
        paEl.innerHTML = `<span style="color:${colors[pa.type]||'var(--amber)'};font-weight:700;">${icons[pa.type]||pa.type}</span> <span style="color:var(--dim);font-size:12px;">@ ${pa.level?.price} (${Math.abs(pa.dist||0).toFixed(0)}pts)</span>`;
      } else {
        paEl.innerHTML = '<span style="color:var(--dim)">Price away from key levels</span>';
      }
    }

    // Entry Quality Score update
    const eqScore = document.getElementById('eq-score');
    const eqGrade = document.getElementById('eq-grade');
    const eqBar   = document.getElementById('eq-bar');
    if (eqScore && s.entryQuality) {
      const eq = s.entryQuality;
      const score = eq.score || 0;
      const grade = eq.grade || '-';
      const color = score >= 65 ? 'var(--green)' : score >= 40 ? 'var(--amber)' : score > 0 ? 'var(--red)' : 'var(--dim)';
      eqScore.textContent = score > 0 ? score : '--';
      eqScore.style.color = color;
      eqGrade.textContent = grade;
      eqGrade.style.color = color;
      if (eqBar) { eqBar.style.width = score + '%'; eqBar.style.background = color; }
    }

    const updEl = document.getElementById('sr-updated');
    if (updEl && s.srLevels.updatedAt) updEl.textContent = new Date(s.srLevels.updatedAt).toLocaleTimeString('en-IN');
    // Dirty flag: SR levels recalc every 10 min — skip full DOM rebuild on every 3s poll
    const listEl = document.getElementById('sr-levels-list');
    // 2 Nov — also redraw when price has moved 5+ pts since the last draw: the list was rebuilt only every 10 min, so the
    // distances (and the ▲/▼ side) lagged the live price by up to 30 pts (e.g. 09:20 showed WH "▲48" while the tile said 18 away).
    if (listEl && s.srLevels.levels && s.srLevels.levels.length && (s.srLevels.updatedAt !== _lastSRUpdatedAt || (cur > 0 && Math.abs(cur - _lastSRDrawPrice) >= 5))) {
      _lastSRUpdatedAt = s.srLevels.updatedAt;
      _lastSRDrawPrice = cur;
      const isDayMode = document.documentElement.classList.contains('vn-day');
      const TYPE_COLOR = { R3:'#ff4d4d', R2:'#ff6b6b', R1:'#ff9999', PP: isDayMode ? '#8b6508' : '#ffd700',
                           S1:'#99ddff', S2:'#66bbff', S3:'#3399ff',
                           PDH:'#ffaa55', PDL:'#55aaff', WH:'#ff77aa', WL:'#77aaff', MP:'#cc88ff' };
      listEl.innerHTML = (_adjLevels(s, cur) || s.srLevels.levels).map(lv => {
        const isAbove = lv.price > cur;
        const dist    = cur > 0 ? Math.abs(cur - lv.price).toFixed(0) : '--';
        const color   = TYPE_COLOR[lv.type] || 'var(--dim)';
        const arrow   = isAbove ? '▲' : '▼';
        const arrowColor = isAbove ? 'var(--green)' : 'var(--red)';
        return `<div style="display:flex;justify-content:space-between;align-items:center;padding:3px 6px;border-bottom:1px solid rgba(255,255,255,0.04);font-size:13px;">` +
          `<span style="color:${color};font-weight:700;min-width:36px;">${lv.type}</span>` +
          `<span style="color:var(--dim);flex:1;padding:0 4px;">${lv.label}</span>` +
          `<span style="color:${color};font-family:'Share Tech Mono',monospace;min-width:52px;text-align:right;">${lv.price}</span>` +
          `<span style="color:${arrowColor};min-width:22px;text-align:right;padding-left:4px;">${arrow}${dist}</span>` +
          `</div>`;
      }).join('');
    }
  }

  // Early momentum
  if (s.earlyMom) {
    const em = s.earlyMom;

    // ── Card border / glow class ──────────────────────────────────────────────
    const card = document.getElementById('em-card');
    if (card) {
      card.classList.remove('em-bull', 'em-bear', 'em-strong');
      const isBull = em.signal === 'BULL' || em.signal === 'BULLISH';
      const isBear = em.signal === 'BEAR' || em.signal === 'BEARISH';
      if (isBull) card.classList.add('em-bull');
      if (isBear) card.classList.add('em-bear');
      if ((isBull || isBear) && em.strength >= 2) card.classList.add('em-strong');
    }

    // ── Badge — short signal word only (label goes to em-desc) ───────────────
    const badge = document.getElementById('em-badge');
    if (badge) {
      const sigText = em.signal === 'BULL' ? '▲ BULL' : em.signal === 'BEAR' ? '▼ BEAR' : '— NEUTRAL';
      const sigColor = (em.signal === 'BULL' || em.signal === 'BULLISH') ? 'var(--green)'
                     : (em.signal === 'BEAR' || em.signal === 'BEARISH') ? 'var(--red)' : 'var(--amber)';
      badge.textContent = sigText;
      badge.style.color = sigColor;
      badge.style.borderColor = sigColor;
      badge.style.background = (em.signal === 'BULL' || em.signal === 'BULLISH') ? 'rgba(0,255,136,0.08)'
                              : (em.signal === 'BEAR' || em.signal === 'BEARISH') ? 'rgba(255,34,68,0.08)' : 'rgba(255,187,0,0.08)';
    }

    // ── Fetch counter ─────────────────────────────────────────────────────────
    const fetchCountEl = document.getElementById('em-fetch-count');
    if (fetchCountEl && em.fetchCount > 0) {
      fetchCountEl.textContent = '#' + em.fetchCount;
    }

    // ── Score bar (−9 to +9, centre axis) ────────────────────────────────────
    const scoreNum = document.getElementById('em-score-num');
    const scoreFill = document.getElementById('em-score-fill');
    if (scoreNum && em.score != null) {
      scoreNum.textContent = em.score > 0 ? '+' + em.score : em.score;
      scoreNum.style.color = em.score > 0 ? 'var(--green)' : em.score < 0 ? 'var(--red)' : 'var(--amber)';
    }
    if (scoreFill && em.score != null) {
      const pct = ((em.score + 9) / 18) * 100;  // 0–100% across track
      const half = 50;
      if (em.score > 0) {
        // Bull: fill rightward from centre
        scoreFill.style.left = half + '%';
        scoreFill.style.width = (pct - half) + '%';
        scoreFill.style.background = 'var(--green)';
      } else if (em.score < 0) {
        // Bear: fill leftward from centre
        scoreFill.style.left = pct + '%';
        scoreFill.style.width = (half - pct) + '%';
        scoreFill.style.background = 'var(--red)';
      } else {
        // Exactly zero: no fill, just the centre marker
        scoreFill.style.left = half + '%';
        scoreFill.style.width = '0%';
        scoreFill.style.background = 'var(--amber)';
      }
    }

    // ── Description label ─────────────────────────────────────────────────────
    const descEl = document.getElementById('em-desc');
    if (descEl) descEl.textContent = em.label || '--';

    // ── Vote breakdown ────────────────────────────────────────────────────────
    const votesEl = document.getElementById('em-votes');
    if (votesEl && em.votes && em.votes.length) {
      votesEl.innerHTML = em.votes.map((v, i) => {
        const vote = typeof v === 'object' ? v.vote : v;
        const name = (typeof v === 'object' && v.name) ? v.name : ('Vote ' + (i+1));
        const reason = (typeof v === 'object' && v.reason) ? v.reason : '';
        const icon = vote > 0 ? '▲' : vote < 0 ? '▼' : '○';
        const color = vote > 0 ? 'var(--green)' : vote < 0 ? 'var(--red)' : 'var(--dim)';
        const isLast = i === em.votes.length - 1;
        return `<div class="em-vote-row"${isLast?' style="border-bottom:none;"':''}>`
          + `<span class="em-vote-icon" style="color:${color};">${icon}</span>`
          + `<span class="em-vote-name">${name}</span>`
          + `<span class="em-vote-reason" style="color:var(--dim);">${reason}</span>`
          + `</div>`;
      }).join('');
    }
  }

  // OI Buildup / Walls
  if (s.oiBuildup) {
    const oi = s.oiBuildup;
    const callWall = document.getElementById('oi-call-wall');
    const putWall = document.getElementById('oi-put-wall');
    const ceDelta = document.getElementById('oi-ce-delta');
    const peDelta = document.getElementById('oi-pe-delta');
    if (callWall) callWall.textContent = oi.maxCEoiStrike || '--';
    if (putWall) putWall.textContent = oi.maxPEoiStrike || '--';
    // 1 Dec: show the delta AT the wall strike (was the whole-chain total under the wall name); window = vs previous fetch
    const _wCE = oi.wallCEchange != null ? oi.wallCEchange : null, _wPE = oi.wallPEchange != null ? oi.wallPEchange : null;
    const _win = oi.windowSec != null ? ' (last ' + oi.windowSec + 's)' : '';
    if (ceDelta && _wCE != null) ceDelta.textContent = 'CE OI Δ ' + (_wCE > 0 ? '+' : '') + Math.round(_wCE) + _win;
    else if (ceDelta && oi.totalCEoiChange != null) ceDelta.textContent = 'CE OI Δ (chain) ' + (oi.totalCEoiChange > 0 ? '+' : '') + Math.round(oi.totalCEoiChange);
    if (peDelta && _wPE != null) peDelta.textContent = 'PE OI Δ ' + (_wPE > 0 ? '+' : '') + Math.round(_wPE) + _win;
    else if (peDelta && oi.totalPEoiChange != null) peDelta.textContent = 'PE OI Δ (chain) ' + (oi.totalPEoiChange > 0 ? '+' : '') + Math.round(oi.totalPEoiChange);
  }

  // ── Murarka Strategy Panel update ────────────────────────────────────────────
  updateMurarkaPanel(s);
  try { renderBiasFlip(s.biasFlip); } catch (e) { console.warn('[biasFlip]', e.message); }

  // Header P&L from trades
  const summary = getTradeSummaryLocal();
  const pnlEl = document.getElementById('header-pnl');
  const tradesEl = document.getElementById('header-trades');
  if (pnlEl) {
    pnlEl.title = 'Telegram signals ka 1-lot journal. Auto Journal (2 lots) alag hai.'; pnlEl.textContent = 'Signal Journal P&L: ₹' + summary.realizedPnl.toFixed(0);   // 27 Oct — renamed: this journal also auto-logs every Telegram signal (1 lot), so it is not the user's own manual trades
    pnlEl.className = 'hbadge ' + (summary.realizedPnl > 0 ? 'pnl-pos' : summary.realizedPnl < 0 ? 'pnl-neg' : 'pnl-zero');
  }
  if (tradesEl) tradesEl.textContent = summary.total + ' Trade' + (summary.total !== 1 ? 's' : '');
  _riskGuard();

  // PCR History — only redraw slope chart when data actually changed (canvas draw is expensive)
  if (s.pcrHistory) {
    updatePCRTrend(s.pcrHistory);
    const pcrFingerprint = s.pcrHistory.length + '|' + (s.pcrHistory[s.pcrHistory.length - 1]?.pcr ?? '');
    if (pcrFingerprint !== renderDashboard._lastPcrFP) {
      renderDashboard._lastPcrFP = pcrFingerprint;
      drawPCRSlopeChart(s.pcrHistory);
    }
  }
  if (s.pcrSlope) updatePCRSlopeLabel(s.pcrSlope);

  // Fibonacci Retracement card (Physics of Trading — Law 3)
  updateFiboCard(s.fiboCard);


  // Breadth UI — always update so data is fresh when user switches to tab
  if (s.breadth) updateBreadthUI(s.breadth);
  try { if (window.BreadthPulse) window.BreadthPulse.render(s); } catch (e) { console.warn('[BreadthPulse]', e.message); }
  try { if (window.GlobalPulse) window.GlobalPulse.render(s); } catch (e) { console.warn('[GlobalPulse]', e.message); }
  try { if (window.ToolsPulse) window.ToolsPulse.render(s); } catch (e) { console.warn('[ToolsPulse]', e.message); }
  try { if (window.PaperTrade) window.PaperTrade.render(s); } catch (e) { console.warn('[PaperTrade]', e.message); }
  try { if (window.GoLive) window.GoLive.render(); } catch (e) { console.warn('[GoLive]', e.message); }
  // Global UI — only re-render when data actually changes (sector heatmap is DOM-heavy)
  if (s.global) {
    const globalFP = (s.global.globalBias || '') + '|' + (s.global.updatedAt || '');
    if (globalFP !== renderDashboard._lastGlobalFP) {
      renderDashboard._lastGlobalFP = globalFP;
      updateGlobalUI(s.global);
      updateSectorHeatmap(s.global.sectors);
    }
  }
  // Calendar (render whenever data is available)
  if (s.calendarEvents && s.calendarEvents.length) {
    renderCalendarEvents(s.calendarEvents);
  }
  // FII/DII (auto-fetched — update all display elements)
  if (s.fii || s.dii) updateFIIDIIDisplay(s.fii, s.dii);
  // Auto-checklist — only re-evaluate when signal or confidence changes
  // 5 Nov: fingerprint also carries the live values the Pulse/checklist tiles show (PCR, ATM PCR, VIX, MTF, option flow, ADX, global, Nifty move).
  // Before this the tiles refreshed only when the signal changed, so Pulse showed PCR 0.58 while the Options card showed 0.65.
  const clFP = (s.signal || '') + '|' + (s.confidence || 0) + '|' + (s.entryWindow?.status || '')
    + '|' + (s.pcr != null ? s.pcr.toFixed(2) : '') + '|' + (s.atmPcr != null ? s.atmPcr.toFixed(2) : '')
    + '|' + (s.vix != null ? s.vix.toFixed(1) : '') + '|' + (s.mtf?.signal || '') + '|' + (s.earlyMom?.score ?? '')
    + '|' + (s.adx?.adx != null ? Math.round(s.adx.adx) : '') + '|' + (s.global?.bias || '')
    + '|' + (s.change != null ? Math.round(s.change / 5) : '') + '|' + (s.smartMoney?.bias || s.smartMoney?.label || '');
  if (clFP !== renderDashboard._lastClFP) {
    renderDashboard._lastClFP = clFP;
    updateChecklistAuto(s);
  }
  // Momentum Breakdown — fingerprint on signal + key momentum fields
  const momFP = JSON.stringify(s.momentum?.breakdown || '');
  if (momFP !== renderDashboard._lastMomFP) {
    renderDashboard._lastMomFP = momFP;
    renderMomentum(s.momentum || null);
  }
  // Smart Money Bias — only re-render when bias label changes
  if (s.smartMoney) {
    // 15 Nov — fingerprint now also covers score, components, window and signal so the new notes refresh (was bias only)
    const smFP = (s.smartMoney.bias || '') + '|' + (s.smartMoney.score || 0) + '|' + (s.entryWindow?.status || '') + '|' + (s.signal || '') + '|'
      + (s.smartMoney.components || []).map(c => (c.value || '') + (c.pts || 0)).join(',') + '|'
      + (Array.isArray(s.reason) ? s.reason.filter(r => /Smart Money/i.test(String(r))).join(';') : '');
    if (smFP !== renderDashboard._lastSmFP) {
      renderDashboard._lastSmFP = smFP;
      renderSmartMoney(s.smartMoney, s);
    }
  }
  if (s.optionFlow) {
    const dom = s.optionFlow.dominance || 'NEUTRAL';
    const c = dom.includes('CALL') ? 'var(--blue)' : dom.includes('PUT') ? 'var(--red)' : 'var(--amber)';
    const domEl = document.getElementById('flow-dominance');
    if (domEl) { domEl.textContent = dom; domEl.style.color = c; }
    // Live CE premium
    const ceLiveEl = document.getElementById('flow-ce-live');
    const ceChgEl  = document.getElementById('flow-ce-chg');
    if (ceLiveEl && s.optionFlow.atmCEpremium) {
      ceLiveEl.textContent = '₹' + s.optionFlow.atmCEpremium;
      if (ceChgEl) {
        const chg = s.optionFlow.ceChange || 0;
        ceChgEl.textContent = (chg >= 0 ? '▲ +' : '▼ ') + chg + '%';
        ceChgEl.style.color = chg > 0 ? 'var(--green)' : chg < 0 ? 'var(--red)' : 'var(--dim)';
      }
    }
    // Live PE premium
    const peLiveEl = document.getElementById('flow-pe-live');
    const peChgEl  = document.getElementById('flow-pe-chg');
    if (peLiveEl && s.optionFlow.atmPEpremium) {
      peLiveEl.textContent = '₹' + s.optionFlow.atmPEpremium;
      if (peChgEl) {
        const chg = s.optionFlow.peChange || 0;
        peChgEl.textContent = (chg >= 0 ? '▲ +' : '▼ ') + chg + '%';
        peChgEl.style.color = chg > 0 ? 'var(--green)' : chg < 0 ? 'var(--red)' : 'var(--dim)';
      }
    }
    // Details line
    const detEl = document.getElementById('flow-details');
    if (detEl && s.optionFlow.atmCEpremium && s.optionFlow.atmPEpremium) {
      const ratio = (s.optionFlow.atmCEpremium / s.optionFlow.atmPEpremium).toFixed(2);
      detEl.textContent = `CE/PE Ratio: ${ratio} | CE ₹${s.optionFlow.atmCEpremium} | PE ₹${s.optionFlow.atmPEpremium}`;
    }
    if (s.optionFlow.history) updateFlowHistory(s.optionFlow.history);
  }
  } catch(e) { console.warn('[renderDashboard] middle section failed:', e.message); }

  // BTST — wrapped separately so it always gets a chance to render even if
  // the big middle section above threw.
  try {
    // BTST / STBT card (visible only in 3:00–3:20 PM window)
    renderBTST(s.btst || null);
  } catch(e) { console.warn('[renderDashboard] renderBTST failed:', e.message); }
}

// ─── BREADTH UI ──────────────────────────────────────────
// Fetch full breadth data including stocks[] from /api/breadth
// Called when breadth tab opens + every 60s while on tab
let _breadthTabTimer = null;
let _scannerTabTimer = null;
let _crudeTabTimer = null;
let _bitcoinTabTimer = null;
let _signalAccuracyTabTimer = null;
let _lastBreadthStocks = null;  // cache stocks[] for SSE merge
async function fetchBreadthFull() {
  try {
    const r = await fetch('/api/breadth');
    if (!r.ok) return;
    const b = await r.json();
    if (b) {
      if (b.stocks && b.stocks.length) { _lastBreadthStocks = b.stocks; _lastBreadthStocksAt = Date.now(); }
      updateBreadthUI(b);
    }
  } catch(e) { console.warn('[Breadth] fetch error:', e.message); }
}

let _lastBreadthStocksAt = 0, _breadthStocksFetching = false;
function updateBreadthUI(b) {
  if (!b) return;
  // 2 Nov — the live state payload strips breadth.stocks[] (server size cut), so any redraw from it wiped the stock list
  // ("stock list not available"). Reuse the last full list and refresh it in the background when it is older than 90 s.
  if (!(b.stocks && b.stocks.length)) {
    if (_lastBreadthStocks && _lastBreadthStocks.length) b = Object.assign({}, b, { stocks: _lastBreadthStocks });
    if ((!_lastBreadthStocks || Date.now() - _lastBreadthStocksAt > 90000) && !_breadthStocksFetching) {
      _breadthStocksFetching = true;
      Promise.resolve(fetchBreadthFull()).catch(() => {}).then(() => { _breadthStocksFetching = false; });
    }
  }
  const up = b.advances || 0, dn = b.declines || 0, unch = b.unchanged || 0;
  const total = up + dn + unch || 1;
  const bullPct = Math.round((up / total) * 100);
  // FIX: use server-computed weightedBull (weighted by index weight), not raw advance count %
  const wBull = b.weightedBull != null ? b.weightedBull : bullPct;

  const upEl = document.getElementById('ad-up'); if (upEl) upEl.textContent = up;
  const dnEl = document.getElementById('ad-dn'); if (dnEl) dnEl.textContent = dn;
  const unchEl = document.getElementById('ad-unch'); if (unchEl) unchEl.textContent = unch;
  const unchSmall = document.getElementById('ad-unch-small'); if (unchSmall) unchSmall.textContent = unch + ' UNCH';

  // Stacked breadth bar
  const advPct = Math.round((up / total) * 100);
  const uncPct = Math.round((unch / total) * 100);
  const decPct = 100 - advPct - uncPct;
  const barAdv = document.getElementById('ad-bar-adv'); if (barAdv) barAdv.style.width = advPct + '%';
  const barUnc = document.getElementById('ad-bar-unc'); if (barUnc) barUnc.style.width = uncPct + '%';
  const barDec = document.getElementById('ad-bar-dec'); if (barDec) barDec.style.width = decPct + '%';

  // FIX: b.source is top-level — was wrongly looking at b.stocks[0].source (doesn't exist)
  // FIX: srcLabel was computed but then DISCARDED — srcBadge was always set to just the time
  const srcBadge = document.getElementById('breadth-source-badge');
  if (srcBadge) {
    const srcLabel = {
      'angel-nifty50' : '✅ Angel One · 50 stocks',
      'yahoo-stocks'  : '⚡ Yahoo · 20 stocks',
      'nse-mcp'       : '✅ NSE official · 20 stocks (1–3 min late)',
      'stocks'        : '✅ NSE stocks',
      'sectors'       : '🔄 Sector indices (fallback)',
    }[b.source] || '🔄 Live';
    const time = b.updatedAt ? new Date(b.updatedAt).toLocaleTimeString('en-IN', {hour:'2-digit', minute:'2-digit'}) : '';
    srcBadge.textContent = srcLabel + (time ? ' · ' + time : '');
    srcBadge.style.color = b.source === 'sectors' ? 'var(--amber)' : 'var(--green)';
  }

  // Dial needle
  const needle = document.getElementById('ad-needle-g');
  if (needle) {
    const angle = (wBull / 100) * 180 - 90;
    needle.setAttribute('transform', `rotate(${angle}, 65, 65)`);
  }
  const bullPctEl = document.getElementById('ad-bull-pct'); if (bullPctEl) bullPctEl.textContent = bullPct + '%';
  const bearPctEl = document.getElementById('ad-bear-pct'); if (bearPctEl) bearPctEl.textContent = (100 - bullPct) + '%';

  // FIX: A/D ratio was always amber — add dynamic green/red color
  const adRatioVal = dn > 0 ? (up / dn).toFixed(1) : '\u221e';
  const adColor = up > dn ? 'var(--green)' : up < dn ? 'var(--red)' : 'var(--amber)';
  const ratioEl = document.getElementById('ad-ratio'); if (ratioEl) ratioEl.textContent = 'A/D: ' + adRatioVal;
  const ratioBig = document.getElementById('ad-ratio-big');
  if (ratioBig) { ratioBig.textContent = adRatioVal; ratioBig.style.color = adColor; }

  // FIX: show weightedBull (not simple bullPct), dynamic color
  const bullWeightEl = document.getElementById('bull-weight');
  if (bullWeightEl) {
    bullWeightEl.textContent = wBull + '%';
    bullWeightEl.style.color = wBull >= 60 ? 'var(--green)' : wBull <= 40 ? 'var(--red)' : 'var(--amber)';
  }

  const sig = b.breadthSignal || 'NEUTRAL';
  const sigEl = document.getElementById('ad-signal');
  if (sigEl) {
    sigEl.textContent = sig;
    sigEl.style.background = sig === 'BULLISH' ? 'rgba(0,255,136,0.1)' : sig === 'BEARISH' ? 'rgba(255,34,68,0.1)' : 'rgba(255,187,0,0.1)';
    sigEl.style.color = sig === 'BULLISH' ? 'var(--green)' : sig === 'BEARISH' ? 'var(--red)' : 'var(--amber)';
    sigEl.style.borderColor = sig === 'BULLISH' ? 'var(--green)' : sig === 'BEARISH' ? 'var(--red)' : 'var(--amber)';
  }

  // Stock list — FIX: WT% column was showing arrow (▲/▼) not the actual weight value
  const tbody = document.getElementById('stock-list-body');
  if (tbody) {
    if (b.stocks && b.stocks.length) {
      tbody.innerHTML = b.stocks.slice(0,50).map(s => {
        const chg = s.changePct != null ? s.changePct : (s.change || 0);
        const color = chg > 0 ? 'var(--green)' : chg < 0 ? 'var(--red)' : 'var(--dim)';
        const label = s.name || s.symbol || '--';
        const wt = s.weight != null ? s.weight.toFixed(1) : '--';
        const arrow = chg > 0 ? '▲' : chg < 0 ? '▼' : '—';
        return `<div class="stock-row">
          <span style="color:var(--dim);font-size:11px;">${wt}</span>
          <span style="font-size:13px;">${label}</span>
          <span style="color:${color};text-align:right;font-size:12px;">${arrow} ${chg >= 0 ? '+' : ''}${parseFloat(chg).toFixed(2)}%</span>
        </div>`;
      }).join('');
    } else {
      // Source tells us why stocks are missing
      const src = b.source || '';
      const msg = src === 'sectors'
        ? '⚠️ Sector indices mode — individual stocks unavailable'
        : src === '' || !src
        ? '⏳ Stock data loading... open Breadth tab again in 10s'
        : `⚠️ Source: ${src} — stock list not available`;
      tbody.innerHTML = `<div style="text-align:center;padding:16px;font-size:12px;color:var(--dim);font-family:var(--mono);">${msg}</div>`;
    }
  }
}

// ─── GLOBAL UI ───────────────────────────────────────────
// ── helper: set a gitem price+change pair ──────────────────────────────────
function _setGitem(pid, cid, dataObj, priceDecimals) {
  if (!dataObj) return;
  const pEl = document.getElementById(pid);
  const cEl = document.getElementById(cid);
  // FIX: use changePct (%) not change (absolute price delta)
  const pct = dataObj.changePct != null ? dataObj.changePct : dataObj.change;
  if (pEl && dataObj.price != null) pEl.textContent = dataObj.price.toLocaleString('en-IN', { minimumFractionDigits: priceDecimals, maximumFractionDigits: priceDecimals });
  if (cEl && pct != null) {
    cEl.textContent = (pct >= 0 ? '+' : '') + pct.toFixed(2) + '%';
    // FIX: was 'dn' — CSS class is .gitem-chg.down so negative was never red
    cEl.className = 'gitem-chg ' + (pct > 0 ? 'up' : pct < 0 ? 'down' : 'flat');
  }
}

function updateGlobalUI(g) {
  if (!g) return;
  const bias = g.bias || 'NEUTRAL';
  const biasCard = document.getElementById('global-bias-card');
  const biasVal = document.getElementById('global-bias-val');
  if (biasCard) biasCard.className = 'global-bias-card ' + (bias === 'BULLISH' ? 'bull' : bias === 'BEARISH' ? 'bear' : 'neut');
  if (biasVal) { biasVal.textContent = bias; biasVal.style.color = bias === 'BULLISH' ? 'var(--green)' : bias === 'BEARISH' ? 'var(--red)' : 'var(--amber)'; }

  const updEl = document.getElementById('global-updated');
  if (updEl && g.updatedAt) {
    const t = new Date(g.updatedAt).toLocaleTimeString('en-IN');
    const secsSince = Math.round((Date.now() - new Date(g.updatedAt).getTime()) / 1000);
    const freshTag = secsSince < 30 ? ' 🟢' : secsSince < 300 ? ' 🟡' : ' 🔴';
    updEl.textContent = t + freshTag + (secsSince < 60 ? '' : ` (${Math.round(secsSince/60)}m ago)`);
  }

  const reasons = document.getElementById('global-reasons');
  if (reasons && g.reasons) reasons.innerHTML = g.reasons.map(r => `<div class="reason-row">${_ajEsc(r)}</div>`).join('');

  const score = g.score || 0;
  const scoreFill = document.getElementById('global-score-fill');
  const scoreBadge = document.getElementById('global-score-badge-val');
  if (scoreFill) { scoreFill.style.width = score + '%'; scoreFill.style.background = score > 60 ? 'var(--green)' : score < 40 ? 'var(--red)' : '#ffbb00'; }
  if (scoreBadge) scoreBadge.textContent = Math.round(score / 10) + '/10 ' + (score > 60 ? '🟢' : score < 40 ? '🔴' : '🟡');

  // USD/INR alert — FIX: g.currency.usdinr is an OBJECT {price,changePct,...} not a number
  // FIX #2: banner text used to hardcode ">97" regardless of the real trigger
  // (actual condition below is price > 87) or the real price — e.g. showing
  // ">97" while the live rate was 96.12 looked like a data glitch. Text is
  // now built from the real numbers so it always matches what actually fired it.
  const usdData = g.currency?.usdinr;
  const usdEl = document.getElementById('usdinr-alert');
  const usdTextEl = document.getElementById('usdinr-alert-text');
  // 12 Oct FIX: this used to fire whenever USD/INR was above a fixed level (87). The rupee now trades near 96, so the banner
  // was ALWAYS on - even on a day the rupee strengthened (USD/INR -1.09%). It now follows today's MOVE, the same rule the
  // server uses for its own rupee-weakness reason (USD/INR up more than 0.5% on the day).
  const USD_INR_ALERT_PCT = 0.5;
  if (usdEl && usdData?.price != null) {
    const mv = Number(usdData.changePct);
    const triggered = Number.isFinite(mv) && mv > USD_INR_ALERT_PCT;
    usdEl.classList.toggle('show', triggered);
    if (triggered && usdTextEl) {
      usdTextEl.textContent = `USD/INR ₹${usdData.price} (+${mv.toFixed(2)}% aaj) — Rupee kamzor ho raha hai! FII selling ka dabav ho sakta hai.`;
    }
  }

  // Sectors — FIX: server sends camelCase keys (bankNifty, niftyIT…), not lowercase
  const sectors = g.sectors || {};
  const sectorPairs = {
    'bankNifty':  ['g-banknifty-p', 'g-banknifty-c'],
    'niftyIT':    ['g-niftyit-p',   'g-niftyit-c'  ],
    'niftyAuto':  ['g-niftyauto-p', 'g-niftyauto-c'],
    'niftyMetal': ['g-niftymetal-p','g-niftymetal-c'],
  };
  for (const [key, [pid, cid]] of Object.entries(sectorPairs)) {
    _setGitem(pid, cid, sectors[key], 2);
  }

  // Global indices
  const indexMap = {
    'us':     ['dow','sp500','nasdaq'],
    'asia':   ['giftNifty','nikkei','hangseng','shanghai'],
    'europe': ['dax','ftse']
  };
  for (const [region, keys] of Object.entries(indexMap)) {
    const regionData = g[region] || {};
    keys.forEach(k => _setGitem('g-'+k+'-p', 'g-'+k+'-c', regionData[k], k==='giftNifty'?2:0));
  }

  // Commodities
  const comm = g.commodities || {};
  _setGitem('g-gold-p',  'g-gold-c',  comm.gold,  0);
  _setGitem('g-crude-p', 'g-crude-c', comm.crude, 1);

  // Currency — FIX: was doing g.currency.usdinr.toFixed(2) on an object → TypeError
  const curr = g.currency || {};
  _setGitem('g-usdinr-p', 'g-usdinr-c', curr.usdinr, 2);
  _setGitem('g-dxy-p',    'g-dxy-c',    curr.dxy,    2);
}

function updateSectorHeatmap(sectors) {
  if (!sectors) return;
  const heatmap = document.getElementById('sector-heatmap');
  if (!heatmap) return;
  const keys = [
    ['bankNifty','BANK'], ['niftyIT','IT'], ['niftyAuto','AUTO'], ['niftyMetal','METAL'],
    ['niftyPharma','PHARMA'], ['niftyFMCG','FMCG'], ['niftyRealty','REALTY'], ['niftyMedia','MEDIA'],
    ['niftyEnergy','ENERGY'], ['niftyInfra','INFRA'], ['niftyPSUBank','PSU BNK']
  ];
  heatmap.innerHTML = keys.map(([k, lbl]) => {
    const s = sectors[k] || sectors[k.toLowerCase()] || {};
    // FIX: use changePct (%) — change is absolute price delta, not a percentage
    const chg = s.changePct != null ? s.changePct : s.change;
    const color = chg == null ? 'var(--dim)' : chg > 1 ? 'var(--green)' : chg > 0 ? '#88cc88' : chg < -1 ? 'var(--red)' : '#cc8888';
    const bg = chg == null ? 'var(--bg3)' : chg > 0 ? 'rgba(0,255,136,0.07)' : 'rgba(255,34,68,0.07)';
    const border = chg == null ? 'var(--border)' : chg > 0 ? 'rgba(0,255,136,0.3)' : 'rgba(255,34,68,0.3)';
    return `<div class="sector-cell" style="background:${bg};border-color:${border};"><div class="sc-label">${lbl}</div><div class="sc-chg" style="color:${color};">${chg == null ? '--' : (chg >= 0 ? '+' : '') + chg.toFixed(2) + '%'}</div></div>`;
  }).join('');
}

// ─── BTST / STBT RENDERER ────────────────────────────────

// ─── INSIGHTS HERO (11 Oct) ───
function renderInsightsHero(s) {
  const st = document.getElementById('ins-hero-status'); if (!st) return;
  const sub = document.getElementById('ins-hero-sub'), hero = document.getElementById('ix-hero');
  const tq = s.tradeQuality, mh = s.marketHealth, nt = s.noTrade;
  const sig = s.signal || 'WAIT';
  const stEl = document.getElementById('status-txt');
  const closed = !!stEl && stEl.textContent !== 'LIVE';
  let text, cls, color, note;
  if (closed) { text = '🌙 MARKET BAND'; cls = ''; color = 'var(--dim)'; note = 'Neeche jo dikh raha hai woh aakhri reading hai — live trade ke liye market khulne (09:15) ka wait karo.'; }
  else if (nt && nt.active) { text = '⛔ ABHI TRADE NAHI'; cls = 'stop'; color = 'var(--red)'; note = 'Niche wajah likhi hai — jab tak woh hatt na jaye, entry mat lo.'; }
  else if (sig !== 'WAIT' && tq && (tq.grade === 'A+' || tq.grade === 'A')) { text = '✅ SETUP READY — ' + sig; cls = 'go'; color = 'var(--green)'; note = 'Grade ' + tq.grade + ' · ' + (tq.sizeHint || '') + '. Entry se pehle Market Pulse ke tiles dekh lo.'; }
  else if (sig !== 'WAIT') { text = '🟡 SETUP BANA — ' + sig; cls = 'mid'; color = 'var(--amber)'; note = 'Grade ' + ((tq && tq.grade) || '-') + ' — chhota size ya skip. ' + ((tq && tq.sizeHint) || ''); }
  else { text = '⏸ WAIT — clean setup nahi'; cls = ''; color = 'var(--amber)'; note = 'Signal abhi WAIT pe hai. Market health ' + (mh ? mh.total + '/100 (' + mh.label + ')' : '--') + '.'; }
  st.textContent = text; st.style.color = color;
  if (sub) sub.textContent = note;
  if (hero) { hero.classList.remove('go', 'stop', 'mid'); if (cls) hero.classList.add(cls); }
  const bar = document.getElementById('ins-mh-bar');
  if (bar && mh) { bar.style.width = Math.max(0, Math.min(100, mh.total)) + '%'; bar.style.background = mh.total >= 80 ? 'var(--green)' : mh.total >= 60 ? 'var(--green)' : mh.total >= 40 ? 'var(--amber)' : 'var(--red)'; }
}
// ─── AI INSIGHTS TAB ──────────────────────────────────────────────────────
// ── Bias Flip Watch (30 Oct) — display only ──────────────────────────────────
let _bfLast = null, _bfRecvAt = 0, _bfSeenEvent = null;
function _bfTime(ms) { if (ms == null || !(ms > 0)) return ''; try { return new Date(ms).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false }); } catch (e) { return '--'; } }
function renderBiasFlip(b) {
  if (b) { _bfLast = b; _bfRecvAt = Date.now(); }
  b = _bfLast;
  const badge = document.getElementById('header-bias');
  if (!b) return;
  const word = b.bias === 'BULL' ? 'BULLISH' : b.bias === 'BEAR' ? 'PUT / BEARISH' : 'NEUTRAL';
  // flash window measured on the browser clock: remaining = untilMs - serverNowMs (no clock-skew issue)
  let flash = b.flash, remainMs = null;
  if (flash && flash.level === 'flip') {
    remainMs = flash.untilMs - b.serverNowMs - (Date.now() - _bfRecvAt);
    if (remainMs <= 0) flash = null;
  }
  // 2 Nov — first 15 min (before 09:30 IST) flips were noise (09:20 TURN → 09:33 FADE): no flash/sound then. Score and events still show.
  const _bfIst = new Date((b.serverNowMs || Date.now()) + 330 * 60000), _bfPre930 = (_bfIst.getUTCHours() * 60 + _bfIst.getUTCMinutes()) < 570;
  if (_bfPre930) flash = null;
  if (badge) {
    let cls = 'hbadge bf-off', txt = 'BIAS: ' + (b.live ? 'NEUTRAL' : 'MARKET CLOSED');
    if (b.live) {
      const sideCls = b.bias === 'BULL' ? 'bf-bull' : b.bias === 'BEAR' ? 'bf-bear' : 'bf-off';
      cls = 'hbadge ' + sideCls; txt = 'BIAS: ' + (b.bias === 'BULL' ? '🟢 CALL' : b.bias === 'BEAR' ? '🔴 PUT' : 'NEUTRAL');
      if (flash && flash.level === 'flip') { cls = 'hbadge ' + (flash.side === 'BULL' ? 'bf-bull' : 'bf-bear') + ' bf-flip'; txt = (flash.side === 'BULL' ? '🟢 BIAS → CALL' : '🔴 BIAS → PUT') + (flash.kind === 'FLIP' ? ' (FLIP)' : ''); }
      else if (b.early) { cls = 'hbadge ' + (b.early.toward === 'BULL' ? 'bf-bull' : 'bf-bear') + ' bf-early'; txt = (b.early.toward === 'BULL' ? '🟢 ' : '🔴 ') + 'turn ka shak → ' + (b.early.toward === 'BULL' ? 'CALL' : 'PUT'); }
    }
    badge.className = cls; badge.textContent = txt;
  }
  // sound once per new flip event
  if (flash && flash.level === 'flip' && flash.eventId !== _bfSeenEvent) {
    if (_bfSeenEvent !== null) { try { playAlert(flash.side === 'BULL' ? 'call' : 'put'); } catch (e) { /* silent */ } }
    _bfSeenEvent = flash.eventId;
  } else if (_bfSeenEvent === null && b.events && b.events.length) _bfSeenEvent = b.events[0].id;

  const head = document.getElementById('bf-head');
  if (!head) return;
  // score is signed: + = CALL side, − = PUT side. Bias is sticky (needs 2 readings), so the two can briefly disagree — say so.
  const _bfOpp = b.live && ((b.bias === 'BEAR' && b.score >= 1) || (b.bias === 'BULL' && b.score <= -1));
  head.textContent = b.live ? ('Bias: ' + word + '  |  score ' + (b.score > 0 ? '+' : '') + b.score + '/' + ((b.factors && b.factors.length) || 10) + (b.biasSince ? '  |  since ' + _bfTime(b.biasSince) : '') + (_bfOpp ? '  |  (score ' + (b.score > 0 ? 'CALL' : 'PUT') + ' side ka — bias abhi purana, badal sakta hai)' : '')) : 'Market band hai — switch tracking ruki hui.';
  head.style.color = b.bias === 'BULL' ? 'var(--green)' : b.bias === 'BEAR' ? 'var(--red)' : 'var(--dim)';
  const eEl = document.getElementById('bf-early');
  if (eEl) {
    if (b.early) { eEl.style.display = ''; eEl.textContent = '⚠ Turn ka shak → ' + (b.early.toward === 'BULL' ? 'CALL' : 'PUT') + ': ' + b.early.labels.join(', ') + ' pehle hi palat gaye. Confirm tab maano jab neeche CONFIRMING mein bhi aaye.'; }
    else eEl.style.display = 'none';
  }
  const fill = (id, group) => {
    const box = document.getElementById(id); if (!box) return; box.textContent = '';
    (b.factors || []).filter(f => f.group === group).forEach(f => {
      const row = document.createElement('div'); row.className = 'bf-row';
      const l = document.createElement('span'); l.textContent = f.label + ' — ' + f.note;
      const r = document.createElement('span'); r.className = f.side > 0 ? 'bf-up' : f.side < 0 ? 'bf-dn' : 'bf-zero';
      r.textContent = (f.side > 0 ? '▲ CALL' : f.side < 0 ? '▼ PUT' : '• —') + (f.side ? ' ' + _bfTime(f.sinceMs) : '');
      row.appendChild(l); row.appendChild(r); box.appendChild(row);
    });
  };
  fill('bf-early-list', 'early'); fill('bf-confirm-list', 'confirm');
  const ev = document.getElementById('bf-events');
  if (ev) {
    ev.textContent = '';
    if (!b.events || !b.events.length) ev.textContent = 'Abhi koi switch nahi.';
    else b.events.forEach(e => {
      const d = document.createElement('div');
      const nm = x => x === 'BULL' ? 'CALL bias' : x === 'BEAR' ? 'PUT bias' : 'neutral';
      d.textContent = _bfTime(e.atMs) + '  ' + e.kind + ': ' + nm(e.from) + ' → ' + nm(e.to) + (e.why && e.why.length ? '  (' + e.why.join(', ') + ')' : '');
      d.style.color = e.to === 'BULL' ? 'var(--green)' : e.to === 'BEAR' ? 'var(--red)' : 'var(--dim)';
      ev.appendChild(d);
    });
  }
}
setInterval(() => { try { if (_bfLast) renderBiasFlip(null); } catch (e) { /* display only */ } }, 5000);

function updateInsightsUI(s) {
  try { renderInsightsHero(s); } catch (e) { console.warn('[insHero]', e.message); }
  try {
    // Trade Quality
    const tq = s.tradeQuality;
    if (tq) {
      const tqGradeColor = tq.grade === 'A+' || tq.grade === 'A' ? 'var(--green)' : tq.grade === 'B' ? 'var(--amber)' : tq.grade === 'C' ? '#ff9944' : tq.grade === 'D' ? 'var(--red)' : 'var(--dim)';
      const tqEl = document.getElementById('ins-tq-grade');
      const tqHintEl = document.getElementById('ins-tq-hint');
      if (tqEl) { tqEl.textContent = tq.grade; tqEl.style.color = tqGradeColor; }
      if (tqHintEl) tqHintEl.textContent = tq.sizeHint;
    }

    // Market Health
    const mh = s.marketHealth;
    if (mh) {
      const mhColor = mh.total >= 80 ? 'var(--green)' : mh.total >= 60 ? '#88cc88' : mh.total >= 40 ? 'var(--amber)' : 'var(--red)';
      const mhScoreEl = document.getElementById('ins-mh-score');
      const mhLabelEl = document.getElementById('ins-mh-label');
      if (mhScoreEl) { mhScoreEl.textContent = mh.total + '/100'; mhScoreEl.style.color = mhColor; }
      if (mhLabelEl) mhLabelEl.textContent = mh.label;
    }

    // 19 Dec — band market: these chips come from an empty/last session, so dim them and say so (display only, values unchanged).
    try {
      const _stEl = document.getElementById('status-txt'), _closed = !!_stEl && _stEl.textContent !== 'LIVE';
      ['ins-mh-score', 'ins-trend-pct'].forEach(id => { const chip = document.getElementById(id)?.closest('.ix-chip'); if (chip) { chip.style.opacity = _closed ? '.55' : ''; chip.title = _closed ? 'Market band — aakhri/adhoori reading, abhi maayne nahi rakhti' : ''; } });
      const _l = document.getElementById('ins-mh-label'); if (_l && _closed && !/ · band market$/.test(_l.textContent)) _l.textContent += ' · band market';
    } catch (e) { /* display only */ }

    // No Trade digest
    const noTradeWrap = document.getElementById('ins-notrade-wrap');
    const noTradeReasons = document.getElementById('ins-notrade-reasons');
    if (noTradeWrap && noTradeReasons) {
      if (s.noTrade && s.noTrade.active && s.noTrade.reasons?.length) {
        noTradeWrap.style.display = 'block';
        // 19 Dec — band market: RSI/EMA/MTF below come from candles that restart with each deploy and stay frozen, so say it once (display only).
        try {
          const _cap = document.getElementById('ins-notrade-closed') || (() => { const d = document.createElement('div'); d.id = 'ins-notrade-closed'; d.style.cssText = 'color:var(--dim);font-size:11px;margin:0 0 4px;'; noTradeWrap.insertBefore(d, noTradeReasons); return d; })();
          const _se = document.getElementById('status-txt'), _isCl = !!_se && _se.textContent !== 'LIVE';
          _cap.textContent = _isCl ? 'Market band: ye aakhri/adhoori reading hai. Candles har deploy ke saath reset hote hain, isliye RSI/EMA/MTF abhi bharose layak nahi. Monday ~35 min baad theek ho jaate hain.' : '';
          _cap.style.display = _isCl ? 'block' : 'none';
        } catch (e) { /* display only */ }
        // 17 Dec — reasons marked ✅ are supportive readings, not blockers: show them apart so the list does not read as "why no trade" for good news.
        const _rs = s.noTrade.reasons, _ok = _rs.filter(r => String(r).includes('✅')), _bad = _rs.filter(r => !String(r).includes('✅'));
        noTradeReasons.innerHTML = _bad.length
          ? _bad.map(r => `<div>• ${_ajEsc(r)}</div>`).join('') + (_ok.length ? `<div style="color:var(--dim);font-size:11px;margin-top:4px;">Achhi baatein (par entry ke liye kaafi nahi): ${_ok.map(r => _ajEsc(String(r).replace(/\s*✅/g, ''))).join(' · ')}</div>` : '')
          : _rs.map(r => `<div>• ${_ajEsc(r)}</div>`).join('');
      } else {
        noTradeWrap.style.display = 'none';
      }
    }

    // Trend Day vs Range Day
    const dt = s.dayType;
    if (dt) {
      const trendEl = document.getElementById('ins-trend-pct');
      const rangeEl = document.getElementById('ins-range-pct');
      const labelEl = document.getElementById('ins-daytype-label');
      if (trendEl) trendEl.textContent = dt.trendProbability + '%';
      if (rangeEl) rangeEl.textContent = dt.rangeProbability + '%';
      if (labelEl && dt.recommendation) labelEl.textContent = (s.noTrade && s.noTrade.active) ? dt.recommendation.label.replace('✅ Recommended:', 'Din ka jhukav (abhi entry nahi):') : dt.recommendation.label;
    }

    // Max Pain zone (19 Dec) — display only: where Max Pain sits against spot. No signal, gate or confidence reads this.
    try {
      const mpEl = document.getElementById('ins-maxpain-label');
      if (mpEl) {
        let mp = Number(s.maxPain && s.maxPain.strike);
        if (!(mp > 0)) { const L = (s.srLevels && Array.isArray(s.srLevels.levels)) ? s.srLevels.levels.find(x => x && x.type === 'MP') : null; mp = L ? Number(L.price) : NaN; }
        const px = Number(s.nifty);
        if (mp > 0 && px > 0) {
          const d = px - mp, pct = d / mp * 100, ad = Math.abs(Math.round(d));
          const mag = Math.abs(pct) <= 0.5;
          mpEl.textContent = 'Max Pain ' + Math.round(mp) + ' · spot Max Pain se ' + ad + ' pts ' + (d > 0 ? 'upar' : d < 0 ? 'neeche' : '(barabar)') + ' (' + Math.abs(pct).toFixed(2) + '%)' + (mag ? ' — magnet zone (±0.5% ke andar)' : '') + (s.maxPain && s.maxPain.expiryDay ? ' · expiry din' : '') + '. Signal ya confidence par koi asar nahi.';
        } else mpEl.textContent = 'Max Pain abhi nahi aaya (option chain ke baad dikhega).';
      }
    } catch (e) { /* display only */ }

    // Trap Zone
    const tz = s.trapZone;
    if (tz) {
      const tzWrap = document.getElementById('ins-trapzone-wrap');
      const tzLabel = document.getElementById('ins-trapzone-label');
      if (tzLabel) tzLabel.textContent = tz.label;
      if (tzWrap) {
        tzWrap.style.borderColor = tz.active ? 'var(--amber)' : 'var(--border)';
        tzWrap.style.background  = tz.active ? 'rgba(255,187,0,0.08)' : 'var(--bg1)';
      }
    }

    // Shared "how fresh is this card" helper — different cards refresh at very
    // different natural cadences (price ticks every few sec, News Sentiment
    // every 20min, Confidence History every 5min via DB query) since they
    // reflect real-world data that changes at different speeds. Showing an
    // explicit "updated Xs/m ago" on every new card makes that visible instead
    // of leaving the user to guess whether two cards are in sync.
    const timeAgo = (iso) => {
      if (!iso) return '';
      const secs = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
      if (secs < 0) return '';
      if (secs < 60) return `${secs}s ago`;
      const mins = Math.floor(secs / 60);
      if (mins < 60) return `${mins}m ago`;
      return `${Math.floor(mins / 60)}h ago`;
    };
    const ageTag = (iso) => iso ? ` <span style="color:var(--dim);font-size:10.5px;">· updated ${timeAgo(iso)}</span>` : '';

    // Dynamic Levels (Punch-style H1-H3/L1-L3 ATR bands)
    const dl = s.dynamicLevels;
    if (dl) {
      const dlWrap  = document.getElementById('ins-dynlevels-wrap');
      const dlLabel = document.getElementById('ins-dynlevels-label');
      const dlGrid  = document.getElementById('ins-dynlevels-grid');
      if (dlLabel) dlLabel.innerHTML = (dl.label || 'Awaiting data...') + ageTag(dl.updatedAt);
      if (dlGrid) {
        dlGrid.innerHTML = dl.available ? `
          <div style="color:var(--red);">H3: ${dl.h3}</div><div style="color:var(--green);">L1: ${dl.l1}</div>
          <div style="color:var(--red);">H2: ${dl.h2}</div><div style="color:var(--green);">L2: ${dl.l2}</div>
          <div style="color:var(--red);">H1: ${dl.h1}</div><div style="color:var(--green);">L3: ${dl.l3}</div>
          <div style="grid-column:1/-1;color:var(--dim);font-size:11px;margin-top:4px;">Day H/L: ${dl.dayHigh}/${dl.dayLow} · ATR(14): ${dl.atr}</div>
          ${(() => { try {
            // Display-only ladder: where price sits vs the bands, distances, range size. Touches no signal/gate.
            const px = Number(s.nifty && (s.nifty.price != null ? s.nifty.price : s.nifty)) || 0;
            if (!(px > 0)) return '';
            const rows = [['H3',dl.h3,'r'],['H2',dl.h2,'r'],['H1',dl.h1,'r'],['Day High',dl.dayHigh,'d'],['NIFTY',px,'p'],['Day Low',dl.dayLow,'d'],['L1',dl.l1,'g'],['L2',dl.l2,'g'],['L3',dl.l3,'g']];
            const col = k => k==='r'?'var(--red)':k==='g'?'var(--green)':k==='p'?'#ffbb00':'var(--dim)';
            const lad = rows.map(r => {
              const d = r[1] - px, isP = r[2]==='p';
              return '<div style="display:flex;justify-content:space-between;padding:2px 6px;font-size:11.5px;' + (isP ? 'background:rgba(255,187,0,.12);border-radius:4px;font-weight:700;' : '') + 'color:' + col(r[2]) + '"><span>' + r[0] + '</span><span>' + r[1] + (isP ? '' : ' · ' + (d>0?'+':'−') + Math.abs(d).toFixed(0) + ' pt') + '</span></div>';
            }).join('');
            const rng = dl.dayHigh - dl.dayLow, rx = dl.atr > 0 ? (rng / dl.atr).toFixed(1) : '--';
            const pos = rng > 0 ? Math.round((px - dl.dayLow) / rng * 100) : 50;
            const gap = dl.atr > 0 ? (dl.atr * 0.5).toFixed(1) : '--';
            // Levels are recomputed about once a minute, but price is live: in a fast move price can already be past L1/H1 (and past the
            // stored day low/high) before the levels catch up. Compare the LIVE price with the stored bands so that is visible.
            const liveUp = px > dl.h1, liveDn = px < dl.l1;
            const hint = (liveUp || dl.aboveH1) ? 'Price abhi H1 ke upar hai (levels ~1 min purane, jald refresh honge) — ek candle ka close H1 ke upar rahe to hi breakout maano.'
              : (liveDn || dl.belowL1) ? 'Price abhi L1 ke neeche hai (levels ~1 min purane, jald refresh honge) — ek candle ka close L1 ke neeche rahe to hi breakdown maano.'
              : 'Range ke andar hai — H1/L1 se bahar candle CLOSE aane tak breakout nahi.';
            return '<div style="grid-column:1/-1;margin-top:6px;border-top:1px solid rgba(255,255,255,.08);padding-top:6px">' + lad +
              '<div style="font-size:11px;color:var(--dim);margin-top:6px;line-height:1.5">Aaj ki range <b>' + rng.toFixed(0) + ' pt</b> = <b>' + rx + '× ATR</b> · price range ke <b>' + (pos < 0 ? 'neeche (naya low ban raha)' : pos > 100 ? 'upar (naya high ban raha)' : pos + '%') + '</b> (0% = low, 100% = high) · H1/H2/H3 aur L1/L2/L3 ke beech sirf <b>' + gap + ' pt</b> ka gap, yaani teeno ek hi zone hain, alag targets nahi.<br>👉 ' + hint + '</div></div>';
          } catch (e) { return ''; } })()}
        ` : '';
      }
      if (dlWrap) {
        const hot = dl.aboveH3 || dl.belowL3;
        const cold = dl.noTradeZone;
        dlWrap.style.borderColor = hot ? 'var(--green)' : cold ? 'var(--amber)' : 'var(--border)';
      }
    }

    // Premarket/Opening Gap (prev close vs today's open, via Fyers)
    const pg = s.premarketGap;
    if (pg) {
      const gapWrap  = document.getElementById('ins-gap-wrap');
      const gapLabel = document.getElementById('ins-gap-label');
      if (gapLabel) gapLabel.innerHTML = (pg.label || 'Awaiting data...') + ageTag(pg.updatedAt);
      if (gapWrap) {
        gapWrap.style.borderColor = pg.zone === 'GAP_UP' ? 'var(--green)'
                                  : pg.zone === 'GAP_DOWN' ? 'var(--red)'
                                  : 'var(--border)';
      }
    }

    // Probability Engine (Bullish/Bearish/Sideways)
    const pe = s.probabilityEngine;
    if (pe) {
      const probBar   = document.getElementById('ins-prob-bar');
      const probLabel = document.getElementById('ins-prob-label');
      if (probLabel) probLabel.innerHTML = (pe.label || 'Awaiting data...') + ageTag(pe.generatedAt);
      if (probBar) {
        probBar.innerHTML = `
          <div style="width:${pe.bullish}%;background:var(--green);display:flex;align-items:center;justify-content:center;font-size:11px;color:#fff;text-shadow:0 0 3px rgba(0,0,0,.7);font-weight:700;">${pe.bullish>=10?pe.bullish+'%':''}</div>
          <div style="width:${pe.sideways}%;background:var(--amber);display:flex;align-items:center;justify-content:center;font-size:11px;color:#1b1400;font-weight:700;">${pe.sideways>=10?pe.sideways+'%':''}</div>
          <div style="width:${pe.bearish}%;background:var(--red);display:flex;align-items:center;justify-content:center;font-size:11px;color:#fff;text-shadow:0 0 3px rgba(0,0,0,.7);font-weight:700;">${pe.bearish>=10?pe.bearish+'%':''}</div>
        `;
      }
    }

    // Data Health / Self-Diagnosis
    const dh = s.dataHealth;
    if (dh) {
      const dhWrap  = document.getElementById('ins-datahealth-wrap');
      const dhLabel = document.getElementById('ins-datahealth-label');
      // 19 Dec — market band: option-chain/PCR/delta feeds only exist while the market is open, so "degraded" here is expected, not a fault.
      const _dhClosed = (() => { const e = document.getElementById('status-txt'); return !!e && e.textContent !== 'LIVE'; })();
      if (dhLabel) dhLabel.innerHTML = (dh.label || 'Awaiting first check...') + (_dhClosed && !dh.healthy ? ' · market band hai, option chain/PCR tab tak nahi aate (normal)' : '') + ageTag(dh.generatedAt);
      if (dhWrap) dhWrap.style.borderColor = (dh.healthy || _dhClosed) ? 'var(--border)' : 'var(--amber)';
    }

    // Economic Event Countdown
    const ec = s.eventCountdown;
    if (ec) {
      const ecWrap  = document.getElementById('ins-eventcd-wrap');
      const ecLabel = document.getElementById('ins-eventcd-label');
      if (ecLabel) ecLabel.innerHTML = (ec.available ? ec.label : (ec.label || 'No high-impact event in next 7 days')) + ageTag(ec.generatedAt);
      if (ecWrap) ecWrap.style.borderColor = (ec.available && ec.withinCautionWindow) ? 'var(--red)' : 'var(--border)';
    }

    // Confidence History (rolling last-30-signals)
    const ch = s.signalHistory;
    if (ch) {
      const chLabel  = document.getElementById('ins-confhist-label');
      const chRegime = document.getElementById('ins-confhist-regime');
      if (chLabel) chLabel.innerHTML = (ch.total > 0 ? ch.label : 'Not enough closed signals yet') + ageTag(ch.generatedAt);
      if (chRegime) {
        const parts = Object.entries(ch.byRegime || {}).map(([k,v]) => `${k}: ${v.accuracy}% (${v.total})`);
        chRegime.textContent = parts.join(' · ');
      }
    }

    // News Sentiment Engine
    const nsd = s.newsSentiment;
    if (nsd) {
      const newsWrap  = document.getElementById('ins-news-wrap');
      const newsLabel = document.getElementById('ins-news-label');
      if (newsLabel) newsLabel.innerHTML = _ajEsc(nsd.label || 'Awaiting first fetch...') + ageTag(nsd.generatedAt);   // 19 Dec: label carries model text built from external headlines -> escape
      if (newsWrap) {
        newsWrap.style.borderColor = nsd.volatilityFlag ? 'var(--red)'
                                   : nsd.sentimentLabel === 'Bullish' ? 'var(--green)'
                                   : nsd.sentimentLabel === 'Bearish' ? 'var(--red)'
                                   : 'var(--border)';
      }
    }

    // BOS / CHOCH — Smart Money Concepts structure break
    const bcd = s.physicsOfTrading?.bosChoch;
    if (bcd) {
      const bcWrap  = document.getElementById('ins-boschoch-wrap');
      const bcLabel = document.getElementById('ins-boschoch-label');
      if (bcLabel) bcLabel.innerHTML = (bcd.label || 'Awaiting data...') + ageTag(bcd.generatedAt);
      if (bcWrap) {
        bcWrap.style.borderColor = (bcd.event === 'BOS_BULLISH') ? 'var(--green)'
                                  : (bcd.event === 'BOS_BEARISH') ? 'var(--red)'
                                  : (bcd.event === 'CHOCH_BEARISH' || bcd.event === 'CHOCH_BULLISH') ? 'var(--amber)'
                                  : 'var(--border)';
      }
    }

    // Option Greeks Dashboard
    const og = s.optionGreeks;
    if (og) {
      const greeksGrid   = document.getElementById('ins-greeks-grid');
      const greeksRegime = document.getElementById('ins-greeks-regime');
      if (greeksGrid) {
        greeksGrid.innerHTML = og.available ? `
          <div style="color:var(--dim);">ATM CE Δ/Γ</div><div style="color:var(--text);">${og.atmCE.delta} / ${og.atmCE.gamma}</div>
          <div style="color:var(--dim);">ATM PE Δ/Γ</div><div style="color:var(--text);">${og.atmPE.delta} / ${og.atmPE.gamma}</div>
          <div style="color:var(--dim);">ATM Theta (CE/PE)</div><div style="color:var(--text);">₹${og.atmCE.theta} / ₹${og.atmPE.theta} per day</div>
          <div style="color:var(--dim);">GEX</div><div style="color:${og.totalGEX>=0?'var(--green)':'var(--red)'};">₹${og.gexCr} Cr</div>
          <div style="color:var(--dim);">Max Gamma Strike</div><div style="color:var(--text);">${og.maxGammaStrike ?? '--'}</div>
          <div style="color:var(--dim);">Gamma Flip Level</div><div style="color:var(--text);">${og.gammaFlipLevel ?? '--'}</div>
        ` : '';
      }
      if (greeksRegime) greeksRegime.innerHTML = (og.available ? og.regime : (og.label || 'Awaiting data...')) + ageTag(og.generatedAt);
    }

    // Market Regime Classifier
    const mr = s.marketRegime;
    if (mr) {
      const regimeWrap   = document.getElementById('ins-regime-wrap');
      const regimeLabel  = document.getElementById('ins-regime-label');
      const regimeDetail = document.getElementById('ins-regime-detail');
      if (regimeLabel) regimeLabel.innerHTML = (mr.label || 'Awaiting data...') + ageTag(mr.generatedAt);
      if (regimeDetail) regimeDetail.textContent = mr.detail || '';
      if (regimeWrap) {
        const caution = mr.tags && mr.tags.some(t => t !== 'NORMAL' && t !== 'TRENDING');
        regimeWrap.style.borderColor = caution ? 'var(--amber)' : 'var(--border)';
      }
    }

    // Trend Conviction Mode
    const tc = s.trendConviction;
    if (tc) {
      const wrapEl = document.getElementById('ins-conviction-wrap');
      const labelEl = document.getElementById('ins-conviction-label');
      const condsEl = document.getElementById('ins-conviction-conds');
      if (tc.active) {
        const color = tc.active === 'BEARISH' ? 'var(--red)' : 'var(--green)';
        const conds = tc.active === 'BEARISH' ? tc.bearConditions : tc.bullConditions;
        if (labelEl) { labelEl.textContent = `${tc.active === 'BEARISH' ? '🔴' : '🟢'} ${tc.active} conviction — ${conds.length}/7 structural conditions aligned`; labelEl.style.color = color; }
        if (condsEl) condsEl.textContent = conds.join(' · ');
        if (wrapEl) wrapEl.style.borderColor = color;
      } else {
        if (labelEl) { labelEl.textContent = 'Not active — no strongly one-sided structural stack yet'; labelEl.style.color = 'var(--text)'; }
        if (condsEl) condsEl.textContent = `Bearish: ${tc.bearCount}/7 · Bullish: ${tc.bullCount}/7`;
        if (wrapEl) wrapEl.style.borderColor = 'var(--border)';
      }
    }

    // Renko Trend Filter (informational — see renko.js for rationale)
    const renko = s.renko;
    if (renko) {
      const labelEl  = document.getElementById('ins-renko-label');
      const bricksEl = document.getElementById('ins-renko-bricks');
      const emojiMap = { up: '🟩', down: '🟥' };
      if (labelEl) {
        if (renko.trend === 'INSUFFICIENT') {
          labelEl.textContent = 'Building brick history…';
          labelEl.style.color = 'var(--dim)';
        } else if (renko.trend === 'NOISY') {
          labelEl.textContent = `⚠️ Choppy — ${renko.flips} direction flips in last ${renko.lookback} bricks (brick size: ${renko.brickSize}pt)`;
          labelEl.style.color = 'var(--amber)';
        } else if (renko.trend === 'BULLISH') {
          labelEl.textContent = `🟢 Bullish — ${renko.upCount}/${renko.lookback} bricks up (brick size: ${renko.brickSize}pt)`;
          labelEl.style.color = 'var(--green)';
        } else if (renko.trend === 'BEARISH') {
          labelEl.textContent = `🔴 Bearish — ${renko.downCount}/${renko.lookback} bricks down (brick size: ${renko.brickSize}pt)`;
          labelEl.style.color = 'var(--red)';
        } else {
          labelEl.textContent = `Mixed — no clear brick trend (brick size: ${renko.brickSize}pt)`;
          labelEl.style.color = 'var(--text)';
        }
      }
      if (bricksEl) bricksEl.textContent = (renko.lastBricks || []).map(b => emojiMap[b] || '').join(' ');
    }

    // Sequence Check (MTF→PCR→Delta→ORB→VWAP→Value Area)
    const seq = s.agreementSequence;
    if (seq) {
      const stepsEl = document.getElementById('ins-seq-steps');
      const resultEl2 = document.getElementById('ins-seq-result');
      if (stepsEl) {
        if (seq.steps && seq.steps.length) {
          stepsEl.innerHTML = seq.steps.map(st => {
            const isFail = seq.failedAt === st.step;
            const color = st.dir === 'BULL' ? 'var(--green)' : st.dir === 'BEAR' ? 'var(--red)' : 'var(--dim)';
            const bg = isFail ? 'rgba(255,68,68,0.15)' : 'rgba(255,255,255,0.03)';
            const border = isFail ? '1px solid var(--red)' : '1px solid var(--border)';
            return `<span style="padding:3px 8px;border-radius:6px;background:${bg};border:${border};font-size:11.5px;color:${color};">${st.step}: ${st.dir}${isFail ? ' ✗' : ''}</span>`;
          }).join('');
        } else {
          stepsEl.innerHTML = '<span style="font-size:12px;color:var(--dim);">No active signal to check</span>';
        }
      }
      if (resultEl2) {
        if (!seq.steps || !seq.steps.length) { resultEl2.textContent = ''; }
        else if (seq.passed) { resultEl2.textContent = '✅ All factors agree'; resultEl2.style.color = 'var(--green)'; }
        else { resultEl2.textContent = `⛔ Failed at ${seq.failedAt} — NO TRADE`; resultEl2.style.color = 'var(--red)'; }
      }
    }

    // Contradiction Score
    const cs = s.contradictionScore;
    if (cs) {
      const bullEl = document.getElementById('ins-contra-bull');
      const bearEl = document.getElementById('ins-contra-bear');
      const bullFEl = document.getElementById('ins-contra-bull-factors');
      const bearFEl = document.getElementById('ins-contra-bear-factors');
      const resultEl = document.getElementById('ins-contra-result');
      if (bullEl) bullEl.textContent = cs.bullWeight + '%';
      if (bearEl) bearEl.textContent = cs.bearWeight + '%';
      if (bullFEl) bullFEl.textContent = (cs.bullFactors || []).join(', ') || '—';
      if (bearFEl) bearFEl.textContent = (cs.bearFactors || []).join(', ') || '—';
      if (resultEl) {
        if (cs.result === 'NO_TRADE') { resultEl.textContent = '⛔ NO TRADE — both sides substantial'; resultEl.style.color = 'var(--red)'; }
        else if (cs.result === 'BULLISH') { resultEl.textContent = '✅ Leans Bullish (+' + cs.diff + '%)'; resultEl.style.color = 'var(--green)'; }
        else if (cs.result === 'BEARISH') { resultEl.textContent = '✅ Leans Bearish (' + cs.diff + '%)'; resultEl.style.color = 'var(--red)'; }
        else { resultEl.textContent = 'Neutral'; resultEl.style.color = 'var(--dim)'; }
      }
    }

    // Confidence Breakdown
    const cb = s.confidenceBreakdown;
    const cbItemsEl = document.getElementById('ins-conf-items');
    const cbFinalEl = document.getElementById('ins-conf-final');
    if (cbItemsEl) {
      if (cb && cb.items && cb.items.length) {
        cbItemsEl.innerHTML = cb.items.map(it => {
          const color = it.pts >= 0 ? 'var(--green)' : 'var(--red)';
          const sign = it.pts >= 0 ? '+' : '';
          return `<div style="display:flex;justify-content:space-between;"><span>${it.label}</span><span style="color:${color};font-weight:600;">${sign}${it.pts}</span></div>`;
        }).join('');
      } else {
        cbItemsEl.innerHTML = 'No active signal';
      }
    }
    if (cbFinalEl) cbFinalEl.textContent = cb && cb.items && cb.items.length ? ('Final Confidence = ' + cb.final + '%') : '';
  } catch (e) { console.warn('updateInsightsUI:', e.message); }
}

async function fetchSignalPerformance() {
  try {
    const r = await fetch('/api/signal-performance');
    if (!r.ok) return;
    const d = await r.json();
    // Strict = official target technically touched. Real = also credits trades
    // that reached the AI Coach's own +30%/"book 50%" stage before timing out —
    // without this, a signal that ran +36% but never quite touched the full
    // +50% target showed up as a flat 0% miss even though it was a genuinely
    // profitable trade. Directional = did it move the right way AT ALL, the
    // truest "was the call right" number (17 Jul audit: a ~90%-correct day
    // showed "accuracy: 33%" because that only measures the strict number).
    // All three are shown so nothing is hidden either way.
    const fmt = (x) => x && x.total > 0 ? `${x.realAccuracy}% (${x.total})` : '—';
    const fmtStrict = (x) => x && x.total > 0 ? `Dir: ${x.directionalAccuracy}% · Target: ${x.accuracy}% · SL: ${x.slRate}%` : '';
    const tEl = document.getElementById('ins-acc-today');
    const wEl = document.getElementById('ins-acc-weekly');
    const mEl = document.getElementById('ins-acc-monthly');
    if (tEl) tEl.innerHTML = fmt(d.summary?.today) + (fmtStrict(d.summary?.today) ? `<div style="font-size:10px;color:var(--dim);font-weight:400;">${fmtStrict(d.summary?.today)}</div>` : '');
    if (wEl) wEl.innerHTML = fmt(d.summary?.weekly) + (fmtStrict(d.summary?.weekly) ? `<div style="font-size:10px;color:var(--dim);font-weight:400;">${fmtStrict(d.summary?.weekly)}</div>` : '');
    if (mEl) mEl.innerHTML = fmt(d.summary?.monthly) + (fmtStrict(d.summary?.monthly) ? `<div style="font-size:10px;color:var(--dim);font-weight:400;">${fmtStrict(d.summary?.monthly)}</div>` : '');

    // plain-language takeaway from the same numbers
    const tkEl = document.getElementById('ins-takeaway');
    if (tkEl) {
      const m = d.summary?.monthly, w = d.summary?.weekly;
      if (m && m.total >= 10) {
        let t = 'Pichle 30 din (' + m.total + ' signals): disha ' + m.directionalAccuracy + '% baar sahi nikli, par poora target sirf ' + m.accuracy + '% mein mila aur ' + m.slRate + '% mein SL laga.';
        if (m.directionalAccuracy >= 70 && m.accuracy < 20) t += ' Matlab move aata hai par tikta nahi — kamayi tabhi hai jab profit time pe book/trail ho.';
        if (w && w.total >= 5 && m.realAccuracy != null && w.realAccuracy != null) t += ' Is hafte ka real accuracy ' + w.realAccuracy + '% hai (30 din: ' + m.realAccuracy + '%) — ' + (w.realAccuracy > m.realAccuracy + 3 ? 'sudhar dikh raha hai.' : w.realAccuracy < m.realAccuracy - 3 ? 'pehle se kamzor.' : 'lagbhag same.');
        tkEl.textContent = t; tkEl.style.display = 'block';
      } else tkEl.style.display = 'none';
    }

    const openEl = document.getElementById('ins-perf-open');
    if (openEl) {
      if (d.open && d.open.length) {
        openEl.innerHTML = d.open.map(o => {
          const color = o.signal === 'BUY CALL' ? 'var(--green)' : 'var(--red)';
          const gainColor = o.gainPct > 0 ? 'var(--green)' : o.gainPct < 0 ? 'var(--red)' : 'var(--dim)';
          return `<div style="padding:8px 0;border-bottom:1px solid var(--border);font-size:12.5px;">
            <div style="color:${color};font-weight:600;">${o.signal} ${o.strike}${o.type} <span style="color:${gainColor};font-weight:600;">(peak ${o.gainPct > 0 ? '+' : ''}${o.gainPct}%)</span>${o.nowPct != null ? ` <span style="color:${o.nowPct > 0 ? 'var(--green)' : o.nowPct < 0 ? 'var(--red)' : 'var(--dim)'};font-weight:600;">now ${o.nowPct > 0 ? '+' : ''}${o.nowPct}%</span>` : ''}</div>
            <div style="color:var(--dim);">Entry: ₹${o.entry} | High: ₹${o.high}${o.nowPrem != null ? ' | Now: ₹' + o.nowPrem + (o.nowAgeSec != null && o.nowAgeSec > 120 ? ' <span style="color:var(--red);font-weight:600;">⚠ ' + Math.round(o.nowAgeSec / 60) + ' min purana</span>' : '') : ' | Now: <span style="color:var(--dim);">live price nahi mila</span>'} | Target: ₹${o.target} | ${o.elapsedMin} min elapsed</div>
          </div>`;
        }).join('');
      } else {
        openEl.innerHTML = '<div style="text-align:center;color:var(--dim);font-size:12.5px;padding:0.5rem 0;">No open signals being tracked</div>';
      }
    }

    // ── Lead Quality x Outcome breakdown ──────────────────────────────────
    const lqEl = document.getElementById('ins-lead-quality-breakdown');
    if (lqEl) {
      const lq = d.summary?.byLeadQuality;
      const tiers = ['Strong Confluence', 'Moderate', 'Weak / Isolated'];
      const rows = tiers.filter(t => lq?.[t]?.total > 0);
      if (rows.length) {
        const tierColor = t => t === 'Strong Confluence' ? 'var(--green)' : t === 'Moderate' ? 'var(--amber, orange)' : 'var(--red)';
        lqEl.innerHTML = rows.map(t => `
          <div style="display:flex;justify-content:space-between;padding:4px 0;">
            <span style="color:${tierColor(t)};">${t}</span>
            <span style="color:var(--text);">${lq[t].realAccuracy}% <span style="color:var(--dim);">(${lq[t].total})</span></span>
          </div>`).join('');
      } else {
        lqEl.textContent = 'Not enough closed MTF-tracker trades yet';
      }
    }

    // ── Exit Warning validation ───────────────────────────────────────────
    const ewEl = document.getElementById('ins-exit-warning-stats');
    if (ewEl) {
      const ew = d.summary?.exitWarningStats;
      if (ew?.warned?.total > 0 || ew?.notWarned?.total > 0) {
        const w  = ew.warned    || { total: 0 };
        const nw = ew.notWarned || { total: 0 };
        ewEl.innerHTML = `
          <div style="display:flex;justify-content:space-between;padding:4px 0;">
            <span style="color:var(--red);">Got warning</span>
            <span style="color:var(--text);">${w.total > 0 ? `${w.realAccuracy}% won, ${w.slRate}% SL` : '—'} <span style="color:var(--dim);">(${w.total})</span></span>
          </div>
          <div style="display:flex;justify-content:space-between;padding:4px 0;">
            <span style="color:var(--dim);">No warning</span>
            <span style="color:var(--text);">${nw.total > 0 ? `${nw.realAccuracy}% won, ${nw.slRate}% SL` : '—'} <span style="color:var(--dim);">(${nw.total})</span></span>
          </div>`;
      } else {
        ewEl.textContent = 'Not enough closed trades yet';
      }
    }
  } catch (e) { console.warn('fetchSignalPerformance:', e.message); }
}

function renderBTST(btst) {
  const wrap  = document.getElementById('btst-wrap');
  const card  = document.getElementById('btst-card');
  const title = document.getElementById('btst-title');
  const checks= document.getElementById('btst-checks');
  const grid  = document.getElementById('btst-grid');
  const footer= document.getElementById('btst-footer');
  if (!wrap) return;

  // Only show card in 3:00–3:20 PM window OR if btst data exists
  if (!btst) { wrap.classList.remove('visible'); return; }

  wrap.classList.add('visible');

  if (btst.type === 'NONE') {
    card.className = 'btst-card none';
    title.className = 'btst-title none';
    title.textContent = btst.reason || 'Conditions not met';
    checks.innerHTML = '';
    grid.innerHTML = '';
    footer.innerHTML = '';
    return;
  }

  const isBull = btst.type === 'BTST';
  card.className  = `btst-card ${btst.type.toLowerCase()}`;
  title.className = `btst-title ${btst.type.toLowerCase()}`;

  if (btst.passed) {
    title.textContent = `${isBull ? '🟢' : '🔴'} ${btst.type} — ${btst.signal} ${btst.strike ? '@ ' + btst.strike : ''}`;
  } else {
    title.textContent = `⚠️ ${btst.type} — ${btst.failCount} condition${btst.failCount>1?'s':''} not met`;
  }

  // Condition pills
  if (btst.checks?.length) {
    checks.innerHTML = btst.checks.map(c =>
      `<span class="btst-check ${c.pass ? 'pass' : 'fail'}">${c.pass ? '✓' : '✗'} ${c.label}</span>`
    ).join('');
  }

  // Data grid
  grid.innerHTML = `
    <div class="btst-cell"><div class="btst-cell-label">CONFIDENCE</div><div class="btst-cell-val">${btst.confidence}%</div></div>
    <div class="btst-cell"><div class="btst-cell-label">VIX</div><div class="btst-cell-val">${btst.vix ?? '--'}</div></div>
    <div class="btst-cell"><div class="btst-cell-label">PCR</div><div class="btst-cell-val">${btst.pcr ?? '--'}</div></div>
    <div class="btst-cell"><div class="btst-cell-label">15M TF</div><div class="btst-cell-val">${btst.mtf15m}</div></div>
    <div class="btst-cell"><div class="btst-cell-label">1H TF</div><div class="btst-cell-val">${btst.mtf1h}</div></div>
    <div class="btst-cell"><div class="btst-cell-label">GLOBAL</div><div class="btst-cell-val">${btst.globalBias}</div></div>
  `;

  footer.innerHTML = `
    ⏰ Window: ${btst.window}&nbsp;&nbsp;|&nbsp;&nbsp;
    🎯 Exit: ${btst.exitTarget}<br>
    ⚠️ ${btst.risk}
  `;
}

// ─── MOMENTUM BREAKDOWN RENDERER ─────────────────────────────────────────────
// ── Smart Money Bias renderer ────────────────────────────────────────────────
function renderSmartMoney(sm, st) {
  if (!sm) return;
  let _smn = null;
  try { _smn = window.SmNotes ? window.SmNotes.compute(sm, st) : null; } catch (e) { _smn = null; }
  const card   = document.getElementById('sm-card');
  const badge  = document.getElementById('sm-bias-badge');
  const fill   = document.getElementById('sm-score-fill');
  const scoreEl= document.getElementById('sm-score-val');
  const labelEl= document.getElementById('sm-label');
  const compEl = document.getElementById('sm-components');
  if (!card) return;

  const bias  = sm.bias || 'NEUTRAL';
  const score = sm.score || 0;

  // Card border + badge class
  card.className = 'sm-card';
  badge.className = 'sm-bias-badge';
  const isBull = bias.includes('BULLISH');
  const isBear = bias.includes('BEARISH');
  const isStrong = bias.startsWith('STRONGLY');
  if (isBull)      { card.classList.add(isStrong ? 'str-bull' : 'bull'); badge.classList.add(isStrong ? 'str-bull' : 'bull'); }
  else if (isBear) { card.classList.add(isStrong ? 'str-bear' : 'bear'); badge.classList.add(isStrong ? 'str-bear' : 'bear'); }
  else             { badge.classList.add('neut'); }

  // Badge text
  const biasLabels = {
    'STRONGLY_BULLISH': '📈 STRONG BULL',
    'BULLISH':          '📈 BULLISH',
    'NEUTRAL':          '⚖️ NEUTRAL',
    'BEARISH':          '📉 BEARISH',
    'STRONGLY_BEARISH': '📉 STRONG BEAR'
  };
  badge.textContent = biasLabels[bias] || bias;

  // Score bar — center=50%, score range ±8, so each point = 6.25% of half
  const maxScore = 8;
  const pct = Math.min(Math.abs(score) / maxScore, 1) * 50; // 0–50% of bar
  const scoreColor = isBull ? 'var(--green)' : isBear ? 'var(--red)' : 'var(--amber)';
  if (score >= 0) {
    fill.style.left = '50%';
    fill.style.width = pct + '%';
  } else {
    fill.style.left = (50 - pct) + '%';
    fill.style.width = pct + '%';
  }
  fill.style.background = scoreColor;
  scoreEl.textContent = (score > 0 ? '+' : '') + score;
  scoreEl.style.color = scoreColor;

  // Label
  if (labelEl) labelEl.textContent = sm.label || '';

  // Components
  if (compEl && sm.components && sm.components.length) {
    const icons = ['🔄','🏦','🏠','📊','💰'];
    const labels = ['OI BUILD','FII FLOW','DII FLOW','PCR LVL','ATM FLOW'];
    // 11 Oct: FII / DII / PCR rows hidden (shown elsewhere) — indices 1,2,3
    compEl.innerHTML = sm.components.map((c, i) => ({c, i})).filter(x => x.i === 0 || x.i === 4 || x.i > 4).map(({c, i}) => {
      const iC = c.bull === true ? 'bull' : c.bull === false ? 'bear' : 'neut';
      const ptColor = c.pts > 0 ? 'var(--green)' : c.pts < 0 ? 'var(--red)' : 'var(--dim)';
      const ptText  = c.pts > 0 ? '+' + c.pts : c.pts < 0 ? String(c.pts) : '--';
      return '<div class="sm-comp-row">'
        + '<div class="sm-comp-icon ' + iC + '">' + (icons[i] || '•') + '</div>'
        + '<span class="sm-comp-label">' + (labels[i] || c.label) + '</span>'
        + '<span class="sm-comp-value">' + ((_smn && _smn.closedText && /^Awaiting/.test(String(c.value || ''))) ? _smn.closedText : (c.value || '--')) + '</span>'
        + '<span class="sm-comp-pts" style="color:' + ptColor + '">' + ptText + '</span>'
        + '</div>';
    }).join('');
  }
  // 15 Nov — plain-language notes under the rows (display only)
  const _x = document.getElementById('sm-extra');
  if (_x) {
    if (_smn) {
      const _e = t => String(t).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
      _x.innerHTML = (_smn.scoreLine ? '<div>' + _e(_smn.scoreLine) + '</div>' : '') + '<div style="margin-top:3px;">' + _e(_smn.effectLine) + '</div>';
      _x.style.display = 'block';
    } else { _x.style.display = 'none'; }
  }
}

function renderMomentum(mom) {
  const card   = document.getElementById('mom-card');
  const badge  = document.getElementById('mom-badge');
  const signal = document.getElementById('mom-signal');
  if (!card || !badge || !signal) return;

  // Bars
  const velBar  = document.getElementById('mom-vel-bar');
  const bodyBar = document.getElementById('mom-body-bar');
  const volBar  = document.getElementById('mom-vol-bar');
  const fiveMBar = document.getElementById('mom-5m-bar');
  const velVal  = document.getElementById('mom-vel-val');
  const bodyVal = document.getElementById('mom-body-val');
  const volVal  = document.getElementById('mom-vol-val');
  const fiveMVal = document.getElementById('mom-5m-val');

  // Strength dots
  const dots = [1,2,3,4,5].map(i => document.getElementById(`mom-dot-${i}`));
  const strengthLabel = document.getElementById('mom-strength-label');

  if (!mom || mom.signal === 'NONE' || !mom.canTrade) {
    // Cooldown state: signal fired but suppressed to prevent re-voting on same move
    const inCooldown = mom && mom.signal !== 'NONE' && !mom.canTrade && mom.reason && mom.reason.includes('cooldown');
    card.className = inCooldown ? 'mom-card active-out' : 'mom-card';
    badge.className = inCooldown ? 'mom-badge out' : 'mom-badge';
    badge.textContent = inCooldown ? '⏳ COOLDOWN' : 'WATCHING';
    signal.style.color = inCooldown ? 'var(--amber)' : 'var(--dim)';
    signal.textContent = inCooldown
      ? mom.reason
      : mom?.velocity
        ? `Velocity: ${mom.velocity > 0 ? '+' : ''}${mom.velocity}% — below threshold`
        : 'Monitoring 1m velocity + 5m confirmation...';

    // Bars — show current values even if not firing
    if (mom && velBar) {
      if (!mom.ready) {
        // Genuinely no data yet (not enough candles) — show '--', not a
        // misleading '0%' that could be read as a real zero-movement reading.
        velBar.style.width = '0%'; velVal.textContent = '--';
        bodyBar.style.width = '0%'; bodyVal.textContent = '--';
        volBar.style.width = '0%'; volVal.textContent = '--';
        if (fiveMBar && fiveMVal) { fiveMBar.style.width = '0%'; fiveMVal.textContent = '--'; }
      } else {
      const vPct = Math.min(Math.abs(mom.velocity) / 1.5 * 100, 100);
      velBar.style.width  = vPct + '%';
      velBar.style.background = 'var(--amber)';
      velVal.textContent  = (mom.velocity > 0 ? '+' : '') + mom.velocity + '%';
      const bPct = Math.min(mom.candleBody / 0.8 * 100, 100);
      bodyBar.style.width = bPct + '%';
      bodyBar.style.background = 'var(--amber)';
      bodyVal.textContent = mom.candleBody + '%';
      const voPct = mom.volumeRatio > 0 ? Math.min(mom.volumeRatio / 3 * 100, 100) : 0;
      volBar.style.width  = voPct + '%';
      volBar.style.background = 'var(--amber)';
      volVal.textContent  = mom.volumeRatio > 0 ? mom.volumeRatio + 'x' : 'N/A·Yahoo';
      // 5m slope bar: show as a binary confirmed/not indicator
      if (fiveMBar && fiveMVal) {
        const has5m = mom.reason && mom.reason.includes('5m✓');
        fiveMBar.style.width = has5m ? '100%' : '15%';
        fiveMBar.style.background = has5m ? 'var(--green)' : 'var(--amber)';
        fiveMVal.textContent = has5m ? 'AGREE ✓' : 'WAIT';
      }
      }
    }
    dots.forEach(d => { if(d) d.className = 'mom-dot inactive'; });
    if (strengthLabel) strengthLabel.textContent = `Strength: ${mom?.strength || 0}/5`;
    return;
  }

  const isBreak = mom.signal === 'BREAKDOWN';
  const color   = isBreak ? 'var(--red)' : 'var(--green)';
  const barCol  = isBreak ? 'var(--red)' : 'var(--green)';
  const dotCls  = isBreak ? 'active-break' : 'active-out';

  card.className  = `mom-card ${isBreak ? 'active-break' : 'active-out'}`;
  badge.className = `mom-badge ${isBreak ? 'break' : 'out'}`;
  badge.textContent = mom.signal;
  signal.style.color = color;
  signal.textContent = mom.reason;

  // Bars with color
  if (velBar) {
    const vPct = Math.min(Math.abs(mom.velocity) / 1.5 * 100, 100);
    velBar.style.width = vPct + '%'; velBar.style.background = barCol;
    velVal.textContent = (mom.velocity > 0 ? '+' : '') + mom.velocity + '%';
  }
  if (bodyBar) {
    const bPct = Math.min(mom.candleBody / 0.8 * 100, 100);
    bodyBar.style.width = bPct + '%'; bodyBar.style.background = barCol;
    bodyVal.textContent = mom.candleBody + '%';
  }
  if (volBar) {
    const voPct = mom.volumeRatio > 0 ? Math.min(mom.volumeRatio / 3 * 100, 100) : 0;
    volBar.style.width = voPct + '%'; volBar.style.background = barCol;
    volVal.textContent = mom.volumeRatio > 0 ? mom.volumeRatio + 'x' : 'N/A·Yahoo';
  }
  // 5m slope confirm bar
  if (fiveMBar && fiveMVal) {
    const has5m = mom.reason && mom.reason.includes('5m✓');
    fiveMBar.style.width = has5m ? '100%' : '25%';
    fiveMBar.style.background = has5m ? barCol : 'var(--amber)';
    fiveMVal.textContent = has5m ? 'AGREE ✓' : 'NO MATCH';
  }

  // Strength dots
  dots.forEach((d, i) => {
    if (!d) return;
    d.className = i < mom.strength ? `mom-dot ${dotCls}` : 'mom-dot inactive';
  });
  if (strengthLabel) strengthLabel.textContent = `Strength: ${mom.strength}/5`;
}

// ─── MURARKA STRATEGY PANEL ──────────────────────────────────────────────────
// Updates PCR Zone display, OI Imbalance Ratio, Murarka Entry Alert, Strike ΔOI table
function updateMurarkaPanel(s) {
  // ── PCR Zone ──────────────────────────────────────────────────────────────
  const zone = s.pcrZone;
  if (zone) {
    const bearBtn  = document.getElementById('mz-bear-btn');
    const avoidBtn = document.getElementById('mz-avoid-btn');
    const bullBtn  = document.getElementById('mz-bull-btn');
    const lbl      = document.getElementById('mz-zone-label');
    // 5 Nov: legend shows the thresholds actually in force (expiry day: 1.10 / 0.80, normal: 1.15 / 0.75)
    if (zone.bullThr != null && zone.bearThr != null) {
      const _t1 = document.getElementById('mz-bull-thr'), _t2 = document.getElementById('mz-avoid-thr'), _t3 = document.getElementById('mz-bear-thr');
      if (_t1) _t1.innerHTML = 'PCR &gt; ' + zone.bullThr;
      if (_t2) _t2.textContent = zone.bearThr + ' – ' + zone.bullThr;
      if (_t3) _t3.innerHTML = 'PCR &lt; ' + zone.bearThr;
    }

    // Reset all
    if (bearBtn)  { bearBtn.style.border  = '2px solid transparent'; bearBtn.style.opacity  = '0.5'; }
    if (avoidBtn) { avoidBtn.style.border = '2px solid transparent'; avoidBtn.style.opacity = '0.5'; }
    if (bullBtn)  { bullBtn.style.border  = '2px solid transparent'; bullBtn.style.opacity  = '0.5'; }

    // Highlight active zone
    if (zone.zone === 'BEAR' && bearBtn) {
      bearBtn.style.border   = '2px solid var(--red)';
      bearBtn.style.opacity  = '1';
      bearBtn.style.boxShadow = '0 0 8px rgba(255,34,68,0.3)';
    } else if (zone.zone === 'BULL' && bullBtn) {
      bullBtn.style.border   = '2px solid var(--green)';
      bullBtn.style.opacity  = '1';
      bullBtn.style.boxShadow = '0 0 8px rgba(0,255,136,0.3)';
    } else if (avoidBtn) {
      avoidBtn.style.border  = '2px solid var(--amber)';
      avoidBtn.style.opacity = '1';
    }

    if (lbl) {
      const col = zone.zone === 'BULL' ? 'var(--green)' : zone.zone === 'BEAR' ? 'var(--red)' : 'var(--amber)';
      const bg  = zone.zone === 'BULL' ? 'rgba(0,255,136,0.06)' : zone.zone === 'BEAR' ? 'rgba(255,34,68,0.06)' : 'rgba(255,187,0,0.06)';
      lbl.textContent   = (zone.label || '--').replace(/&gt;/g, '>').replace(/&lt;/g, '<');   // 3 Nov — label carried HTML entities that showed literally ("PCR 1.29 &gt; 1.1")
      lbl.style.color   = col;
      lbl.style.background = bg;
    }
  }

  // ── Expiry Mode badge ──────────────────────────────────────────────────────
  const expiryBadge = document.getElementById('mz-expiry-badge');
  if (expiryBadge) {
    // Show if today is Tuesday (expiry day) based on server data
    const ist = new Date(new Date().toLocaleString('en-US', {timeZone:'Asia/Kolkata'}));
    expiryBadge.style.display = (ist.getDay() === 2) ? 'block' : 'none';
  }

  // ── OI Imbalance Ratio ─────────────────────────────────────────────────────
  const ratioEl    = document.getElementById('mz-imbalance-ratio');
  const ratioLbl   = document.getElementById('mz-imbalance-label');
  const ratioBar   = document.getElementById('mz-imbalance-bar');
  const ratio = s.oiImbalanceRatio;
  if (ratioEl && ratio !== null && ratio !== undefined) {
    ratioEl.textContent = ratio.toFixed(2);
    // 28 Oct — ratio = ΔPuts ÷ ΔCalls of ONE ~3-min cycle. When both totals are tiny (< 50K, same bar as OI Buildup)
    // the ratio is noise (e.g. -0.15 from a few thousand contracts) — say so instead of calling a winner.
    const _oiq = s.oiBuildup;
    const quiet = !!(_oiq && _oiq.totalCEoiChange != null && _oiq.totalPEoiChange != null &&
                     Math.abs(_oiq.totalCEoiChange) < 50000 && Math.abs(_oiq.totalPEoiChange) < 50000);
    const bull = !quiet && ratio > 1.15;
    const bear = !quiet && ratio < 0.75;
    ratioEl.style.color = quiet ? 'var(--dim)' : bull ? 'var(--green)' : bear ? 'var(--red)' : 'var(--amber)';
    if (ratioLbl) {
      ratioLbl.textContent = quiet ? 'OI shaant (is cycle mein khaas badlav nahi) — ratio ka matlab nahi' :
                             bull ? '🐂 Put writers dominating (bullish)' :
                             bear ? '🐻 Call writers dominating (bearish)' :
                                    'Mixed — no clear edge';
      ratioLbl.style.color = bull ? 'var(--green)' : bear ? 'var(--red)' : 'var(--dim)';
    }
    // Bar: ratio 0=left(bear), 1.0=center, 2.0+=right(bull). Clamp 0–100%
    if (ratioBar) {
      const pct = Math.min(100, Math.max(0, (ratio / 2.0) * 100));
      ratioBar.style.width = pct + '%';
      ratioBar.style.background = quiet ? 'var(--dim)' : bull ? 'var(--green)' : bear ? 'var(--red)' : 'var(--amber)';
    }
  } else if (ratioEl) {
    ratioEl.textContent = '--';
    // 28 Oct — ratio is null when ΔCalls is exactly 0 (silent cycle) although OI data did arrive: say so
    const _oiq0 = s.oiBuildup;
    if (ratioLbl) ratioLbl.textContent = (_oiq0 && _oiq0.fetchedAt && _oiq0.totalCEoiChange != null) ? 'OI shaant (is cycle mein khaas badlav nahi)' : 'Awaiting OI data';
  }

  // ── Murarka Entry Alert ────────────────────────────────────────────────────
  const me    = s.murarkaEntry;
  const meLbl = document.getElementById('murarka-entry-label');
  const meRsn = document.getElementById('murarka-entry-reason');
  const wrap  = document.getElementById('murarka-entry-wrap');
  if (me && meLbl) {
    if (me.active) {
      const entryCol = me.side === 'CE' ? 'var(--green)' : 'var(--red)';
      const _mIst = new Date(Date.now() + 330 * 60000), _mPre10 = (_mIst.getUTCHours() * 60 + _mIst.getUTCMinutes()) < 600;
      meLbl.textContent  = (_mPre10 ? '⏳ Setup ban gaya, par entry 10:00 ke baad (gap-fill window) — ' : '') + me.label;   // 3 Nov — card said "Murarka Entry!" at 09:39 while the engine says wait for 10:00
      meLbl.style.color  = entryCol;
      meLbl.style.fontWeight = '700';
      if (meRsn) meRsn.textContent = me.reason;
      if (wrap) { wrap.style.animation = 'none'; setTimeout(() => { if(wrap) wrap.style.animation = 'signalPulse 2s ease-in-out 3'; }, 50); }
    } else if (me.label) {
      meLbl.textContent  = me.label;
      meLbl.style.color  = me.side ? 'var(--amber)' : 'var(--dim)';
      meLbl.style.fontWeight = '600';
      if (meRsn) meRsn.textContent = me.reason || '—';
    } else {
      meLbl.textContent = 'No Murarka setup';
      meLbl.style.color = 'var(--dim)';
      if (meRsn) meRsn.textContent = '—';
    }
  }

  // ── Strike ΔOI Table — Murarka's Autotrender view ─────────────────────────
  const oi = s.oiBuildup;
  if (!oi) return;

  const fmtK = v => {
    if (!v && v !== 0) return '--';
    const k = Math.round(v / 1000);
    return (k >= 0 ? '+' : '') + k + 'K';
  };

  // CE Table (call writing = resistance building)
  const ceTableEl = document.getElementById('mz-ce-table');
  // 28 Oct — show only strikes with a real OI addition; zero-delta ties (far strikes) were just sort-order junk
  const _ceRows = Array.isArray(oi.topCEbuildup) ? oi.topCEbuildup.filter(r => r.ceOIChange > 0) : [];
  const _peRows = Array.isArray(oi.topPEbuildup) ? oi.topPEbuildup.filter(r => r.peOIChange > 0) : [];
  const _quietTxt = '<div style="color:var(--dim);font-size:10px;">Koi nayi writing nahi (OI shaant)</div>';
  if (ceTableEl && Array.isArray(oi.topCEbuildup) && oi.topCEbuildup.length > 0 && _ceRows.length === 0) {
    ceTableEl.innerHTML = _quietTxt;
  } else if (ceTableEl && _ceRows.length > 0) {
    ceTableEl.innerHTML = _ceRows.map((row, i) => {
      const isTop = i === 0;
      const delta = row.ceOIChange;
      const isBuilding = delta > 0;
      const col = isBuilding ? 'var(--red)' : 'var(--dim)';
      return `<div style="display:flex;justify-content:space-between;padding:2px 0;border-bottom:1px solid rgba(255,255,255,0.04);${isTop ? 'font-weight:700;' : ''}">
        <span style="color:${isBuilding ? 'var(--text)' : 'var(--dim)'};">${row.strike}</span>
        <span style="color:${col};">${fmtK(delta)}</span>
      </div>`;
    }).join('');
  } else if (ceTableEl) {
    ceTableEl.innerHTML = '<div style="color:var(--dim);font-size:10px;">Awaiting data…</div>';
  }

  // PE Table (put writing = support building)
  const peTableEl = document.getElementById('mz-pe-table');
  if (peTableEl && Array.isArray(oi.topPEbuildup) && oi.topPEbuildup.length > 0 && _peRows.length === 0) {
    peTableEl.innerHTML = _quietTxt;
  } else if (peTableEl && _peRows.length > 0) {
    peTableEl.innerHTML = _peRows.map((row, i) => {
      const isTop = i === 0;
      const delta = row.peOIChange;
      const isBuilding = delta > 0;
      const col = isBuilding ? 'var(--green)' : 'var(--dim)';
      return `<div style="display:flex;justify-content:space-between;padding:2px 0;border-bottom:1px solid rgba(255,255,255,0.04);${isTop ? 'font-weight:700;' : ''}">
        <span style="color:${isBuilding ? 'var(--text)' : 'var(--dim)'};">${row.strike}</span>
        <span style="color:${col};">${fmtK(delta)}</span>
      </div>`;
    }).join('');
  } else if (peTableEl) {
    peTableEl.innerHTML = '<div style="color:var(--dim);font-size:10px;">Awaiting data…</div>';
  }
}

// ── RSI Mini Meter updater — drives 5m / 15m / 1h individual dials ──────────
function updateRsiMiniMeter(tf, val) {
  const needle = document.getElementById('rsi-needle-' + tf);
  const valEl  = document.getElementById('rsi-mini-val-' + tf);
  const zoneEl = document.getElementById('rsi-mini-zone-' + tf);
  const card   = document.getElementById('rsi-mini-' + tf);

  const zone  = val == null ? 'NEUTRAL' : val < 30 ? 'OVERSOLD' : val > 70 ? 'OVERBOUGHT' : val > 55 ? 'BULLISH' : val < 45 ? 'BEARISH' : 'NEUTRAL';
  // 13 Sep — Overbought/Oversold now use the same green=bullish/red=bearish
  // convention as the rest of the app (previously red for Overbought and
  // blue for Oversold, which inverted the meaning for Overbought — RSI>70
  // is extended-bullish territory, not bearish, so red was misleading).
  const color = val == null ? 'var(--dim)' : val < 30 ? 'var(--red)' : val > 70 ? 'var(--green)' : val > 55 ? 'var(--green)' : val < 45 ? 'var(--red)' : 'var(--amber)';
  const cls   = val == null ? 'neut' : val < 30 ? 'os' : val > 70 ? 'ob' : 'neut';

  if (needle && val != null) {
    const angle = ((val / 100) * 180) - 90;
    needle.setAttribute('transform', `rotate(${angle}, 65, 65)`);
  }
  if (valEl) {
    valEl.textContent  = val != null ? val.toFixed(1) : '--';
    valEl.style.color  = color;
  }
  if (zoneEl) {
    zoneEl.textContent = zone;
    zoneEl.className   = 'rsi-dial-zone rsi-mini-zone ' + cls;
  }
  // Glow border on card based on zone
  if (card) {
    const borderCol = val == null ? 'var(--border)' : val < 30 ? 'rgba(255,34,68,0.4)' : val > 70 ? 'rgba(0,255,136,0.4)' : val > 55 ? 'rgba(0,255,136,0.3)' : val < 45 ? 'rgba(255,34,68,0.25)' : 'var(--border)';
    card.style.borderColor  = borderCol;
    card.style.boxShadow    = val != null && (val < 30 || val > 70) ? `0 0 10px ${borderCol}` : 'none';
  }
}

// ─── PCR TREND ───────────────────────────────────────────
function updatePCRTrend(history) {
  const el = document.getElementById('pcr-trend-list');
  if (!el || !history || !history.length) return;
  el.innerHTML = history.slice(-10).reverse().map(h => {
    // Server pushes { time: "HH:MM", pcr, signal } — handle both plain strings and ISO timestamps
    let timeStr = h.time || h.ts || '';
    if (timeStr && timeStr.includes('T')) {
      // ISO timestamp — parse properly
      timeStr = new Date(timeStr).toLocaleTimeString('en-IN', {hour:'2-digit', minute:'2-digit'});
    }
    // else plain "HH:MM" — use as-is
    const trend = h.pcr > 1.3 ? '🟢' : h.pcr < 0.8 ? '🔴' : '🟡';
    // FIX: PCR value color was always amber — should be green/red/amber
    const pcrColor = h.pcr > 1.3 ? 'var(--green)' : h.pcr < 0.8 ? 'var(--red)' : 'var(--amber)';
    const sig = h.signal || (h.pcr > 1.3 ? 'BULLISH' : h.pcr < 0.8 ? 'BEARISH' : 'NEUTRAL');
    return `<div class="trend-row">${trend} <span style="color:var(--dim);">${timeStr}</span> <span style="color:${pcrColor};">PCR: ${parseFloat(h.pcr).toFixed(2)}</span> <span style="color:var(--dim);font-size:11px;">${sig}</span></div>`;
  }).join('');
}

// ─── PCR SLOPE CHART ─────────────────────────────────────────────────────
// Lightweight canvas line chart — no external lib needed (matches the
// hand-rolled candlestick chart elsewhere in this app). Plots PCR value
// across the session with colored zone bands (red <0.8 bearish, green >1.3
// bullish, amber neutral) so the slope/drift is visible at a glance.
function drawPCRSlopeChart(history) {
  const canvas = document.getElementById('pcr-slope-chart');
  if (!canvas || !history || history.length < 2) return;

  // Match canvas internal resolution to its displayed CSS size (crisp on retina)
  const dpr = window.devicePixelRatio || 1;
  const cssW = canvas.clientWidth || 300, cssH = canvas.clientHeight || 80;
  if (canvas.width !== cssW * dpr || canvas.height !== cssH * dpr) {
    canvas.width = cssW * dpr; canvas.height = cssH * dpr;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);

  const pad = { l: 28, r: 6, t: 6, b: 14 };
  const w = cssW - pad.l - pad.r, h = cssH - pad.t - pad.b;

  const vals = history.map(h => h.pcr).filter(v => typeof v === 'number' && !isNaN(v));
  if (vals.length < 2) return;
  let lo = Math.min(...vals, 0.75), hi = Math.max(...vals, 1.15);
  const margin = (hi - lo) * 0.1 || 0.1;
  lo -= margin; hi += margin;
  const yOf = v => pad.t + h - ((v - lo) / (hi - lo)) * h;
  const xOf = i => pad.l + (i / (history.length - 1)) * w;

  // Zone bands: bear <0.8 (red tint), bull >1.3 (green tint), neutral between (amber tint)
  const bandCol = (top, bot, col) => { ctx.fillStyle = col; ctx.fillRect(pad.l, yOf(top), w, Math.max(0, yOf(bot) - yOf(top))); };
  if (hi > 1.3) bandCol(hi, 1.3, 'rgba(0,255,136,0.06)');
  bandCol(Math.min(hi,1.3), Math.max(lo,0.8), 'rgba(255,187,0,0.05)');
  if (lo < 0.8) bandCol(0.8, lo, 'rgba(255,34,68,0.06)');

  // Gridlines + y-axis labels at key thresholds
  ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 1; ctx.font = '8px monospace';
  [0.8, 1.0, 1.3].forEach(level => {
    if (level < lo || level > hi) return;
    const y = yOf(level);
    ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(cssW - pad.r, y); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillText(level.toFixed(1), 2, y + 3);
  });

  // PCR line
  ctx.beginPath();
  history.forEach((pt, i) => {
    const x = xOf(i), y = yOf(pt.pcr);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.strokeStyle = '#00aaff'; ctx.lineWidth = 1.6; ctx.stroke();

  // Latest point marker, colored by zone
  const last = history[history.length - 1];
  const lastCol = last.pcr > 1.3 ? '#00ff88' : last.pcr < 0.8 ? '#ff2244' : '#ffbb00';
  ctx.beginPath(); ctx.arc(xOf(history.length - 1), yOf(last.pcr), 3, 0, Math.PI * 2);
  ctx.fillStyle = lastCol; ctx.fill();

  // X-axis: first and last tick time
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.font = '8px monospace';
  ctx.fillText(history[0].time || '', pad.l, cssH - 3);
  const lastTimeW = ctx.measureText(last.time || '').width;
  ctx.fillText(last.time || '', cssW - pad.r - lastTimeW, cssH - 3);
}

function updatePCRSlopeLabel(slope) {
  const el = document.getElementById('pcr-slope-label');
  if (!el || !slope) return;
  el.textContent = slope.label || 'PCR Slope — collecting data…';
  el.style.color = slope.trend === 'RISING' ? 'var(--green)' : slope.trend === 'FALLING' ? 'var(--red)' : 'var(--dim)';
}

// ─── FIBONACCI REACTION ZONE CARD (Physics of Trading — Law 3) ─────────────
function updateFiboCard(fibo) {
  // Fibo card removed from Breadth tab (duplicate of Physics Law 3).
  // This function now only updates pot-fib-ladder in Physics tab.
  // pot-fib-ladder is also updated by updatePhysicsTab() directly,
  // so we just guard and return if Physics tab is already handling it.
  const ladderEl = document.getElementById('pot-fib-ladder');
  if (!ladderEl) return;

  if (!fibo || !fibo.levels) {
    ladderEl.innerHTML = '';
    return;
  }

  // Minimal label update — pot-law3-status handles the text in Physics tab
  const colorMap = { green: 'var(--green)', amber: 'var(--amber)', blue: 'var(--blue)', dim: 'var(--dim)' };
  const col = colorMap[fibo.zoneColor] || 'var(--dim)';
  // (no lblEl needed — Physics tab has pot-law3-status for this)

  // Ladder rows, high level to low level, with current price slotted in
  const L = fibo.levels;
  const rows = [
    { pct: '0%',    val: L.l0   },
    { pct: '23.6%', val: L.l236 },
    { pct: '38.2%', val: L.l382 },
    { pct: '50.0%', val: L.l50  },
    { pct: '61.8%', val: L.l618 },
    { pct: '78.6%', val: L.l786 },
    { pct: '100%',  val: L.l100 },
  ].sort((a, b) => b.val - a.val); // always render high price at top

  const price = fibo.price;
  const reactionLabels = ['38.2%', '61.8%'];
  ladderEl.innerHTML = rows.map(r => {
    const isReaction = reactionLabels.includes(r.pct);
    const nearPrice = price != null && Math.abs(price - r.val) < (Math.abs(L.l100 - L.l0) * 0.02 || 1);
    return `<div style="display:flex;justify-content:space-between;padding:2px 4px;border-bottom:1px solid rgba(255,255,255,0.04);${isReaction ? 'background:rgba(0,255,136,0.04);' : ''}${nearPrice ? 'outline:1px solid var(--blue);border-radius:3px;' : ''}">
      <span style="color:${isReaction ? 'var(--green)' : 'var(--dim)'};">${r.pct}</span>
      <span style="color:${nearPrice ? 'var(--blue)' : 'var(--text)'};font-weight:${nearPrice ? '700' : '400'};">₹${r.val.toFixed(1)}${nearPrice ? ' ← spot' : ''}</span>
    </div>`;
  }).join('');
}

// ─── FLOW HISTORY ────────────────────────────────────────
function updateFlowHistory(history) {
  const el = document.getElementById('flow-history');
  if (!el || !history || !history.length) return;
  el.innerHTML = history.slice(-5).reverse().map(h => {
    const color = h.dominance?.includes('CALL') ? 'var(--blue)' : h.dominance?.includes('PUT') ? 'var(--red)' : 'var(--amber)';
    return `<div style="margin-bottom:2px;color:${color};">${h.dominance || 'NEUTRAL'} CE:${h.ceChange != null ? h.ceChange + '%' : '--'} PE:${h.peChange != null ? h.peChange + '%' : '--'}</div>`;
  }).join('');
}

// ─── PCR MODE TOGGLE + MANUAL SUBMIT ──────────────────────────────────────────
let _pcrManualMode = false;

function togglePCRMode() {
  _pcrManualMode = !_pcrManualMode;
  const toggle = document.getElementById('pcr-mode-toggle');
  const knob   = document.getElementById('pcr-toggle-knob');
  const inputs = document.getElementById('manual-pcr-inputs');
  const status = document.getElementById('manual-pcr-status');

  if (_pcrManualMode) {
    // Manual mode ON
    toggle.style.background = 'var(--amber)';
    knob.style.left = '20px';
    inputs.style.display = 'grid';
    status.style.display = 'block';
    status.textContent = '⚠️ Manual mode — auto-fetch paused. Enter PCR below.';
    status.style.color = 'var(--amber)';
    // Update source labels
    const pcrSrc = document.getElementById('pcr-source-lbl');
    const atmSrc = document.getElementById('atm-pcr-source-lbl');
    if (pcrSrc) pcrSrc.textContent = 'MANUAL ✏️';
    if (atmSrc) atmSrc.textContent = 'MANUAL ✏️';
  } else {
    // Auto mode ON
    toggle.style.background = 'var(--green)';
    knob.style.left = '2px';
    inputs.style.display = 'none';
    status.style.display = 'none';
    status.textContent = '';
  }
}

async function submitManualPCR() {
  const pcrVal    = parseFloat(document.getElementById('inp-pcr').value);
  const atmPcrVal = parseFloat(document.getElementById('inp-atm-pcr').value);
  const status    = document.getElementById('manual-pcr-status');

  if (isNaN(pcrVal) || pcrVal <= 0) {
    status.textContent = '❌ Valid PCR value daalo (e.g. 1.15)';
    status.style.color = 'var(--red)';
    return;
  }

  const body = { pcr: pcrVal };
  if (!isNaN(atmPcrVal) && atmPcrVal > 0) body.atmPcr = atmPcrVal;

  try {
    const res = await fetch('/api/pcr', {
      method : 'POST',
      headers: { 'Content-Type': 'application/json', 'x-app-token': localStorage.getItem('vn_token') || '' },
      body   : JSON.stringify(body)
    });
    const data = await res.json();
    if (data.success) {
      status.textContent = `✅ PCR set: ${pcrVal}${!isNaN(atmPcrVal) ? ' | ATM PCR: ' + atmPcrVal : ''} — signal sync ho gaya`;
      status.style.color = 'var(--green)';
      // Update display immediately
      const pcrEl  = document.getElementById('pcr-val');
      const atmEl  = document.getElementById('atm-pcr-val');
      if (pcrEl)  pcrEl.textContent  = pcrVal.toFixed(2);
      if (atmEl && !isNaN(atmPcrVal)) atmEl.textContent = atmPcrVal.toFixed(2);
    } else {
      status.textContent = '❌ Error — try again';
      status.style.color = 'var(--red)';
    }
  } catch(e) {
    status.textContent = '❌ Network error: ' + e.message;
    status.style.color = 'var(--red)';
  }
}

// ─── FII/DII auto display ────────────────────────────────
function updateFIIDIIDisplay(fii, dii) {
  // If all values null (NSE blocked / not yet fetched) — don't overwrite with N/A
  const hasData = fii?.net != null || dii?.net != null;
  if (!hasData) {
    const updEl = document.getElementById('fii-updated-at');
    if (updEl && updEl.textContent === 'Auto-fetched from NSE' || updEl?.textContent === '') {
      if (updEl) updEl.textContent = 'Awaiting NSE data…';
    }
    return; // keep existing '--' values, don't replace with N/A
  }
  // FIX: add thousand separators for large Cr values (was showing 12345Cr not 12,345Cr)
  const fmtCr = v => v == null ? '--' : Math.abs(v).toLocaleString('en-IN', {maximumFractionDigits:0}) + 'Cr';
  const col = v => v == null ? 'var(--dim)' : v >= 0 ? 'var(--green)' : 'var(--red)';

  // FII buy/sell/net
  const fbv = document.getElementById('fii-buy-val');
  const fsv = document.getElementById('fii-sell-val');
  const fe  = document.getElementById('fii-net');
  if (fii) {
    if (fbv) fbv.textContent = fmtCr(fii.buy);
    if (fsv) fsv.textContent = fmtCr(fii.sell);
    if (fe)  { fe.textContent = (fii.net >= 0 ? '\u25b2 +' : '\u25bc ') + fmtCr(fii.net); fe.style.color = col(fii.net); }
  }

  // DII buy/sell/net
  const dbv = document.getElementById('dii-buy-val');
  const dsv = document.getElementById('dii-sell-val');
  const de  = document.getElementById('dii-net');
  if (dii) {
    if (dbv) dbv.textContent = fmtCr(dii.buy);
    if (dsv) dsv.textContent = fmtCr(dii.sell);
    if (de)  { de.textContent = (dii.net >= 0 ? '\u25b2 +' : '\u25bc ') + fmtCr(dii.net); de.style.color = col(dii.net); }
  }

  // Combined institutional
  const fNet = fii?.net, dNet = dii?.net;
  if (fNet != null && dNet != null) {
    const combined = fNet + dNet;
    const combEl   = document.getElementById('fii-combined');
    const biasTag  = document.getElementById('fii-bias-tag');
    const combRow  = document.getElementById('fii-combined-row');
    if (combEl)  { combEl.textContent = (combined >= 0 ? '+' : '-') + fmtCr(combined); combEl.style.color = col(combined); }
    if (biasTag) {
      const bias = combined > 500 ? 'BULLISH' : combined < -500 ? 'BEARISH' : 'NEUTRAL';
      const bc   = combined > 500 ? 'var(--green)' : combined < -500 ? 'var(--red)' : 'var(--amber)';
      biasTag.textContent = bias; biasTag.style.color = bc; biasTag.style.borderColor = bc;
      biasTag.style.background = combined > 500 ? 'rgba(0,255,136,0.1)' : combined < -500 ? 'rgba(255,34,68,0.1)' : 'rgba(255,187,0,0.1)';
    }
    if (combRow) combRow.style.display = 'flex';
  }

  // FIX: update timestamp (was permanently stuck on "Auto-fetched from NSE")
  const updEl = document.getElementById('fii-updated-at');
  const updatedAt = fii?.updatedAt || dii?.updatedAt;
  if (updEl && updatedAt) {
    // 14 Oct — FII/DII is END-OF-DAY data (NSE publishes after ~18:00 IST). The time shown used to be only when the app fetched it, which looked
    // like a live number. Now: the data's own date if we have it, else "previous session" when it was fetched before 18:00 IST.
    const _ud = new Date(updatedAt);
    const _t  = _ud.toLocaleTimeString('en-IN', {hour:'2-digit', minute:'2-digit', timeZone:'Asia/Kolkata'});
    const _istHour = parseInt(_ud.toLocaleString('en-GB', {hour:'2-digit', hour12:false, timeZone:'Asia/Kolkata'}), 10);
    const _dataDate = fii?.date || dii?.date || null;
    const _what = _dataDate ? ('data: ' + _dataDate) : (_istHour < 18 ? 'pichle session ka data' : 'us din ka data');
    updEl.textContent = (fii?.source === 'groww' ? 'Groww (NSE blocked)' : 'NSE') + ' \u00b7 ' + _what + ' \u00b7 fetched ' + _t + ' (end-of-day, live nahi)';
  }
}

// ─── TELEGRAM TEST ───────────────────────────────────────
function testTG(btn) {
  const el = document.getElementById('tg-msg');
  if (el) el.textContent = '⏳ Sending...';
  const token = window._appToken || localStorage.getItem('vn_token') || '';
  fetch('/api/telegram/test', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { 'x-app-token': token } : {}) }
  })
  .then(r => {
    if (!r.ok && r.status === 401) throw new Error('Unauthorized — APP_TOKEN mismatch');
    return r.json();
  })
  .then(d => {
    if (el) {
      // server returns { success, msg } — not { success, error }
      el.textContent = d.success ? '✅ Sent! Check Telegram.' : '❌ Failed: ' + (d.msg || d.error || 'unknown');
      setTimeout(() => el.textContent = '', 5000);
    }
  })
  .catch(e => {
    if (el) { el.textContent = '❌ Error: ' + e.message; setTimeout(() => el.textContent = '', 5000); }
  });
}

// ─── JOURNAL / TRADES ────────────────────────────────────
// ─── TRADE JOURNAL ───────────────────────────────────────
// Source of truth: server (/api/trades). localStorage is a fast-render cache only.
let _trades = JSON.parse(localStorage.getItem('vn_trades') || '[]');


// ── Internal helpers ─────────────────────────────────────
async function _apiPost(url, body) {
    // Token auth: if APP_TOKEN is set on the server, include it here.
    // Run once in browser console to persist: localStorage.setItem('vn_token','yourtoken')
    const tok = localStorage.getItem('vn_token') || '';
    const headers = { 'Content-Type': 'application/json' };
    if (tok) headers['X-App-Token'] = tok;
    const r = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
}

// Normalize a server trade object to the local schema used by the renderer.
function _normServerTrade(t) {
  // FIX (2 Aug audit): previously this ALWAYS stamped today's date onto the
  // "HH:MM" time string — so a trade logged yesterday would show as if it
  // happened today, or vanish once the old daily reset cleared trades[].
  // `t.ts` is now the real DB timestamp (added 2 Aug); only fall back to the
  // old today-reconstruction for legacy cached trades that predate this fix.
  let isoTime = t.ts || t.time;
  if (!t.ts && t.time && /^\d{2}:\d{2}$/.test(t.time)) {
    const d = new Date();
    const [h, m] = t.time.split(':').map(Number);
    d.setHours(h, m, 0, 0);
    isoTime = d.toISOString();
  }
  return {
    id        : t.id,             // server integer ID — used for EXIT/DELETE calls
    type      : t.type,
    strike    : t.strike,
    lots      : t.lots,
    premium   : t.premium,
    sl        : t.sl || 0,
    time      : isoTime,
    exit      : t.exitPremium ?? null,
    pnl       : t.pnl ?? null,
    notes     : t.notes || '',
    status    : t.status || (t.exitPremium != null ? 'CLOSED' : 'OPEN'),
    currentPnl: t.currentPnl ?? null,
    suggestedEntry: t.suggestedEntry ?? null,
    slippage      : t.slippage ?? null,
    slippagePct   : t.slippagePct ?? null,
  };
}

// Pull latest trades from server → update _trades + localStorage cache.
// Returns true on success, false if server is unreachable (caller falls back to cache).
async function _syncFromServer() {
  try {
    const r = await fetch('/api/trades');
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const { trades } = await r.json();
    _trades = trades.map(_normServerTrade);
    localStorage.setItem('vn_trades', JSON.stringify(_trades));
    return true;
  } catch(e) {
    console.warn('Journal: server sync failed, using localStorage cache', e.message);
    return false;
  }
}

// ── Summary (computed from local _trades array) ──────────
function getTradeSummaryLocal() {
  const today = new Date().toDateString();
  const todayTrades = _trades.filter(t => new Date(t.time).toDateString() === today);
  const realized    = todayTrades.filter(t => t.exit != null);
  const open        = todayTrades.filter(t => t.exit == null);
  const pnl         = realized.reduce((sum, t) => sum + (t.pnl || 0), 0);
  const wins        = realized.filter(t => (t.pnl || 0) > 0).length;
  const decided     = realized.filter(t => (t.pnl || 0) !== 0).length;   // 10 Oct — P&L 0 (flat / unverified EOD close) is not a win or a loss
  // Slippage: across ALL logged trades (not just today) that have a matched
  // suggestedEntry — small daily sample sizes make a same-day-only average
  // noisy, so this is a running average since tracking started.
  const withSlippage = _trades.filter(t => t.slippagePct != null);
  const avgSlippagePct = withSlippage.length
    ? parseFloat((withSlippage.reduce((s,t)=>s+t.slippagePct,0) / withSlippage.length).toFixed(1))
    : null;
  return {
    total: todayTrades.length, open: open.length, realized: realized.length,
    realizedPnl: pnl,
    winRate: decided > 0 ? Math.round((wins / decided) * 100) : 0,
    avgSlippagePct, slippageSampleSize: withSlippage.length
  };
}

// 2 Nov — Risk Guard (display only, never blocks a signal): warns when today's Signal Journal shows a daily loss beyond the limit,
// 3 losses in a row, or too many trades. Limit (Rs) can be changed: localStorage.setItem('rg_limit','5000').
function _riskGuard() {
  try {
    const anchor = document.getElementById('header-trades'); if (!anchor) return;
    let el = document.getElementById('header-risk');
    if (!el) { el = document.createElement('div'); el.id = 'header-risk'; el.className = 'hbadge'; el.style.display = 'none'; anchor.insertAdjacentElement('afterend', el); }
    const today = new Date().toDateString();
    const done = _trades.filter(t => new Date(t.time).toDateString() === today && t.exit != null).sort((a, b) => new Date(a.time) - new Date(b.time));
    const pnl = done.reduce((x, t) => x + (t.pnl || 0), 0);
    let streak = 0; for (let i = done.length - 1; i >= 0 && (done[i].pnl || 0) < 0; i--) streak++;
    let limit = 3000; try { limit = Number(localStorage.getItem('rg_limit')) || 3000; } catch (e) { /* default */ }
    const why = [];
    if (pnl <= -limit) why.push('day loss ₹' + Math.round(pnl));
    if (streak >= 3) why.push(streak + ' losses in a row');
    if (done.length >= 8) why.push(done.length + ' trades done');
    if (!why.length) { el.style.display = 'none'; return; }
    el.style.display = ''; el.className = 'hbadge pnl-neg';
    el.textContent = '🛑 Risk Guard: ' + why.join(' · ');
    el.title = 'Sirf chetavni — signal block nahi hota. Rules: day loss ≥ ₹' + limit + ', 3 losses in a row, 8+ trades.';
  } catch (e) { /* display only */ }
}
// 31 Oct — header "Signal Journal P&L" read the localStorage cache and only refreshed when the Journal tab was opened,
// so wins closed later (target / trailing-SL) never reached the header. Pull from the server every 60 s and redraw the header.
function _refreshHeaderPnl() {
  const summary = getTradeSummaryLocal();
  const pnlEl = document.getElementById('header-pnl');
  const tradesEl = document.getElementById('header-trades');
  if (pnlEl) {
    pnlEl.textContent = 'Signal Journal P&L: ₹' + summary.realizedPnl.toFixed(0);
    pnlEl.className = 'hbadge ' + (summary.realizedPnl > 0 ? 'pnl-pos' : summary.realizedPnl < 0 ? 'pnl-neg' : 'pnl-zero');
  }
  if (tradesEl) tradesEl.textContent = summary.total + ' Trade' + (summary.total !== 1 ? 's' : '');
  _riskGuard();
}
let _hdrPnlSyncing = false;
async function _hdrPnlTick() {
  if (_hdrPnlSyncing || document.hidden) return;
  _hdrPnlSyncing = true;
  try { if (await _syncFromServer()) _refreshHeaderPnl(); } catch (e) { /* display only */ } finally { _hdrPnlSyncing = false; }
}
setTimeout(_hdrPnlTick, 4000);
setInterval(_hdrPnlTick, 60000);

// ── DOM renderer (pure sync — works from current _trades) ─
function _renderJournal() {
  const summary = getTradeSummaryLocal();
  const j = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  j('j-total',   summary.total);
  j('j-open',    summary.open);
  j('j-winrate', summary.winRate + '%');
  j('j-pnl', (summary.realizedPnl >= 0 ? '₹+' : '₹') + summary.realizedPnl.toFixed(0));
  const pnlEl = document.getElementById('j-pnl');
  if (pnlEl) pnlEl.style.color = summary.realizedPnl > 0 ? 'var(--green)' : summary.realizedPnl < 0 ? 'var(--red)' : 'var(--dim)';
  const slipWrap = document.getElementById('j-slippage-wrap');
  const slipEl   = document.getElementById('j-slippage');
  if (slipWrap && slipEl) {
    if (summary.avgSlippagePct != null && summary.slippageSampleSize >= 1) {
      slipWrap.style.display = 'block';
      slipEl.textContent = (summary.avgSlippagePct >= 0 ? '+' : '') + summary.avgSlippagePct + '% (n=' + summary.slippageSampleSize + ')';
      slipEl.style.color = Math.abs(summary.avgSlippagePct) >= 5 ? 'var(--red)' : 'var(--text)';
    } else {
      slipWrap.style.display = 'none';
    }
  }
  // 15 Nov — net P&L after charges (display only; Journal P&L above stays gross)
  try { if (window.NetPnl) window.NetPnl.render(_trades, LOT_SIZE); } catch (e) { console.warn('[NetPnl] render failed:', e.message); }

  const tbody = document.getElementById('trade-list-body');
  if (!tbody) return;
  if (!_trades.length) {
    tbody.innerHTML = '<div style="text-align:center;padding:14px;font-size:13px;color:#7a9ab8;">No trades logged yet.</div>';
    return;
  }

  // ── Group trades by calendar date (newest date first) ──
  const now = new Date();
  const groups = {};
  _trades.slice().reverse().forEach(t => {
    const d = new Date(t.time);
    const key = d.toDateString(); // e.g. "Mon Jun 09 2025"
    if (!groups[key]) groups[key] = { date: d, trades: [] };
    groups[key].trades.push(t);
  });

  let html = '';
  for (const key of Object.keys(groups)) {
    const { date, trades } = groups[key];
    const isToday    = date.toDateString() === now.toDateString();
    const isYesterday = (() => { const y = new Date(now); y.setDate(y.getDate()-1); return date.toDateString() === y.toDateString(); })();
    const dayLabel   = isToday ? '📍 TODAY'
      : isYesterday ? '⬅ YESTERDAY'
      : date.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: '2-digit' }).toUpperCase();

    // Per-day P&L summary
    const closed  = trades.filter(t => t.exit != null);
    const dayPnl  = closed.reduce((s, t) => s + (t.pnl || 0), 0);
    const wins    = closed.filter(t => (t.pnl || 0) > 0).length;
    const pnlStr  = closed.length ? (dayPnl >= 0 ? '+₹' : '₹') + dayPnl.toFixed(0) : '';
    const pnlCol  = dayPnl > 0 ? 'var(--green)' : dayPnl < 0 ? 'var(--red)' : 'var(--dim)';
    const losses  = closed.filter(t => (t.pnl || 0) < 0).length;
    const flats   = closed.length - wins - losses;   // 10 Oct — P&L exactly 0 is shown as F, no longer counted as a loss
    const srStr   = closed.length ? wins + 'W/' + losses + 'L' + (flats ? '/' + flats + 'F' : '') : trades.length + ' open';

    // Date separator header
    html += '<div style="display:flex;align-items:center;justify-content:space-between;'
      + 'padding:5px 14px 4px;background:var(--bg3);border-top:1px solid var(--border);'
      + 'position:sticky;top:0;z-index:2;">'
      + '<span style="font-family:\'Share Tech Mono\',monospace;font-size:11px;letter-spacing:1.5px;color:var(--amber);">'
      + dayLabel + '</span>'
      + '<span style="display:flex;gap:8px;align-items:center;">'
      + (pnlStr ? '<span style="font-family:\'Share Tech Mono\',monospace;font-size:13px;font-weight:700;color:' + pnlCol + ';">' + pnlStr + '</span>' : '')
      + '<span style="font-size:11px;color:var(--dim);">' + srStr + '</span>'
      + '</span>'
      + '</div>';

    // Trade rows for this date
    trades.forEach(t => {
      const d        = new Date(t.time);
      const timeStr  = d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      const isClosed = t.exit != null;
      const pnlRowStr = isClosed
        ? (t.pnl >= 0 ? '+₹' : '₹') + t.pnl.toFixed(0)
        : (t.currentPnl != null ? (t.currentPnl >= 0 ? '~+₹' : '~₹') + t.currentPnl.toFixed(0) : 'OPEN');
      const pnlRowColor = isClosed
        ? (t.pnl > 0 ? 'var(--green)' : t.pnl < 0 ? 'var(--red)' : 'var(--dim)')
        : (t.currentPnl != null ? (t.currentPnl >= 0 ? 'var(--green)' : 'var(--red)') : 'var(--blue)');
      const slStr  = t.sl ? '<span style="font-size:11px;color:var(--dim)">SL:' + t.sl + '</span>' : '';
      const exitBtn = isClosed
        ? '<span style="font-size:11px;color:var(--dim)">✓ CLOSED</span>'
        : '<span style="display:flex;align-items:center;gap:3px;" id="exit-wrap-' + t.id + '">'
          + '<button data-exit-id="' + t.id + '" data-premium="' + t.premium + '" '
          + 'style="font-size:11px;padding:2px 5px;background:rgba(255,187,0,0.1);border:1px solid var(--amber);color:var(--amber);border-radius:3px;cursor:pointer">EXIT</button></span>';
      // Per-trade delete — removes just this one entry (server + local), unlike
      // the top "Clear All" button which wipes the entire journal.
      const delBtn = '<button onclick="deleteTrade(' + t.id + ')" title="Delete this entry" '
        + 'style="font-size:11px;padding:2px 5px;background:rgba(255,50,50,0.08);border:1px solid var(--red);color:var(--red);border-radius:3px;cursor:pointer;line-height:1;">🗑</button>';
      // Per-trade edit — corrects premium/lots/SL after logging (e.g. actual
      // fill differed from what was typed). Opens an inline form in-place.
      const editBtn = '<button onclick="editTradeInline(' + t.id + ')" title="Edit this entry" '
        + 'style="font-size:11px;padding:2px 5px;background:rgba(0,180,255,0.08);border:1px solid var(--blue);color:var(--blue);border-radius:3px;cursor:pointer;line-height:1;">✏️</button>';
      html += '<div class="trade-row" data-trade-id="' + t.id + '">'
        + '<span style="color:' + (t.type === 'CE' ? 'var(--green)' : 'var(--red)') + ';">' + t.type + '</span>'
        + '<span>' + t.strike + ' @₹' + t.premium + '</span>'
        + '<span>' + t.lots + 'L ' + slStr + '</span>'
        + '<span style="color:' + pnlRowColor + ';">' + pnlRowStr + '</span>'
        + '<span style="font-size:11px;color:var(--dim);">' + timeStr + '</span>'
        + exitBtn
        + editBtn
        + delBtn
        + '</div>';
      if (t.slippagePct != null) {
        const slipColor = Math.abs(t.slippagePct) >= 5 ? 'var(--red)' : 'var(--dim)';
        html += '<div style="padding:1px 14px 6px;font-size:11px;color:' + slipColor + ';">'
          + '⚖️ Suggested ₹' + t.suggestedEntry + ' → Filled ₹' + t.premium
          + ' (slippage ' + (t.slippage >= 0 ? '+' : '') + t.slippage + ', ' + (t.slippagePct >= 0 ? '+' : '') + t.slippagePct + '%)'
          + '</div>';
      }
    });
  }
  tbody.innerHTML = html;
}

// ── Public API ────────────────────────────────────────────

// Called when Journal tab is opened: sync from server then render.
async function loadJournal() {
  _renderJournal();              // immediate render from cache (no flicker)
  await _syncFromServer();       // fetch fresh data from server
  _renderJournal();              // re-render with server data
}

// Add a new trade — server-first, optimistic local add so UI responds instantly.
async function addTrade() {
  const type    = document.getElementById('t-type').value;
  const strike  = parseFloat(document.getElementById('t-strike').value);
  const lots    = parseInt(document.getElementById('t-lots').value) || 1;
  const premium = parseFloat(document.getElementById('t-premium').value);
  const sl      = parseFloat(document.getElementById('t-sl').value) || 0;
  if (!strike || !premium) { alert('Please enter strike and premium'); return; }

  // Slippage tracking: only attach suggestedEntry if it matches this exact
  // strike+type — otherwise we'd be comparing the fill against an unrelated
  // suggestion (e.g. trader logging a different strike than what was last shown).
  const suggestedEntry = null; // AI suggestion removed (11 Oct) — slippage vs suggestion no longer tracked

  // Optimistic local add for instant feedback
  const tempId   = Date.now();
  const tempTrade = { id: tempId, type, strike, lots, premium, sl, time: new Date().toISOString(), exit: null, pnl: null, status: 'OPEN', suggestedEntry, slippage: suggestedEntry != null ? parseFloat((premium - suggestedEntry).toFixed(2)) : null, slippagePct: suggestedEntry != null ? parseFloat((((premium - suggestedEntry) / suggestedEntry) * 100).toFixed(1)) : null };
  _trades.push(tempTrade);
  localStorage.setItem('vn_trades', JSON.stringify(_trades));
  _renderJournal();

  // Clear form immediately
  document.getElementById('t-strike').value  = '';
  document.getElementById('t-premium').value = '';
  document.getElementById('t-sl').value      = '';

  // Persist to server — replace temp trade with server trade on success
  try {
    const { trade } = await _apiPost('/api/trade/add', { type, strike, premium, lots, sl, suggestedEntry });
    const idx = _trades.findIndex(t => t.id === tempId);
    if (idx !== -1) _trades[idx] = _normServerTrade(trade);
    localStorage.setItem('vn_trades', JSON.stringify(_trades));
    _renderJournal();
    console.log('📔 Trade saved to server:', trade.id);
  } catch(e) {
    console.warn('📔 Server save failed — trade kept in localStorage only:', e.message);
  }
}

// Exit an open trade — inline input, no prompt().
function exitTrade(id, defaultPremium) {
  const wrap = document.getElementById('exit-wrap-' + id);
  if (!wrap) return;
  // Already showing inline input? Don't double-render
  if (wrap.querySelector('input')) return;
  const defVal = defaultPremium != null ? defaultPremium : '';
  wrap.innerHTML =
    '<input id="exit-input-' + id + '" type="number" step="0.05" placeholder="exit ₹" value="' + defVal + '" ' +
    'style="width:62px;font-size:12px;padding:2px 4px;background:#0a1a2a;border:1px solid var(--amber);color:var(--amber);border-radius:3px;" />' +
    '<button onclick="confirmExit(' + id + ')" style="font-size:11px;padding:2px 5px;background:rgba(255,187,0,0.15);border:1px solid var(--amber);color:var(--amber);border-radius:3px;cursor:pointer;">✓</button>' +
    '<button onclick="_renderJournal()" style="font-size:11px;padding:2px 4px;background:rgba(255,255,255,0.04);border:1px solid var(--dim);color:var(--dim);border-radius:3px;cursor:pointer;">✕</button>';
  const inp = document.getElementById('exit-input-' + id);
  if (inp) { inp.focus(); inp.select(); }
}

async function confirmExit(id) {
  const inp = document.getElementById('exit-input-' + id);
  if (!inp) return;
  const exitPrice = parseFloat(inp.value);
  if (isNaN(exitPrice) || exitPrice <= 0) { inp.style.borderColor='var(--red)'; return; }
  const t = _trades.find(x => x.id === id);
  if (!t) return;

  // Optimistic local update
  t.exit   = exitPrice;
  t.pnl    = parseFloat(((exitPrice - t.premium) * t.lots * LOT_SIZE).toFixed(0));
  t.status = 'CLOSED';
  localStorage.setItem('vn_trades', JSON.stringify(_trades));
  _renderJournal();

  // Persist exit to server
  try {
    await _apiPost('/api/trade/exit', { id: t.id, exitPremium: exitPrice });
    console.log('📔 Exit saved to server for trade', t.id);
  } catch(e) {
    console.warn('📔 Exit server sync failed — exit kept in localStorage only:', e.message);
  }
}

// Delete a single trade entry — optimistic remove with a 6s "Undo" toast
// before the server delete actually fires. Tapping Undo restores it locally
// and cancels the pending server call, so nothing is lost unless the toast
// times out. Unlike clearAllTrades(), leaves every other entry untouched.
let _pendingDelete = null; // { trade, timerId } — only one undo slot at a time

function deleteTrade(id) {
  const idx = _trades.findIndex(t => t.id === id);
  if (idx === -1) return;
  const trade = _trades[idx];

  // A second delete before the first's undo window closed? Commit the first
  // one now so we don't lose track of it, then start the new undo window.
  if (_pendingDelete) _finalizeDelete(_pendingDelete.trade.id);

  _trades.splice(idx, 1);
  localStorage.setItem('vn_trades', JSON.stringify(_trades));
  _renderJournal();

  _pendingDelete = { trade, timerId: setTimeout(() => _finalizeDelete(trade.id), 6000) };
  _showUndoToast();
}

// Actually deletes from the server (Postgres journal_trades) once the undo
// window has closed without being cancelled.
function _finalizeDelete(id) {
  if (_pendingDelete && _pendingDelete.trade.id === id) {
    clearTimeout(_pendingDelete.timerId);
    _pendingDelete = null;
    _hideUndoToast();
  }
  const _delTok = localStorage.getItem('vn_token') || '';
  const _delHeaders = _delTok ? { 'X-App-Token': _delTok } : {};
  fetch('/api/trade/' + id, { method: 'DELETE', headers: _delHeaders })
    .then(() => console.log('📔 Trade', id, 'deleted from server'))
    .catch(e => console.warn('📔 Delete server sync failed:', e.message));
}

function undoDelete() {
  if (!_pendingDelete) return;
  clearTimeout(_pendingDelete.timerId);
  const trade = _pendingDelete.trade;
  _pendingDelete = null;
  _trades.push(trade);
  localStorage.setItem('vn_trades', JSON.stringify(_trades));
  _renderJournal();
  _hideUndoToast();
}

function _showUndoToast() {
  let toast = document.getElementById('undo-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'undo-toast';
    toast.style.cssText = 'position:fixed;bottom:62px;left:50%;transform:translateX(-50%);'
      + 'background:rgba(10,20,32,0.97);border:1px solid var(--amber);border-radius:6px;'
      + 'padding:9px 10px 9px 14px;display:flex;align-items:center;gap:12px;'
      + 'font-family:\'Share Tech Mono\',monospace;font-size:12px;color:#fff;z-index:9999;'
      + 'box-shadow:0 4px 14px rgba(0,0,0,0.5);white-space:nowrap;';
    document.body.appendChild(toast);
  }
  toast.innerHTML = 'Trade deleted'
    + '<button onclick="undoDelete()" style="background:none;border:1px solid var(--amber);'
    + 'color:var(--amber);border-radius:3px;padding:3px 9px;cursor:pointer;font-weight:700;">UNDO</button>';
  toast.style.display = 'flex';
}
function _hideUndoToast() {
  const toast = document.getElementById('undo-toast');
  if (toast) toast.style.display = 'none';
}

async function _apiPut(url, body) {
  const tok = localStorage.getItem('vn_token') || '';
  const headers = { 'Content-Type': 'application/json' };
  if (tok) headers['X-App-Token'] = tok;
  const r = await fetch(url, { method: 'PUT', headers, body: JSON.stringify(body) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}

// Edit a trade's premium/lots/SL in-place, without leaving the Journal list.
// Swaps that one row's HTML for a small inline form (same pattern as EXIT).
function editTradeInline(id) {
  const row = document.querySelector('.trade-row[data-trade-id="' + id + '"]');
  const t = _trades.find(x => x.id === id);
  if (!row || !t) return;
  if (row.dataset.editing === '1') return; // already open
  row.dataset.editing = '1';
  row.innerHTML =
    '<span style="font-size:11px;color:' + (t.type === 'CE' ? 'var(--green)' : 'var(--red)') + ';">' + t.type + ' ' + t.strike + '</span>'
    + '<span style="display:flex;align-items:center;gap:4px;">'
    + '<input id="edit-prem-' + id + '" type="number" step="0.05" value="' + t.premium + '" placeholder="premium" '
    + 'style="width:52px;font-size:11px;padding:2px 4px;background:#0a1a2a;border:1px solid var(--blue);color:var(--blue);border-radius:3px;" />'
    + '<input id="edit-lots-' + id + '" type="number" step="1" min="1" value="' + t.lots + '" placeholder="lots" '
    + 'style="width:38px;font-size:11px;padding:2px 4px;background:#0a1a2a;border:1px solid var(--blue);color:var(--blue);border-radius:3px;" />'
    + '<input id="edit-sl-' + id + '" type="number" step="0.05" value="' + (t.sl || '') + '" placeholder="SL" '
    + 'style="width:48px;font-size:11px;padding:2px 4px;background:#0a1a2a;border:1px solid var(--blue);color:var(--blue);border-radius:3px;" />'
    + '</span>'
    + '<button onclick="confirmEditTrade(' + id + ')" style="font-size:11px;padding:2px 5px;background:rgba(0,180,255,0.15);border:1px solid var(--blue);color:var(--blue);border-radius:3px;cursor:pointer;">✓</button>'
    + '<button onclick="_renderJournal()" style="font-size:11px;padding:2px 4px;background:rgba(255,255,255,0.04);border:1px solid var(--dim);color:var(--dim);border-radius:3px;cursor:pointer;">✕</button>';
  const inp = document.getElementById('edit-prem-' + id);
  if (inp) { inp.focus(); inp.select(); }
}

async function confirmEditTrade(id) {
  const premEl = document.getElementById('edit-prem-' + id);
  const lotsEl = document.getElementById('edit-lots-' + id);
  const slEl   = document.getElementById('edit-sl-' + id);
  if (!premEl || !lotsEl) return;
  const premium = parseFloat(premEl.value);
  const lots    = parseInt(lotsEl.value);
  const sl      = slEl.value !== '' ? parseFloat(slEl.value) : null;
  if (isNaN(premium) || premium <= 0 || isNaN(lots) || lots <= 0) {
    premEl.style.borderColor = 'var(--red)';
    return;
  }
  const t = _trades.find(x => x.id === id);
  if (!t) return;

  // Optimistic local update — mirrors backend's own recompute of P&L when closed
  t.premium = premium;
  t.lots    = lots;
  t.sl      = sl;
  if (t.status === 'CLOSED' && t.exit != null) {
    t.pnl = parseFloat(((t.exit - t.premium) * t.lots * LOT_SIZE).toFixed(0));
  }
  localStorage.setItem('vn_trades', JSON.stringify(_trades));
  _renderJournal();

  try {
    await _apiPut('/api/trade/' + id, { premium, lots, sl });
  } catch(e) {
    console.warn('📔 Edit server sync failed:', e.message);
  }
}

function showClearConfirm() {
  document.getElementById('clear-trades-btn').style.display = 'none';
  document.getElementById('clear-confirm-inline').style.display = 'flex';
}
function hideClearConfirm() {
  document.getElementById('clear-trades-btn').style.display = '';
  document.getElementById('clear-confirm-inline').style.display = 'none';
}

// Clear all trades — delete from server, then clear locally.
async function clearAllTrades() {
  hideClearConfirm();

  // Fire server deletes in parallel (best-effort)
  const _delTok = localStorage.getItem('vn_token') || '';
  const _delHeaders = _delTok ? { 'X-App-Token': _delTok } : {};
  const deletePromises = _trades.map(t =>
    fetch('/api/trade/' + t.id, { method: 'DELETE', headers: _delHeaders }).catch(() => {})
  );
  await Promise.allSettled(deletePromises);

  _trades = [];
  localStorage.setItem('vn_trades', JSON.stringify(_trades));
  _renderJournal();
}

// ─── EVENTS ──────────────────────────────────────────────


// ─── CHECKLIST ───────────────────────────────────────────
function toggleChecklist() {
  const body = document.getElementById('checklist-body');
  if (!body) return;
  const isOpen = body.classList.contains('open');
  body.classList.toggle('open', !isOpen);
  const arrow = document.getElementById('cl-arrow');
  if (arrow) arrow.style.transform = isOpen ? 'rotate(0deg)' : 'rotate(180deg)';
  try { localStorage.setItem('vn_cl_open', (!isOpen).toString()); } catch(e) {}
}
function _updateCLProgress() {
  const items = document.querySelectorAll('.cl-item');
  let done = 0;
  items.forEach(el => {
    if (el.classList.contains('checked') || el.classList.contains('auto-pass')) done++;
  });
  const progEl = document.getElementById('cl-progress'); if (progEl) progEl.textContent = done + '/' + items.length;
  const fillEl = document.getElementById('cl-mini-fill'); if (fillEl) fillEl.style.width = ((done/items.length)*100) + '%';
}
// ─── AUTO CHECKLIST EVALUATOR ────────────────────────────
function updateChecklistAuto(s) {
  let autoPass = 0, autoFail = 0, autoWait = 0;
  const bulletScore = []; // +1 bull, -1 bear, 0 neutral

  // Helper: set item state
  window._clItems = window._clItems || {};
  function setItem(id, state, valText, valColor) {
    window._clItems[id] = { state, text: valText, color: valColor };
    const el = document.getElementById(id);
    const valEl = document.getElementById(id + '-val');
    if (!el) return;
    el.classList.remove('auto-pass','auto-fail','auto-wait');
    el.classList.add('auto-' + state);
    if (valEl) { valEl.textContent = valText; valEl.style.color = valColor; }
    if (state === 'pass') autoPass++;
    else if (state === 'fail') autoFail++;
    else autoWait++;
  }

  // 1. GIFT Nifty Gap
  const giftData = s.global?.asia?.giftNifty;
  const _spotChg = (s.nifty > 0 && s.change != null) ? s.change : null;   // 3 Nov — same number as the price header
  if (_spotChg !== null || (giftData && giftData.change != null)) {
    const chg = _spotChg !== null ? _spotChg : giftData.change;
    const dir = chg > 50 ? 'GAP UP' : chg < -50 ? 'GAP DOWN' : chg > 0 ? 'FLAT UP' : 'FLAT DOWN';
    // 26 Oct — the "GIFT Nifty" feed is really Nifty spot (Yahoo ^NSEI proxy), so it must not vote: it would just count Nifty's own move twice
    setItem('cl-gift', 'wait', 'Nifty vs prev close: ' + (chg >= 0 ? '+' : '') + chg.toFixed(0) + ' pts · vote nahi', chg > 0 ? 'var(--green)' : chg < 0 ? 'var(--red)' : 'var(--dim)');
    bulletScore.push(0);
  } else {
    setItem('cl-gift', 'wait', 'Waiting for GIFT Nifty…', 'var(--dim)');
  }

  // 2. Global Markets Bias
  const global = s.global;
  if (global && global.bias) {
    const bias = global.bias;
    const score = global.score || 50;
    const isBull = bias === 'BULLISH';
    const isBear = bias === 'BEARISH';
    setItem('cl-global', isBull ? 'pass' : isBear ? 'fail' : 'wait',
      bias + ' · Score ' + Math.round(score / 10) + '/10',
      isBull ? 'var(--green)' : isBear ? 'var(--red)' : 'var(--amber)');
    bulletScore.push(isBull ? 1 : isBear ? -1 : 0);
  } else {
    setItem('cl-global', 'wait', 'Waiting for global data…', 'var(--dim)');
  }

  // 3. India VIX
  if (s.vix != null) {
    const ok = s.vix < 20;
    const warn = s.vix >= 20 && s.vix < 25;
    setItem('cl-vix', ok ? 'pass' : warn ? 'wait' : 'fail',
      'VIX ' + s.vix.toFixed(2) + (ok ? ' — LOW RISK ✅' : warn ? ' — ELEVATED ⚠️' : ' — DANGER ❌'),
      ok ? 'var(--green)' : warn ? 'var(--amber)' : 'var(--red)');
    bulletScore.push(0);   // 6 Nov: VIX is a risk filter, not a direction. It used to add +1 BULL on every normal-VIX day (VIX 16.6 counted as a bull vote)
  } else {
    setItem('cl-vix', 'wait', 'Waiting for VIX…', 'var(--dim)');
  }

  // 4. PCR Bias
  if (s.pcr != null) {
    const pcr = s.pcr;
    // 5 Nov: same cut-offs as the engine (pureCalc pcrLabel: >1.3 bullish, <0.8 bearish) — cards used 1.1 / 1.2 before and disagreed with it
    const isBull = pcr > 1.3;
    const isBear = pcr < 0.8;
    const label = pcr > 1.5 ? 'STRONG BULL' : pcr > 1.3 ? 'BULLISH' : pcr < 0.7 ? 'STRONG BEAR' : pcr < 0.8 ? 'BEARISH' : 'NEUTRAL';
    setItem('cl-pcr', isBull ? 'pass' : isBear ? 'fail' : 'wait',
      'PCR ' + pcr.toFixed(2) + ' · ATM ' + (s.atmPcr?.toFixed(2)||'--') + ' → ' + label,
      isBull ? 'var(--green)' : isBear ? 'var(--red)' : 'var(--amber)');
    bulletScore.push(isBull ? 1 : isBear ? -1 : 0);
  } else {
    setItem('cl-pcr', 'wait', 'Waiting for PCR…', 'var(--dim)');
  }

  // 5. Bank Nifty Lead — prefer the server-computed VWAP-cross lead signal over raw changePct
  const bnLead = s.global?.bankNiftyLeadSignal;
  const bnData = s.global?.sectors?.bankNifty;
  if (bnLead && bnLead.signal != null) {
    const sig = bnLead.signal;                        // -1 | 0 | 1
    const dist = bnLead.distancePct;
    const distTxt = dist != null ? ' (' + (dist >= 0 ? '+' : '') + dist.toFixed(2) + '%)' : '';
    setItem('cl-bn', sig > 0 ? 'pass' : sig < 0 ? 'fail' : 'wait',
      'BN ' + bnLead.label + distTxt + ' · ' + bnLead.reason,
      sig > 0 ? 'var(--green)' : sig < 0 ? 'var(--red)' : 'var(--amber)');
    bulletScore.push(sig);
  } else if (bnData && bnData.changePct != null) {
    // Fallback: server didn't send leadSignal yet — use raw % change
    const chg = bnData.changePct;
    const isBull = chg > 0;
    setItem('cl-bn', isBull ? 'pass' : 'fail',
      'BN ' + (chg >= 0 ? '+' : '') + chg.toFixed(2) + '% · ' + (isBull ? 'Leading UP ▲' : 'Leading DOWN ▼'),
      isBull ? 'var(--green)' : 'var(--red)');
    bulletScore.push(chg > 0.3 ? 1 : chg < -0.3 ? -1 : 0);
  } else {
    setItem('cl-bn', 'wait', 'Waiting for Bank Nifty…', 'var(--dim)');
  }

  // 5b. BankNifty ↔ Nifty Correlation
  const bnCorr = s.global?.bnCorrelation;
  if (bnCorr && bnCorr.status !== 'UNAVAILABLE') {
    const col  = bnCorr.status === 'BN_LEADING' ? 'var(--green)'
               : bnCorr.status === 'DIVERGE'    ? 'var(--red)'
               : bnCorr.status === 'BN_LAGGING' ? 'var(--amber)'
               : 'var(--dim)';
    const state = bnCorr.status === 'DIVERGE'    ? 'fail'
                : bnCorr.status === 'ALIGNED' || bnCorr.status === 'BN_LEADING' ? 'pass'
                : 'wait';
    setItem('cl-bn-corr', state, `${bnCorr.label} · ${bnCorr.detail}`, col);
  }


  if (s.fii || s.dii) {
    const fNet = s.fii?.net || 0;
    const dNet = s.dii?.net || 0;
    const combined = fNet + dNet;
    const hasBoth = s.fii?.net != null && s.dii?.net != null;
    const isBull = combined > 500;
    const isBear = combined < -500;
    const label = isBull ? 'BUYING ▲' : isBear ? 'SELLING ▼' : 'NEUTRAL';
    const valTxt = 'FII ' + (fNet >= 0 ? '+' : '') + fNet.toFixed(0) + 'Cr · DII ' + (dNet >= 0 ? '+' : '') + dNet.toFixed(0) + 'Cr → ' + label;
    setItem('cl-fii', isBull ? 'pass' : isBear ? 'fail' : 'wait',
      hasBoth ? valTxt : 'FII ' + (fNet >= 0 ? '+' : '') + fNet.toFixed(0) + 'Cr (DII pending)',
      isBull ? 'var(--green)' : isBear ? 'var(--red)' : 'var(--amber)');
    bulletScore.push(isBull ? 1 : isBear ? -1 : 0);
  } else {
    setItem('cl-fii', 'wait', 'Waiting for FII/DII…', 'var(--dim)');
  }

  // 7. Early Momentum
  if (s.earlyMom && s.earlyMom.score != null) {
    const em = s.earlyMom;
    const isBull = em.score >= 3;
    const isBear = em.score <= -3;
    setItem('cl-em', isBull ? 'pass' : isBear ? 'fail' : 'wait',
      'Score ' + (em.score > 0 ? '+' : '') + em.score + '/9 · ' + (em.signal || 'NEUTRAL'),
      isBull ? 'var(--green)' : isBear ? 'var(--red)' : 'var(--amber)');
    bulletScore.push(isBull ? 1 : isBear ? -1 : 0);
  } else {
    setItem('cl-em', 'wait', 'Waiting for first option-chain cycle…', 'var(--dim)');
  }

  // 8. High-Impact Events (server initialises calendarEvents:[] so wait if empty + early poll)
  if (Array.isArray(s.calendarEvents) && (s.calendarEvents.length > 0 || _clCalendarReady)) {
    _clCalendarReady = true;
    // Only check TODAY's events — future events should not block trading
    const nowIST = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
    const todayStr = nowIST.getFullYear() + '-' +
      String(nowIST.getMonth() + 1).padStart(2, '0') + '-' +
      String(nowIST.getDate()).padStart(2, '0');
    const highImpact = s.calendarEvents.filter(e =>
      (e.impact||'').toLowerCase() === 'high' && (e.date||'').slice(0,10) === todayStr
    );
    if (highImpact.length > 0) {
      setItem('cl-events', 'fail',
        highImpact.length + ' HIGH-IMPACT event(s) today — trade with caution ⚠️',
        'var(--amber)');
      bulletScore.push(0);   // 6 Nov: an event day is a caution (shown in the cautions line), not a bearish vote
    } else {
      setItem('cl-events', 'pass',
        'No high-impact events today ✅',
        'var(--green)');
      bulletScore.push(0);   // 6 Nov: no event is not a bullish vote
    }
  } else {
    setItem('cl-events', 'wait', 'Checking economic calendar…', 'var(--dim)');
  }

  // 9. ADX Trend Strength
  if (s.adx && s.adx.adx != null) {
    const adxVal = s.adx.adx;
    const ok = adxVal >= 20;
    const strong = adxVal >= 25;
    const label = adxVal >= 40 ? 'EXPLOSIVE' : adxVal >= 25 ? 'TRENDING' : adxVal >= 20 ? 'WEAK TREND' : 'CHOPPY';
    const diDir = s.adx.diPlus > s.adx.diMinus ? '▲ DI+ dominant' : '▼ DI- dominant';
    setItem('cl-adx', strong ? 'pass' : ok ? 'wait' : 'fail',
      `ADX ${adxVal.toFixed(1)} · ${label} · ${diDir}`,
      strong ? 'var(--green)' : ok ? 'var(--amber)' : 'var(--red)');
    // 4 Nov: ADX measures strength, not direction — a strong ADX on a DOWN trend was counted as a bull vote (Pulse said 'Cautious Bull' with all 3 TFs bearish). Vote with the DI side instead.
    const adxDirUp = s.adx.diPlus > s.adx.diMinus;
    bulletScore.push(strong ? (adxDirUp ? 1 : -1) : adxVal < 20 ? 0 : 0);
  } else {
    setItem('cl-adx', 'wait',
      s.adx === null ? '⏳ Active after 10:15 AM (60 session candles needed)' : 'Waiting for session data…',
      'var(--dim)');
  }

  // 10. MTF Alignment
  if (s.mtf && s.mtf.signal) {
    const mtfSig = s.mtf.signal;
    const aligned = s.mtf.aligned;
    const validTFs = s.mtf.validTFs || 0;
    const isBull = mtfSig === 'BUY CALL';
    const isBear = mtfSig === 'BUY PUT';
    const tfText = validTFs > 0 ? ` (${validTFs}/3 TFs)` : '';
    setItem('cl-mtf', (isBull || isBear) ? (aligned ? 'pass' : 'wait') : 'wait',
      mtfSig + tfText + (aligned ? ' — ALIGNED ✅' : ' — partial'),
      isBull ? 'var(--green)' : isBear ? 'var(--red)' : 'var(--amber)');
    bulletScore.push(isBull && aligned ? 1 : isBear && aligned ? -1 : 0);
  } else {
    setItem('cl-mtf', 'wait', 'Waiting for MTF data…', 'var(--dim)');
  }

  // ── VERDICT ──────────────────────────────────────────
  const scored = bulletScore.filter(v => v !== undefined);
  if (scored.length >= 5) {  // need at least 5 of 10 scored to give verdict
    const bullVotes = scored.filter(v => v > 0).length;
    const bearVotes = scored.filter(v => v < 0).length;
    const total = scored.length;
    const netScore = bullVotes - bearVotes; // range: -10 to +10 now
    const pct = Math.round(((netScore + total) / (2 * total)) * 100);

    const verdEl = document.getElementById('cl-verdict');
    const mainEl = document.getElementById('cl-verd-main');
    const scoreEl = document.getElementById('cl-verd-score');

    // ── Conflict check (expert recommendation) ─────────────────────────────
    // If Global bias and institutional/breadth bias are opposing, downgrade to WAIT
    // regardless of netScore — conflicting macro signals = gambling territory.
    const globalBias = s.global?.bias || s.global?.globalBias || null;
    const conf = s.confidence || 0;
    const instBull = bullVotes > bearVotes;
    const instBear = bearVotes > bullVotes;
    const globalBull = globalBias === 'BULLISH';
    const globalBear = globalBias === 'BEARISH';
    const conflicting = (instBull && globalBear) || (instBear && globalBull);

    let verdict, cls, color;
    if (conflicting && Math.abs(netScore) < 6) {
      // Global and institutional are fighting — force WAIT until one side wins
      verdict = '⚡ CONFLICT — Global vs Institutional · WAIT';
      cls = 'wait'; color = 'var(--amber)';
    } else if (conf < 50 && netScore >= 4) {
      // Score looks bullish but app confidence is low — warn trader
      verdict = '🟡 Pulse mood: BULL (engine WAIT par — engine ka hisaab alag)';   // 13 Oct: was "BULL SIGNAL" — a mood, not a signal
      cls = 'side'; color = 'var(--amber)';
    } else if (conf < 50 && netScore <= -4) {
      verdict = '🟡 Pulse mood: BEAR (engine WAIT par — engine ka hisaab alag)';
      cls = 'side'; color = 'var(--amber)';
    } else if (netScore >= 6) { verdict = `🟢 Strong Bull (${bullVotes}/${total})`;    cls = 'bull'; color = 'var(--green)'; }
    else if (netScore <= -6)   { verdict = `🔴 Strong Bear (${bearVotes}/${total})`;   cls = 'bear'; color = 'var(--red)'; }
    else if (netScore >= 4)    { verdict = `🟢 Bull (${bullVotes}/${total})`;          cls = 'bull'; color = 'var(--green)'; }
    else if (netScore <= -4)   { verdict = `🔴 Bear (${bearVotes}/${total})`;         cls = 'bear'; color = 'var(--red)'; }
    else if (netScore >= 2)    { verdict = `🟡 Cautious Bull (${bullVotes}/${total})`; cls = 'side'; color = 'var(--amber)'; }
    else if (netScore <= -2)   { verdict = `🟡 Cautious Bear (${bearVotes}/${total})`; cls = 'side'; color = 'var(--amber)'; }
    else                       { verdict = `⚪ Wait (${bullVotes}/${total})`;             cls = 'wait'; color = 'var(--dim)'; }

    if (verdEl) { verdEl.className = 'cl-verdict ' + cls; }
    if (mainEl) { mainEl.textContent = verdict; mainEl.style.color = color; }
    if (scoreEl) { scoreEl.textContent = bullVotes + '/' + total; scoreEl.style.color = color; }
    window._clVerdict = { verdict, cls, color, bullVotes, bearVotes, total };
  } else { window._clVerdict = null; }

  _updateCLProgress();
  try { renderPulse(s, bulletScore); } catch (e) { console.warn('[renderPulse] failed:', e.message); }
}

// ─── ATM PCR CONTEXT (6 Nov) — display only ──────────────────────────────────────────────────────────────────────────
// The ATM PCR label (BEARISH < 0.8, BULLISH > 1.3) looks only at the strikes around the money, so in a rally it reads BEARISH just because the
// new ATM strikes already carry call open interest (call writers / resistance) — 6 Nov: ATM PCR 0.42 BEARISH while total PCR rose to 0.98 and Nifty
// rallied. The label itself is unchanged (signals/gates/Murarka use their own numbers); this only adds a short qualifier and a one-line reason
// when the ATM reading disagrees with the full-chain PCR or with the live trend, or when the ATM window was just re-centred.
let _atmTrack = { strike: null, changedAt: null };
function _atmPcrContext(s) {
  const sig = document.getElementById('atm-pcr-sig'), note = document.getElementById('atm-pcr-note');
  if (!sig || !note || s.atmPcr == null) return;
  const base = s.atmPcrSignal || '--', atmBear = s.atmPcr < 0.8, atmBull = s.atmPcr > 1.3;
  const strike = s.atmStrike || (s.nifty > 0 ? Math.round(s.nifty / 50) * 50 : null);
  const now = Date.now();
  if (strike && _atmTrack.strike !== null && strike !== _atmTrack.strike) _atmTrack.changedAt = now;   // only a change SEEN in this session counts
  if (strike) _atmTrack.strike = strike;
  const movedMin = _atmTrack.changedAt ? Math.round((now - _atmTrack.changedAt) / 60000) : null;
  // trend: price vs VWAP (+-0.15%) and the MTF signal must agree
  let trend = 0;
  if (s.vwap > 0 && s.nifty > 0) {
    const d = ((s.nifty - s.vwap) / s.vwap) * 100, m = s.mtf && s.mtf.signal;
    if (d > 0.15 && m === 'BUY CALL') trend = 1; else if (d < -0.15 && m === 'BUY PUT') trend = -1;
  }
  const why = [], tags = [];
  if (s.pcr != null) {
    if (atmBear && s.pcr >= 0.8) { tags.push('narrow'); why.push('poori chain PCR ' + s.pcr.toFixed(2) + ' ' + (s.pcr > 1.3 ? 'bullish' : 'neutral') + ' hai — sirf ATM window bearish'); }
    else if (atmBull && s.pcr <= 1.3) { tags.push('narrow'); why.push('poori chain PCR ' + s.pcr.toFixed(2) + ' ' + (s.pcr < 0.8 ? 'bearish' : 'neutral') + ' hai — sirf ATM window bullish'); }
  }
  if (atmBear && trend === 1) { tags.push('vs rally'); why.push('price upar chal raha hai — rally me naye ATM par call OI zyada hota hai, ye reversal ka signal nahi'); }
  else if (atmBull && trend === -1) { tags.push('vs fall'); why.push('price neeche chal raha hai — girawat me naye ATM par put OI zyada hota hai, ye reversal ka signal nahi'); }
  if (movedMin !== null && movedMin < 15) { tags.push('re-centred'); why.push('ATM ' + strike + ' par ' + (movedMin === 0 ? 'abhi' : movedMin + ' min pehle') + ' shift hua — window naya hai, ratio hil sakta hai'); }
  sig.textContent = base + (tags.length ? ' · ' + tags.join(' · ') : '');
  note.textContent = why.length ? why.join('. ') + '.' : '';
  sig.title = note.title = why.length ? 'Sirf display. Signals, gates ya Murarka par koi asar nahi.' : '';
}

// ─── MARKET PULSE (11 Oct) — one-look summary built from the same data as the old pre-market checklist ───
const _PULSE_TILES = [
  ['cl-global','GLOBAL'], ['cl-gift','NIFTY vs PREV CLOSE'], ['cl-bn','BANK NIFTY'], ['cl-fii','FII + DII'],
  ['cl-pcr','PCR'], ['cl-em','OPTION FLOW'], ['cl-mtf','TREND (MTF)'], ['cl-adx','ADX'],
  ['cl-vix','VIX'], ['cl-events','EVENTS'], ['x-sm','SMART MONEY'], ['x-mom','PRICE MOMENTUM']
];
function _pulseShort(id, s, it) {
  const sg = n => (n >= 0 ? '+' : '') + n;
  switch (id) {
    case 'cl-global': return s.global?.bias || '--';
    case 'cl-gift': { const c = (s.nifty > 0 && s.change != null) ? s.change : s.global?.asia?.giftNifty?.change; return c == null ? '--' : sg(Math.round(c)) + ' pts'; }
    case 'cl-bn': { const l = s.global?.bankNiftyLeadSignal; if (l && l.label) return String(l.label).replace(/_/g, ' '); const c = s.global?.sectors?.bankNifty?.changePct; return c == null ? '--' : sg(c.toFixed(2)) + '%'; }
    case 'cl-fii': { if (!(s.fii && s.fii.net != null) && !(s.dii && s.dii.net != null)) return '--'; const n = (s.fii?.net || 0) + (s.dii?.net || 0); const ist = new Date(Date.now() + 19800000), mn = ist.getUTCHours() * 60 + ist.getUTCMinutes(), dw = ist.getUTCDay();
      return sg(Math.round(n)) + ' Cr' + (dw >= 1 && dw <= 5 && mn >= 555 && mn < 1080 ? ' (pichla din)' : ''); }
    case 'cl-pcr': return s.pcr == null ? '--' : s.pcr.toFixed(2) + (s.pcr > 1.3 ? ' BULL' : s.pcr < 0.8 ? ' BEAR' : ' NEUT');
    case 'cl-em': return s.earlyMom && s.earlyMom.score != null ? sg(s.earlyMom.score) + ' / 9' : '--';
    case 'cl-mtf': return s.mtf && s.mtf.signal ? (s.mtf.signal === 'BUY CALL' ? 'UP' : s.mtf.signal === 'BUY PUT' ? 'DOWN' : 'MIXED') + (s.mtf.aligned ? ' ✓' : '') : '--';
    case 'cl-adx': return s.adx && s.adx.adx != null ? s.adx.adx.toFixed(0) + (s.adx.adx >= 25 ? ' TREND' : s.adx.adx >= 20 ? ' WEAK' : ' CHOP') : '--';
    case 'cl-vix': return s.vix == null ? '--' : s.vix.toFixed(1) + ' ' + (s.vixSignal || (s.vix < 12 ? 'VERY LOW' : s.vix < 15 ? 'LOW' : s.vix < 20 ? 'ELEVATED' : s.vix < 30 ? 'HIGH' : 'EXTREME'));
    case 'cl-events': { const m = /^(\d+) HIGH/.exec(it?.text || ''); return it && it.state !== 'wait' ? (m ? m[1] + ' TODAY' : 'NONE') : '--'; }
  }
  return '--';
}
function renderPulse(s, bulletScore) {
  const grid = document.getElementById('pulse-grid');
  if (!grid) return;
  const items = window._clItems || {};
  const isWaiting = it => !it || /^(Waiting|Checking|⏳)/.test(it.text || '');
  const tiles = _PULSE_TILES.map(([id, label]) => {
    let cls = 'wait', val = '--', full = 'Data abhi aa raha hai…';
    if (id === 'x-sm') {
      const b = s.smartMoney?.bias || '';
      if (b) { cls = b.includes('BULL') ? 'bull' : b.includes('BEAR') ? 'bear' : 'neu'; val = b.replace('STRONGLY_', 'STRONG ').replace('_', ' '); full = 'Institutional bias: ' + (s.smartMoney.label || b); }
    } else if (id === 'x-mom') {
      const m = s.momentum;
      if (m && m.signal && m.signal !== 'NONE' && m.canTrade) { cls = m.signal === 'BREAKDOWN' ? 'bear' : 'bull'; val = m.signal + ' ' + (m.strength || 0) + '/5'; full = 'Price momentum: ' + (m.reason || m.signal); }
      else if (m && m.ready) { cls = 'neu'; val = 'QUIET'; full = 'Price velocity threshold se neeche — koi momentum burst nahi'; }
    } else {
      const it = items[id];
      if (!isWaiting(it)) {
        cls = it.state === 'pass' ? 'bull' : it.state === 'fail' ? 'bear' : 'neu';
        // MTF 'pass' only means "all TFs agree" - the direction decides the colour (aligned DOWN is bearish)
        if (id === 'cl-mtf' && it.state === 'pass') cls = (s.mtf && s.mtf.signal === 'BUY PUT') ? 'bear' : 'bull';
        // 3 Dec: ADX measures strength, not direction. The tally counted CHOP (<20) as a BEAR vote ("Khilaf: adx") while the score gives it 0, and counted a strong ADX as BULL even when DI- led.
        // Same rule as the score: <25 = neutral; >=25 votes with the DI side.
        if (id === 'cl-adx') cls = it.state === 'pass' ? ((s.adx && s.adx.diPlus > s.adx.diMinus) ? 'bull' : 'bear') : 'neu';
        val = _pulseShort(id, s, it); full = it.text;
      }
    }
    return { id, label, cls, val, full };
  });
  window._pulseTiles = tiles;
  grid.innerHTML = tiles.map((t, i) => '<div class="pt ' + t.cls + '" data-i="' + i + '" onclick="pulseTap(' + i + ')"><div class="pt-l">' + t.label + '</div><div class="pt-v">' + t.val + '</div></div>').join('');

  // tally (from the verdict engine's own scores + smart money / momentum tiles)
  // 6 Nov: VIX and EVENTS are context tiles (risk filters), not directions — they stay coloured but are not counted in BULL/NEUTRAL/BEAR
  const _ctx = t => t.id === 'cl-vix' || t.id === 'cl-events';
  const dirTiles = tiles.filter(t => !_ctx(t));
  const bull = dirTiles.filter(t => t.cls === 'bull').length, bear = dirTiles.filter(t => t.cls === 'bear').length;
  const live = dirTiles.filter(t => t.cls !== 'wait').length, neu = live - bull - bear;
  const pct = n => live ? (100 * n / live) : 0;
  const set = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
  const w = (id, v) => { const e = document.getElementById(id); if (e) e.style.width = v + '%'; };
  w('pt-bull', pct(bull)); w('pt-bear', pct(bear)); w('pt-neu', live ? pct(neu) : 100);
  set('pt-bull-n', bull); set('pt-bear-n', bear); set('pt-neu-n', neu);

  // headline
  const V = window._clVerdict;
  const card = document.getElementById('pulse-card');
  const vEl = document.getElementById('pulse-verdict');
  if (vEl) { vEl.textContent = V ? V.verdict : (live ? (bull > bear + 1 ? '🟢 Bullish lean' : bear > bull + 1 ? '🔴 Bearish lean' : '⚪ Mixed') + ' (partial data)' : 'Collecting data…'); vEl.style.color = V ? V.color : 'var(--amber)'; }
  if (card) { card.classList.remove('bull', 'bear'); if (V && V.cls === 'bull') card.classList.add('bull'); else if (V && V.cls === 'bear') card.classList.add('bear'); }
  const _st = document.getElementById('status-txt');
  const closed = !!_st && _st.textContent !== 'LIVE';
  if (closed && vEl) { const base = V ? V.verdict.replace(/ \(engine WAIT par\)/, '').replace(/^⚡ CONFLICT.*/, '⚡ Global vs Institutional conflict') : vEl.textContent; vEl.textContent = '🌙 Market band — ' + base.replace(/^[^A-Za-z]+/, ''); vEl.style.color = 'var(--dim)'; }
  set('pulse-count', closed ? 'MARKET CLOSED' : 'ENGINE: ' + (s.signal || 'WAIT') + ((s.signal && s.signal !== 'WAIT') ? ' · ' + (s.confidence || 0) + '%' : ''));   // 13 Oct: the WAIT % now lives only in the WAIT strip

  // plain-language summary
  const names = cls => { const a = dirTiles.filter(t => t.cls === cls).map(t => t.label.toLowerCase()); return a.length > 4 ? a.length + ' indicators (' + a.slice(0, 3).join(', ') + '…)' : a.join(', '); };
  const parts = [];
  if (live) {
    if (bull) parts.push('<b style="color:var(--green)">Saath:</b> ' + names('bull'));
    if (bear) parts.push('<b style="color:var(--red)">Khilaf:</b> ' + names('bear'));
    if (neu) parts.push('<b style="color:var(--amber)">Neutral:</b> ' + names('neu'));
  }
  const cautions = [];
  if (s.vix != null && s.vix >= 20) cautions.push('VIX ' + s.vix.toFixed(1) + ' high');
  if (s.adx && s.adx.adx != null && s.adx.adx < 20) cautions.push('market choppy (ADX ' + s.adx.adx.toFixed(0) + ')');
  const ev = items['cl-events']; if (ev && ev.state === 'fail') cautions.push('high-impact event aaj');
  // (13 Oct) 'app confidence kam' removed — the WAIT strip under the signal box already says why the engine is waiting
  let sum = parts.join(' &nbsp;·&nbsp; ');
  if (cautions.length) sum += (sum ? '<br>' : '') + '⚠️ <span style="color:var(--amber)">' + cautions.join(' · ') + '</span>';
  const sEl = document.getElementById('pulse-sum'); if (sEl) sEl.innerHTML = sum || 'Waiting for market data…';

  // Entry Quality (only when a signal is live) + price-action event at a level
  const ex = document.getElementById('pulse-extra');
  if (ex) {
    const chips = [];
    const eq = s.entryQuality;
    if (eq && eq.score > 0 && s.signal && s.signal !== 'WAIT') {
      const c = eq.score >= 65 ? 'var(--green)' : eq.score >= 40 ? 'var(--amber)' : 'var(--red)';
      chips.push('<span class="pe-chip" style="color:' + c + ';border-color:' + c + '">ENTRY QUALITY ' + eq.score + '/100 · ' + (eq.grade || '-') + '</span>');
    }
    const pa = s.paSignal;
    if (pa) {
      const L = { SUPPORT_BOUNCE:['🔄 Support se bounce','var(--green)'], SUPPORT_BREAK:['💥 Support toota','var(--red)'], RESISTANCE_REJECT:['🔄 Resistance se rejection','var(--red)'], RESISTANCE_BREAK:['🚀 Resistance breakout','var(--green)'] }[pa.type] || [pa.type,'var(--amber)'];
      chips.push('<span class="pe-chip" style="color:' + L[1] + ';border-color:' + L[1] + '">' + L[0] + (pa.level && pa.level.price ? ' @ ' + pa.level.price : '') + '</span>');
    }
    ex.innerHTML = chips.join(''); ex.style.display = chips.length ? 'flex' : 'none';
  }

  // price vs nearest support / resistance
  const lvl = document.getElementById('pulse-lvl');
  const cur = s.nifty > 0 ? s.nifty : (typeof _lastKnownNifty !== 'undefined' ? _lastKnownNifty : 0);
  const _lsr = liveSR(s, cur);
  const sup = _lsr.sup, res = _lsr.res;
  if (lvl && sup && res && cur > 0 && res.price > sup.price) {
    lvl.style.display = 'block';
    const pos = Math.max(2, Math.min(98, 100 * (cur - sup.price) / (res.price - sup.price)));
    set('pl-sup', sup.price); set('pl-res', res.price);
    const dot = document.getElementById('pl-dot'); if (dot) dot.style.left = pos + '%';
    set('pl-sup-d', (cur - sup.price).toFixed(0) + ' pts niche'); set('pl-res-d', (res.price - cur).toFixed(0) + ' pts upar');
    set('pl-mid', pos < 30 ? 'support ke paas' : pos > 70 ? 'resistance ke paas' : 'beech mein');
  } else if (lvl) lvl.style.display = 'none';
}
// Nearest support/resistance recomputed from the CURRENT price. The server's nearSup/nearRes
// are fixed at the last refresh, so after price crosses a stored level they go stale (a level can
// even sit on the wrong side). Uses the full level list when present; falls back to the stored pair.
// 2 Nov — Week High / Week Low come from a cache refreshed every 10 min, so after a new high (09:53: WH 23305 shown ▼21 below spot 23327)
// they sat below/above the live price. Fold today's live high/low (s.wsHigh / s.wsLow) and the live price in, display only.
function _adjLevels(s, cur) {
  const raw = s && s.srLevels && Array.isArray(s.srLevels.levels) ? s.srLevels.levels : null;
  if (!raw) return null;
  const hi = Math.max(Number(s.wsHigh) || 0, cur > 0 ? Math.round(cur) : 0);
  const lo = Math.min(Number(s.wsLow) > 0 ? Number(s.wsLow) : Infinity, cur > 0 ? Math.round(cur) : Infinity);
  let changed = false;
  const _ist = new Date(Date.now() + 330 * 60000), _dow = _ist.getUTCDay() || 7;
  const _mon = new Date(_ist.getTime() - (_dow - 1) * 86400000);
  const _curMonthKey = _ist.getUTCFullYear() + '-' + String(_ist.getUTCMonth() + 1).padStart(2, '0');
  const _curMonthWeekOk = _mon.getUTCMonth() === _ist.getUTCMonth();
  const out = raw.map(l => {
    if (!l) return l;
    if (l.type === 'WH' && hi > l.price) { changed = true; return Object.assign({}, l, { price: Math.round(hi) }); }
    if (l.type === 'WL' && Number.isFinite(lo) && lo < l.price) { changed = true; return Object.assign({}, l, { price: Math.round(lo) }); }
    // 3 Nov — Monthly High/Low of the CURRENT month were frozen at yesterday's value (showed 23441 with spot 23620). The week range is a valid
    // proxy only while this week started inside the current month, so apply it only then.
    if ((l.type === 'MH' || l.type === 'ML') && _curMonthWeekOk && String(l.label || '').indexOf(_curMonthKey) >= 0) {
      if (l.type === 'MH' && hi > l.price) { changed = true; return Object.assign({}, l, { price: Math.round(hi) }); }
      if (l.type === 'ML' && Number.isFinite(lo) && lo < l.price) { changed = true; return Object.assign({}, l, { price: Math.round(lo) }); }
    }
    return l;
  });
  if (changed) out.sort((a, b) => (b && b.price || 0) - (a && a.price || 0));
  return out;
}
function liveSR(s, cur) {
  const lv = _adjLevels(s, cur);
  if (lv && lv.length && cur > 0) {
    let sup = null, res = null;
    for (const l of lv) {
      if (!l || !(l.price > 0)) continue;
      if (l.price < cur && (!sup || l.price > sup.price)) sup = l;
      else if (l.price > cur && (!res || l.price < res.price)) res = l;
    }
    return { sup, res };
  }
  return { sup: s && s.srLevels ? s.srLevels.nearSup : null, res: s && s.srLevels ? s.srLevels.nearRes : null };
}
function pulseTap(i) {
  const t = (window._pulseTiles || [])[i]; const d = document.getElementById('pulse-detail');
  if (!t || !d) return;
  d.textContent = t.label + ' → ' + t.full;
  document.querySelectorAll('#pulse-grid .pt').forEach(e => e.classList.toggle('sel', Number(e.dataset.i) === i));
}
function resetChecklist() {
  document.querySelectorAll('.cl-item:not([data-auto])').forEach(el => el.classList.remove('checked'));
  _updateCLProgress();
}
// Restore checklist open/closed state from localStorage on load
(function() {
  try {
    const saved = localStorage.getItem('vn_cl_open');
    if (saved === 'true') {
      const body = document.getElementById('checklist-body');
      const arrow = document.getElementById('cl-arrow');
      if (body) body.classList.add('open');
      if (arrow) arrow.style.transform = 'rotate(180deg)';
    }
  } catch(e) {}
})();

// ─── TOOLS ───────────────────────────────────────────────
function autoATM() {
  const nifty = parseFloat(document.getElementById('calc-nifty').value);
  if (!isNaN(nifty)) {
    const atm = Math.round(nifty / 50) * 50;
    document.getElementById('calc-atm').value = atm;
  }
}

function bsPrice(S, K, T, sigma, isCall) {
  if (T <= 0) { const iv = isCall ? Math.max(0, S - K) : Math.max(0, K - S); return iv; }
  const d1 = (Math.log(S/K) + (0.05 + 0.5*sigma*sigma)*T) / (sigma*Math.sqrt(T));
  const d2 = d1 - sigma*Math.sqrt(T);
  const N = x => { const a=0.2316419, t=1/(1+a*Math.abs(x)); const poly=t*(0.319381530+t*(-0.356563782+t*(1.781477937+t*(-1.821255978+t*1.330274429)))); const n=Math.exp(-x*x/2)/Math.sqrt(2*Math.PI); return x>=0?1-n*poly:n*poly; };
  if (isCall) return S*N(d1) - K*Math.exp(-0.05*T)*N(d2);
  return K*Math.exp(-0.05*T)*N(-d2) - S*N(-d1);
}

function calculateAll() {
  const S = parseFloat(document.getElementById('calc-nifty').value);
  const vix = parseFloat(document.getElementById('calc-vix').value);
  const dte = parseFloat(document.getElementById('calc-dte').value);
  if (isNaN(S) || isNaN(vix) || isNaN(dte)) { alert('Please fill Nifty Price and VIX'); return; }
  const atm = Math.round(S / 50) * 50;
  const sigma = vix / 100;
  const T = dte / 365;
  document.getElementById('calc-atm').value = atm;

  const strikes = { itm: atm - 100, atm, otm: atm + 100 };
  const vals = {
    'itm-ce': bsPrice(S, strikes.itm, T, sigma, true).toFixed(2),
    'atm-ce': bsPrice(S, strikes.atm, T, sigma, true).toFixed(2),
    'otm-ce': bsPrice(S, strikes.otm, T, sigma, true).toFixed(2),
    'itm-pe': bsPrice(S, strikes.itm + 200, T, sigma, false).toFixed(2),
    'atm-pe': bsPrice(S, strikes.atm, T, sigma, false).toFixed(2),
    'otm-pe': bsPrice(S, strikes.otm - 200, T, sigma, false).toFixed(2)
  };
  for (const [k,v] of Object.entries(vals)) { const el=document.getElementById('calc-'+k); if(el) el.textContent='₹'+v; }
  document.getElementById('premium-result').style.display = 'grid';

  // Greeks for ATM CE
  const delta = 0.5 + 0.05*(S-atm)/atm;
  const gamma = 0.005;
  const theta = T > 0 ? -(bsPrice(S,atm,T,sigma,true) - bsPrice(S,atm,Math.max(0,T-1/365),sigma,true)) : 0;
  const vega = T > 0 ? bsPrice(S,atm,T,sigma*1.01,true) - bsPrice(S,atm,T,sigma,true) : 0;
  document.getElementById('greek-delta').textContent = delta.toFixed(3);
  document.getElementById('greek-gamma').textContent = gamma.toFixed(4);
  document.getElementById('greek-theta').textContent = '₹' + theta.toFixed(2) + '/day';
  document.getElementById('greek-vega').textContent = '₹' + (vega*100).toFixed(2) + '/1%';
  document.getElementById('greeks-result').style.display = 'grid';
}

function calcTheta() {
  const prem = parseFloat(document.getElementById('th-premium').value);
  const dte = parseFloat(document.getElementById('th-dte').value);
  if (isNaN(prem) || isNaN(dte) || dte <= 0) return;
  const perDay = prem * 0.15 / Math.sqrt(dte);
  const perHour = perDay / 6.25;
  const breakeven = prem * 0.3;
  const exitDte = Math.max(1, dte - 1);
  document.getElementById('th-perday').textContent = '₹' + perDay.toFixed(2);
  document.getElementById('th-perhour').textContent = '₹' + perHour.toFixed(2);
  document.getElementById('th-breakeven').textContent = breakeven.toFixed(0) + ' pts';
  document.getElementById('th-exitby').textContent = exitDte + 'd to exp';
  document.getElementById('theta-result').style.display = 'grid';
  const alertEl = document.getElementById('theta-alert');
  if (dte <= 1) { alertEl.style.display='block'; alertEl.textContent='⚠️ Expiry today/tomorrow — theta decay is extreme!'; alertEl.style.color='var(--red)'; }
  else { alertEl.style.display='none'; }
}

// ── Position Sizing enhancements (8 Aug) ─────────────────────────────────────
// 1. Auto-fill Entry/SL from whatever the live AI Trade Suggestion last
//    returned (window._lastAISuggestion, populated in fetchTradeSuggestion()
//    above) — one click instead of retyping numbers already on screen.
// 2. Grade-adjusted lots — the raw risk-% formula above doesn't know about
//    this app's own confidence-tier sizing (tradeQuality.grade/pct, see
//    server.js combineSignals()/updatePrice()). This applies that same
//    multiplier so the "suggested" number matches what the app itself
//    already recommends sizing down to on a weaker setup.
function calcPositionSize() {
  const cap = parseFloat(document.getElementById('ps-capital').value);
  const riskPct = parseFloat(document.getElementById('ps-risk').value);
  const entry = parseFloat(document.getElementById('ps-entry').value);
  const sl = parseFloat(document.getElementById('ps-sl').value);
  if (isNaN(cap)||isNaN(riskPct)||isNaN(entry)||isNaN(sl)) return;
  const riskAmt = cap * riskPct / 100;
  const riskPerLot = (entry - sl) * LOT_SIZE;
  if (riskPerLot <= 0) return;
  const lots = Math.floor(riskAmt / riskPerLot);
  document.getElementById('ps-lots').textContent = lots + ' Lots';
  document.getElementById('ps-note').textContent = `${lots} × ${LOT_SIZE} = ${lots*LOT_SIZE} units`;
  document.getElementById('ps-riskamt').textContent = '₹' + riskAmt.toFixed(0);
  document.getElementById('ps-maxloss').textContent = '₹' + (lots * riskPerLot).toFixed(0);
  document.getElementById('ps-invested').textContent = '₹' + (lots * entry * LOT_SIZE).toFixed(0);
  document.getElementById('ps-target').textContent = '₹' + (lots * (entry - sl) * LOT_SIZE).toFixed(0);
  document.getElementById('ps-result').style.display = 'block';
  document.getElementById('ps-details').style.display = 'grid';

  // Grade-adjusted lots — uses the live signal's own confidence tier if
  // available (_lastState, populated on every SSE/poll update elsewhere in
  // this file). Hidden entirely when no live grade is known, rather than
  // showing a misleading 100% default.
  const tq = _lastState?.tradeQuality;
  const gradedWrap = document.getElementById('ps-graded-wrap');
  if (tq && tq.grade && tq.grade !== '—' && typeof tq.pct === 'number') {
    const gradedLots = Math.floor(lots * tq.pct / 100);
    document.getElementById('ps-graded-lots').textContent = gradedLots + ' Lots';
    document.getElementById('ps-graded-note').textContent = `Grade ${tq.grade} (${tq.sizeHint}) applied to the ${lots}-lot full-risk figure`;
    gradedWrap.style.display = 'block';
  } else {
    gradedWrap.style.display = 'none';
  }
}

function calcSL() {
  const prem = parseFloat(document.getElementById('sl-premium').value);
  const qty = parseInt(document.getElementById('sl-qty').value) || 1;
  if (isNaN(prem)) return;
  const sl20 = (prem * 0.80).toFixed(2), sl25 = (prem * 0.75).toFixed(2);
  const t1 = (prem + (prem - prem*0.80)).toFixed(2);
  document.getElementById('sl-20').textContent = '₹' + sl20;
  document.getElementById('sl-25').textContent = '₹' + sl25;
  document.getElementById('sl-t1').textContent = '₹' + t1;
  document.getElementById('sl-maxloss').textContent = '₹' + (prem * 0.20 * qty * LOT_SIZE).toFixed(0);
  document.getElementById('sl-pnl').textContent = '₹' + (prem * 0.20 * qty * LOT_SIZE).toFixed(0);
  document.getElementById('sl-invested').textContent = '₹' + (prem * qty * LOT_SIZE).toFixed(0);
  document.getElementById('sl-qty-lbl').textContent = qty + 'lot=' + (qty*LOT_SIZE);
  // VIX-dynamic SL (Murarka strategy: <12→20%, 12-16→25%, 16-20→30%, >20→35%)
  const vix = parseFloat(document.getElementById('sl-vix').value);
  const vixValEl = document.getElementById('sl-vix-val');
  const vixPctEl = document.getElementById('sl-vix-pct');
  if (!isNaN(vix) && vixValEl) {
    let slPct, slLabel;
    if      (vix < 12) { slPct = 0.20; slLabel = 'VIX<12 → 20%'; }
    else if (vix < 16) { slPct = 0.25; slLabel = 'VIX<16 → 25%'; }
    else if (vix < 20) { slPct = 0.30; slLabel = 'VIX<20 → 30%'; }
    else               { slPct = 0.35; slLabel = 'VIX≥20 → 35%'; }
    const dynSL = (prem * (1 - slPct)).toFixed(2);
    const maxLoss = (prem * slPct * qty * LOT_SIZE).toFixed(0);
    vixValEl.textContent = '₹' + dynSL;
    if (vixPctEl) vixPctEl.textContent = slLabel + ' | MaxLoss ₹' + maxLoss;
  } else if (vixValEl) {
    vixValEl.textContent = '--';
    if (vixPctEl) vixPctEl.textContent = 'enter VIX';
  }
}

// ─── SOUND ───────────────────────────────────────────────
function toggleSound() {
  _soundOn = !_soundOn;
  const btn = document.getElementById('sound-btn');
  if (btn) btn.textContent = _soundOn ? '🔔' : '🔕';
  if (_soundOn) {
    // Initialise AudioContext on user gesture (browser autoplay policy)
    if (!_audioCtx) _audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    else if (_audioCtx.state === 'suspended') _audioCtx.resume();
    playAlert('warn');  // confirmation beep
  }
}

// ─── DAY / NIGHT THEME ───────────────────────────────
function applyDaySvgFix(isDay) {
  // ── RSI dial SVGs (3× — 5m, 15m, 1h) ──────────────────────────────────
  document.querySelectorAll('.rsi-dial-svg').forEach(svg => {
    // Track arc background (dark #1a3a5a → light grey)
    svg.querySelectorAll('path[stroke="#1a3a5a"]').forEach(el => {
      el.style.stroke = isDay ? '#c8d8e8' : '';
    });
    // White tick marks → subtle dark
    svg.querySelectorAll('line').forEach(el => {
      const s = el.getAttribute('stroke') || '';
      if (s.includes('255,255,255')) {
        el.style.stroke = isDay ? 'rgba(0,0,0,0.18)' : '';
      }
    });
    // Needle: white line + white hub → dark
    const needleG = svg.querySelector('.rsi-needle');
    if (needleG) {
      const nl = needleG.querySelector('line');
      const circles = needleG.querySelectorAll('circle');
      if (nl) nl.style.stroke = isDay ? '#1a2530' : '';
      if (circles[0]) circles[0].style.fill = isDay ? '#1a2530' : '';
      if (circles[1]) circles[1].style.fill = isDay ? '#f0f4f8' : '';
    }
  });

  // ── A/D Breadth Dial SVG ───────────────────────────────────────────────
  const adSvg = document.querySelector('.ad-dial-svg');
  if (adSvg) {
    // Track arc (dark #1a3a5a → light grey)
    adSvg.querySelectorAll('path[stroke="#1a3a5a"]').forEach(el => {
      el.style.stroke = isDay ? '#c8d8e8' : '';
    });
    // White tick marks → subtle dark
    adSvg.querySelectorAll('line').forEach(el => {
      const s = el.getAttribute('stroke') || '';
      if (s.includes('255,255,255')) {
        el.style.stroke = isDay ? 'rgba(0,0,0,0.2)' : '';
      }
    });
    // Needle group
    const adNeedle = document.getElementById('ad-needle-g');
    if (adNeedle) {
      const nl = adNeedle.querySelector('line');
      const circles = adNeedle.querySelectorAll('circle');
      if (nl) nl.style.stroke = isDay ? '#1a2530' : '';           // white → dark
      if (circles[0]) circles[0].style.fill = isDay ? '#1a2530' : '';  // white hub → dark
      if (circles[1]) circles[1].style.fill = isDay ? '#f0f4f8' : '';  // dark dot → light
    }
  }
}

function toggleDayNight() {
  const isDay = document.documentElement.classList.toggle('vn-day');
  localStorage.setItem('vn_theme', isDay ? 'day' : 'night');
  const btn = document.getElementById('theme-btn');
  if (btn) { btn.textContent = isDay ? '☀️' : '🌙'; btn.title = isDay ? 'Switch to Night' : 'Switch to Day'; }
  applyDaySvgFix(isDay);
}
(function initTheme(){
  const saved = localStorage.getItem('vn_theme');
  if (saved === 'day') {
    document.documentElement.classList.add('vn-day');
    document.addEventListener('DOMContentLoaded', () => {
      const btn = document.getElementById('theme-btn');
      if (btn) { btn.textContent = '☀️'; btn.title = 'Switch to Night'; }
      applyDaySvgFix(true);
    });
  }
})();

// ─── INIT ────────────────────────────────────────────────
loadJournal();
// NOTE: fetchSignal() is NOT called here — startPolling() above (line ~2215) already
// calls it immediately. The duplicate call here caused two simultaneous requests on
// every page load, and on mobile resume, every startPolling() re-entry added another.

// Event delegation for EXIT buttons (uses data-exit-id instead of inline onclick)
document.addEventListener('click', function(e) {
  const btn = e.target.closest('[data-exit-id]');
  if (btn) exitTrade(Number(btn.dataset.exitId), parseFloat(btn.dataset.premium) || null);
});

// ─── ECONOMIC CALENDAR ───────────────────────────────────
function renderCalendarEvents(events) {
  const wrap = document.getElementById('calendar-events-wrap');
  if (!wrap || !events || !events.length) {
    if (wrap) wrap.innerHTML = '<div style="text-align:center;font-size:13px;color:var(--dim);padding:10px;">No major events this week</div>';
    return;
  }
  const ist = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const todayStr = `${ist.getFullYear()}-${String(ist.getMonth()+1).padStart(2,'0')}-${String(ist.getDate()).padStart(2,'0')}`;
  // 12 Oct FIX: events came in server order, so a Dec event could sit above tomorrow's CPI. Sort by date, then time.
  events = [...events].sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')) || String(a.time || '').localeCompare(String(b.time || '')));
  const tmr = new Date(ist); tmr.setDate(tmr.getDate() + 1);
  const tomorrowStr = `${tmr.getFullYear()}-${String(tmr.getMonth()+1).padStart(2,'0')}-${String(tmr.getDate()).padStart(2,'0')}`;
  const grouped = {};
  for (const ev of events) {
    if (!grouped[ev.date]) grouped[ev.date] = [];
    grouped[ev.date].push(ev);
  }
  let html = '';
  for (const [date, evs] of Object.entries(grouped)) {
    const isToday = date === todayStr;
    const d = new Date(date + 'T00:00:00+05:30');
    const label = isToday ? '📍 TODAY' : (date === tomorrowStr ? '⏭️ KAL · ' : '') + d.toLocaleDateString('en-IN', { weekday:'short', day:'numeric', month:'short' });
    html += `<div class="cal-date-sep">${label}</div>`;
    for (const ev of evs) {
      const flag = ev.country === 'IN' ? '🇮🇳' : ev.country === 'US' ? '🇺🇸' : ev.country === 'EU' ? '🇪🇺' : ev.country === 'JP' ? '🇯🇵' : '🌍';
      const countdownStr = isToday && ev.time && ev.time !== '--:--' ? calcCalCountdown(ev.time) : '';
      html += `<div class="cal-event impact-${ev.impact} ${isToday ? 'cal-today' : ''}">
        <span class="cal-impact ${ev.impact}">${ev.impact}</span>
        <span class="cal-country">${flag} ${ev.country}</span>
        <span class="cal-title">${ev.title}</span>
        <span class="cal-time">${ev.time||'--:--'}${countdownStr ? '<br><span style="color:var(--amber);font-size:11px;">' + countdownStr + '</span>' : ''}</span>
      </div>`;
    }
  }
  wrap.innerHTML = html || '<div style="text-align:center;font-size:13px;color:var(--dim);padding:10px;">No major events this week</div>';
}

function calcCalCountdown(timeStr) {
  if (!timeStr || timeStr === '--:--') return '';
  const [h, m] = timeStr.split(':').map(Number);
  const now = new Date();
  const ist = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  // Set target time on the IST date object directly (avoids local-timezone shift)
  const target = new Date(ist);
  target.setHours(h, m, 0, 0);
  const diff = target.getTime() - ist.getTime();
  if (diff < 0) return 'passed';
  const hh = Math.floor(diff / 3600000);
  const mm = Math.floor((diff % 3600000) / 60000);
  return hh > 0 ? `in ${hh}h ${mm}m` : `in ${mm}m`;
}

async function fetchAndRenderCalendar() {
  try {
    const r = await fetch('/api/calendar');
    const data = await r.json();
    if (data && data.length) renderCalendarEvents(data);
  } catch(e) { console.warn('Calendar fetch error:', e.message); }
}

// Fetch calendar on load and refresh every 30 minutes
fetchAndRenderCalendar();
const _calendarTimer = setInterval(fetchAndRenderCalendar, 30 * 60 * 1000);

// ─── GLOBAL TAB: manual refresh + dedicated auto-fetch every 5m ──────────
async function fetchGlobalManual() {
  const btn = document.getElementById('global-refresh-btn');
  const updEl = document.getElementById('global-updated');
  if (btn) { btn.textContent = '…'; btn.disabled = true; }
  if (updEl) updEl.textContent = 'Refreshing…';
  try {
    const r = await fetch('/api/global');
    if (r.ok) {
      const g = await r.json();
      if (_lastState) _lastState.global = g;
      updateGlobalUI(g);
      if (_lastState?.global?.sectors) updateSectorHeatmap(_lastState.global.sectors);
    }
  } catch(e) {
    if (updEl) updEl.textContent = 'Error — retry';
  } finally {
    if (btn) { btn.textContent = '↺'; btn.disabled = false; }
  }
}
// Auto-refresh global data every 5 min when on global tab
setInterval(() => {
  if (document.getElementById('panel-global')?.classList.contains('active')) fetchGlobalManual();
}, 5 * 60 * 1000);

// ── Login overlay logic ───────────────────────────────────────────────────────
(function _initLogin() {
  const overlay = document.getElementById('vn-login');
  if (!overlay) return;

  // Token already saved on this device — skip login (remembered device)
  const saved = localStorage.getItem('vn_token');
  if (saved && saved.length > 3) {
    overlay.classList.add('hide');
    return;
  }

  // New device / cleared storage — show login
  overlay.classList.remove('hide');
  setTimeout(() => document.getElementById('login-pass')?.focus(), 300);
})();

function _doLogin() {
  const input = document.getElementById('login-pass');
  const errEl = document.getElementById('login-err');
  const val   = (input?.value || '').trim();
  if (!val) { _loginError('Enter password'); return; }

  // Verify against server — dedicated auth probe endpoint
  fetch('/api/auth/check', { headers: { 'X-App-Token': val } })
    .then(r => {
      if (r.ok) {
        // Token accepted — save and dismiss
        localStorage.setItem('vn_token', val);
        document.getElementById('vn-login').classList.add('hide');
        errEl.textContent = '';
        // Start polling if not already running
        if (typeof startPolling === 'function') startPolling();
      } else {
        _loginError('Wrong password');
        input.value = '';
        input.focus();
      }
    })
    .catch(() => _loginError('Connection error — retry'));
}

function _loginError(msg) {
  const errEl = document.getElementById('login-err');
  if (!errEl) return;
  errEl.textContent = msg;
  // re-trigger shake animation
  errEl.style.animation = 'none';
  errEl.offsetHeight; // reflow
  errEl.style.animation = '';
}

function _toggleLoginEye() {
  const input = document.getElementById('login-pass');
  if (!input) return;
  input.type = input.type === 'password' ? 'text' : 'password';
}

// Focus password field when overlay is visible
window.addEventListener('load', () => {
  const overlay = document.getElementById('vn-login');
  if (overlay && !overlay.classList.contains('hide')) {
    setTimeout(() => document.getElementById('login-pass')?.focus(), 300);
  }
});


