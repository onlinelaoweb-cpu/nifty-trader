/* "Mera Trade" helper — pure maths on the owner's day-by-day net P&L (19 Dec 2026). Display only.
 * Input: [[ 'YYYY-MM-DD', netRupees ], ...] (any order). Output: drawdown, win/loss size, streaks, "day after" behaviour.
 * No network, no DOM, no storage: the numbers never leave the browser and nothing here touches a signal, gate or trade. */
(function (root) {
  'use strict';
  var THIN = 8;
  function r1(v) { return Math.round(v * 10) / 10; }
  function sum(a) { return a.reduce(function (x, y) { return x + y; }, 0); }
  function pctile(sorted, p) { if (!sorted.length) return null; var i = (sorted.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo); }
  function nextDay(days, pred) {
    var n = 0, w = 0, tot = 0;
    for (var i = 0; i < days.length - 1; i++) if (pred(days[i][1])) { n++; var v = days[i + 1][1]; tot += v; if (v > 0) w++; }
    return { n: n, winPct: n ? Math.round(w / n * 100) : null, avg: n ? Math.round(tot / n) : null, thin: n < THIN };
  }

  function analyze(input) {
    var days = (Array.isArray(input) ? input : []).filter(function (x) { return x && typeof x[0] === 'string' && isFinite(Number(x[1])); })
      .map(function (x) { return [x[0], Number(x[1])]; }).sort(function (a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; });
    if (days.length < 5) return null;

    // drawdown: distance below the highest cumulative P&L so far (the start of the period counts as 0, index -1)
    var cum = 0, peak = 0, peakI = -1, inDD = false, series = [], runC = [], maxDD = { value: 0, peakDate: null, troughDate: null, recoverDate: null, days: 0, _p: -1, _t: -1 };
    var longest = { days: 0, from: null, to: null, recovered: true };
    var dateAt = function (i) { return i < 0 ? null : days[i][0]; };
    days.forEach(function (x, i) {
      cum += x[1]; runC.push(cum);
      if (cum >= peak) {
        if (inDD && i - peakI > longest.days) longest = { days: i - peakI, from: dateAt(peakI), to: x[0], recovered: true };
        peak = cum; peakI = i; inDD = false;
      } else inDD = true;
      series.push([x[0], Math.round(cum - peak), Math.round(cum)]);
      if (cum - peak < maxDD.value) maxDD = { value: Math.round(cum - peak), peakDate: dateAt(peakI), troughDate: x[0], recoverDate: null, days: 0, _p: peakI, _t: i };
    });
    var cur = series[series.length - 1][1];
    var sincePeak = cur === 0 ? 0 : days.length - 1 - peakI;
    if (inDD && days.length - 1 - peakI > longest.days) longest = { days: days.length - 1 - peakI, from: dateAt(peakI), to: days[days.length - 1][0], recovered: false };
    if (maxDD.value < 0) {   // did / when did the deepest drawdown get back to its old peak?
      var peakVal = maxDD._p < 0 ? 0 : runC[maxDD._p];
      for (var j = maxDD._t + 1; j < days.length; j++) if (runC[j] >= peakVal) { maxDD.recoverDate = days[j][0]; maxDD.days = j - maxDD._p; break; }
      if (!maxDD.recoverDate) maxDD.days = days.length - 1 - maxDD._p;
    }
    delete maxDD._p; delete maxDD._t;

    // win / loss size
    var winsA = days.filter(function (x) { return x[1] > 0; }).map(function (x) { return x[1]; }), lossA = days.filter(function (x) { return x[1] < 0; }).map(function (x) { return -x[1]; });
    var avgWin = winsA.length ? sum(winsA) / winsA.length : null, avgLoss = lossA.length ? sum(lossA) / lossA.length : null;
    var winPct = r1(winsA.length / days.length * 100);
    var breakEven = avgWin !== null && avgLoss !== null ? r1(avgLoss / (avgWin + avgLoss) * 100) : null;
    var size = { n: days.length, wins: winsA.length, losses: lossA.length, winPct: winPct, avgWin: avgWin === null ? null : Math.round(avgWin), avgLoss: avgLoss === null ? null : Math.round(avgLoss),
      payoff: avgWin !== null && avgLoss ? r1(avgWin / avgLoss) : null, breakEvenWinPct: breakEven, expectancy: Math.round(sum(days.map(function (x) { return x[1]; })) / days.length),
      above: breakEven === null ? null : winPct > breakEven };

    // streaks (by trading day; a flat day breaks a streak)
    var bestW = 0, bestL = 0, w = 0, l = 0;
    days.forEach(function (x) { if (x[1] > 0) { w++; l = 0; } else if (x[1] < 0) { l++; w = 0; } else { w = 0; l = 0; } if (w > bestW) bestW = w; if (l > bestL) bestL = l; });
    var last = days[days.length - 1][1], cl = 0, ctype = last > 0 ? 'jeet' : last < 0 ? 'haar' : 'flat';
    for (var k = days.length - 1; k >= 0 && (ctype === 'jeet' ? days[k][1] > 0 : ctype === 'haar' ? days[k][1] < 0 : days[k][1] === 0); k--) cl++;

    // the day after: after any win, after any loss, after a BIG win (top quarter of winning days, needs 4+ such days)
    var sortedWins = winsA.slice().sort(function (a, b) { return a - b; }), bigT = sortedWins.length >= 8 ? pctile(sortedWins, 0.75) : null;
    var bigN = bigT === null ? 0 : winsA.filter(function (v) { return v >= bigT; }).length;
    var after = { win: nextDay(days, function (v) { return v > 0; }), loss: nextDay(days, function (v) { return v < 0; }),
      bigWin: bigT !== null && bigN >= 4 ? Object.assign({ threshold: Math.round(bigT) }, nextDay(days, function (v) { return v >= bigT; })) : null };

    return { n: days.length, series: series, current: { dd: cur, sincePeakDays: sincePeak, atPeak: cur === 0 }, maxDD: maxDD, longestUnderwater: longest, size: size,
      streaks: { longestWin: bestW, longestLoss: bestL, current: { type: ctype, len: cl } }, after: after };
  }

  var api = { analyze: analyze, THIN: THIN };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MyTradeStats = api;
})(typeof window !== 'undefined' ? window : this);
