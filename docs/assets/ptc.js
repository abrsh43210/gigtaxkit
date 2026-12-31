/* Premium tax credit (Form 8962) for 2026 and 2027. Loaded only on the premium tax credit page.
   Applicable percentages: 2026 Rev. Proc. 2025-25 (Table 2 of the draft 2026 Form 8962 instructions), 2027 Rev. Proc. 2026-26 sec. 3.01.
   Poverty lines are the ones in force before the year starts: 2025 guidelines for 2026 (Form 8962 instructions, Tables 1-1 to 1-3),
   2026 guidelines for 2027 (91 FR, January 15, 2026).
   After 2025 there is no credit above 400% of the poverty line and no cap on what has to be paid back.
   Update each year: PCT when the IRS posts it (about July) and FPL when HHS posts it (January). */
(function (w) {
  "use strict";
  var G = w.GTK;
  /* FPL: [one person, each extra person]. PCT: [from % of the poverty line, percentage at the start, percentage at the end], in hundredths of a percent. */
  var DATA = {
    2026: { fpl: { us: [15650, 5500], ak: [19550, 6880], hi: [17990, 6330] },
      pct: [[133, 314, 419, 150], [150, 419, 660, 200], [200, 660, 844, 250], [250, 844, 996, 300], [300, 996, 996, 401]], low: 210, sepMax: 72000 },
    2027: { fpl: { us: [15960, 5680], ak: [19950, 7100], hi: [18360, 6530] },
      pct: [[133, 323, 430, 150], [150, 430, 678, 200], [200, 678, 866, 250], [250, 866, 1022, 300], [300, 1022, 1022, 401]], low: 215, sepMax: 75000 }
  };
  function poverty(year, region, size) {
    var f = (DATA[year] || DATA[2026]).fpl[region || "us"];
    return f[0] + f[1] * (Math.max(1, Math.round(+size || 1)) - 1);
  }
  /* Share of income a household is expected to pay, for a whole percent of the poverty line. Four decimals, like the IRS table. */
  function figure(year, pct) {
    var d = DATA[year] || DATA[2026], p = d.pct;
    if (pct < 133) return d.low / 10000;
    for (var i = 0; i < p.length; i++) if (pct < p[i][3]) {
      var span = p[i][3] - p[i][0];
      return Math.floor(((p[i][1] * span + (p[i][2] - p[i][1]) * (pct - p[i][0])) * 2 + span) / (2 * span)) / 10000;
    }
    return null;
  }
  /* o: {year, region, size, income (household income), prem, bench, adv (Form 1095-A line 33, columns A, B, C), months, status} */
  function credit(o) {
    var line = poverty(o.year, o.region, o.size), inc = Math.max(0, Math.round(o.income)), m = Math.min(12, Math.max(1, Math.round(+o.months || 12)));
    var r = { line: line, limit: line * 4, income: inc, pct: inc > line * 4 ? 401 : Math.floor(inc * 100 / line), credit: 0, share: null, why: "ok" };
    if (o.status === "mfs") { r.why = "mfs"; return r; }
    if (r.pct > 400) { r.why = "over"; return r; }
    if (r.pct < 100 && !(o.adv > 0)) { r.why = "low"; return r; }
    r.figure = figure(o.year, r.pct);
    var year = Math.round(inc * r.figure);
    r.share = m === 12 ? year : Math.round(year / 12) * m;
    r.credit = Math.min(o.prem, Math.max(0, o.bench - r.share));
    if (r.credit <= 0) r.why = "share";
    return r;
  }
  /* The return without the health insurance deduction. A business loss comes off wages, then the spouse's wages, then other income. */
  function base(o, less, qbiLess) {
    var profit = +o.profit || 0, loss = Math.max(0, -profit), own = Math.max(0, +o.wages || 0), sp = o.status === "mfj" ? Math.max(0, +o.wagesSpouse || 0) : 0, ot = Math.max(0, +o.otherIncome || 0);
    var a = Math.min(own, loss), b = Math.min(sp, loss - a), c = Math.min(ot, loss - a - b);
    return G.estimate({ year: o.year, status: o.status, profit: Math.max(0, profit), wages: own - a, wagesSpouse: sp - b, otherIncome: ot - c, otherDeductions: less, qbiAdj: qbiLess });
  }
  /* Whole return. The credit depends on income, and the self-employed health insurance deduction (premiums minus the credit) changes income.
     Rev. Proc. 2014-41 gives two ways to settle it: repeat until both stop moving, or stop after one more round (the simplified method).
     This finds the point where both stop moving, and uses the simplified method when there is no such point.
     Extra inputs: retire (SEP or solo 401(k)), deduct (true if the premiums qualify for the deduction). */
  function ptcReturn(o) {
    var retire = Math.max(0, +o.retire || 0), prem = Math.max(0, +o.prem || 0);
    var room = o.deduct ? Math.max(0, (+o.profit || 0) - base(o, 0, 0).halfSE - retire) : 0;
    function at(ded) { var e = base(o, retire + ded, retire + ded), c = credit(Object.assign({}, o, { income: e.agi })); return { e: e, c: c, ded: ded }; }
    function dedFor(cr) { return Math.min(room, Math.max(0, prem - cr)); }
    /* Look for a credit that agrees with the income it produces. Within one whole percent of the poverty line the sum is a straight
       line, so it can be solved directly. That finds answers that repeating the two sums can jump over. The form rounds to whole
       dollars, so $1 of difference is fine. If several answers agree, the cheapest one counts. */
    var top = base(o, retire, retire).agi, line = poverty(o.year, o.region, o.size), bench = +o.bench || 0, best = null, seen = {};
    var part = Math.min(12, Math.max(1, Math.round(+o.months || 12))) / 12;
    var wide = part === 1 ? 2 : 8;  /* part-year sums use a rounded month, so they can be a few dollars off the line */
    function test(p) {
      p = Math.max(0, Math.round(p)); if (seen[p]) return; seen[p] = 1;
      var ded = dedFor(p), c = credit(Object.assign({}, o, { income: Math.max(0, top - ded) }));
      if (Math.abs(c.credit - p) > 1.01) return;
      var x = at(dedFor(c.credit));
      if (Math.abs(x.c.credit - c.credit) > 1.01) return;
      if (!best || x.e.total - x.c.credit < best.e.total - best.c.credit - 1) best = x;
    }
    test(0); test(Math.min(prem, bench)); test(credit(Object.assign({}, o, { income: Math.max(0, top - room) })).credit);
    var lo = Math.floor(Math.max(0, top - Math.min(room, prem)) * 100 / line), hi = Math.min(400, Math.floor(top * 100 / line)), last = null;
    for (var k = lo; k <= hi; k++) {
      var g = figure(o.year, k) * part; if (g === last) continue; last = g;
      var p0 = (bench - g * (top - prem)) / (1 + g);
      for (var q = -wide; q <= wide; q++) test(p0 + q);
    }
    var first = at(dedFor(0)), done = !!best, x = best || at(dedFor(first.c.credit));
    /* edge: the full deduction puts income under the limit, but the smaller deduction left after the credit puts it over again. */
    x.edge = !done && x.c.why === "over"; x.settled = done;
    x.adv = Math.max(0, +o.adv || 0); x.net = x.c.credit - x.adv; x.cost = x.e.total - x.net;
    return x;
  }
  /* Over the limit: the smallest extra SEP IRA contribution (in $100 steps) that brings a credit back, or null. */
  function sepFix(o) {
    var now = ptcReturn(o); if (now.c.why !== "over" || !(o.bench > 0)) return null;
    var retire = Math.max(0, +o.retire || 0), d = DATA[o.year] || DATA[2026];
    var max = Math.min(d.sepMax, Math.max(0, ((+o.profit || 0) - base(o, 0, 0).halfSE) * 0.2)) - retire;
    for (var c = 100; c <= max; c += 100) {
      var t = ptcReturn(Object.assign({}, o, { retire: retire + c }));
      if (t.c.why === "share") return null;
      if (t.c.credit > 0) return { add: c, saves: now.cost - t.cost, after: t };
    }
    return null;
  }
  G.PTC = DATA; G.poverty = poverty; G.ptcFigure = figure; G.ptc = credit; G.ptcReturn = ptcReturn; G.sepFix = sepFix;
})(window);
