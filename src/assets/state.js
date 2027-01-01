/* GigTaxKit state income tax engine, tax year 2026. It builds on tax.js: state tax starts from federal AGI.
   California: FTB Tax News, October 2026 (2026 rate schedules, standard deduction, exemption credits);
   1% Behavioral Health Services Tax over $1,000,000 (2026 Form 540-ES instructions). No QBI, tips, overtime or
   senior deduction in California. The credit phase-out (federal AGI over about $250,000 single) is not applied.
   New York: 2026 Form IT-2105-I (State and City rate schedules, standard deduction, dependent exemption, the extra
   computation over $107,650 of New York AGI, City school tax credits, MCTMT); tips subtraction (Tax Law 612, 2026-27 budget,
   Form IT-225 code S-145). City business tax: 2026 Form NYC-202 instructions; credit for it: Form IT-219-I.
   Pennsylvania: 3.07% of wages and net profits with no standard deduction and no loss offset (REV-413I, PA income tax guide);
   Philadelphia 2026 rates: Net Profits Tax 3.735% (resident), BIRT 1.395 mills on receipts and 5.65% on net income,
   with 60% of the BIRT net income part credited against the Net Profits Tax.
   Illinois: 4.95%, exemption $2,925 (none over $250,000 / $500,000 of AGI), $1,000 more at 65 (IDOR answer 851).
   New Jersey: 2026 NJ-1040-ES tables. Starts from business profit, not federal AGI, so half of SE tax is not deducted.
   Georgia: HB 463 (2026): 4.99%, deduction 15,000 / 30,000, $5,000 a dependent, first $1,750 of cash tips.
   North Carolina: 3.99%, G.S. 105-153.5 standard deduction and child deduction table.
   Household credits (New York AGI up to $32,000) and other credits are not applied.
   Year 2027 (o.year, used by the main calculator): New York Tax Law 601 (five lowest rates down 0.1 point),
   North Carolina 3.49% (S.L. 2026-41), Philadelphia NPT 3.73% and BIRT 1.390 mills + 5.60%; New Jersey's 2027 NJ-1040-ES
   tables match 2026. California, Illinois and Georgia keep their 2026 figures until the 2027 ones are published. */
(function (w) {
  "use strict";
  function brackets(x, b) {
    var t = 0;
    for (var i = 0; i < b.length; i++) if (x > b[i][0]) t += (Math.min(x, i + 1 < b.length ? b[i + 1][0] : Infinity) - b[i][0]) * b[i][1];
    return t;
  }
  function rateAt(x, b) { var r = b[0][1]; b.forEach(function (k) { if (x > k[0]) r = k[1]; }); return r; }
  function by(map, s) { return s in map ? map[s] : map.single; }

  /* Each state: function (r, o) -> {ded, taxable, credits, tax, rate, parts}.
     r = GTK.estimate() result, o = its inputs plus deps (dependents). */
  var S = {};

  var CA = {
    std: { single: 5900, mfs: 5900, mfj: 11800, hoh: 11800 }, personal: 158, dependent: 491,
    b: {
      single: [[0, .01], [11456, .02], [27157, .04], [42861, .06], [59498, .08], [75197, .093], [384109, .103], [460927, .113], [768213, .123]],
      mfj: [[0, .01], [22912, .02], [54314, .04], [85722, .06], [118996, .08], [150394, .093], [768218, .103], [921854, .113], [1536426, .123]],
      hoh: [[0, .01], [22927, .02], [54316, .04], [70018, .06], [86654, .08], [102356, .093], [522385, .103], [626864, .113], [1044771, .123]]
    }
  };
  S.CA = function (r, o) {
    var s = o.status, b = by(CA.b, s), ded = CA.std[s], x = Math.max(0, r.agi - ded), before = brackets(x, b);
    var credits = Math.min(before, CA.personal * ((s === "mfj" ? 2 : 1) + (o.over65 || 0)) + CA.dependent * (o.deps || 0));
    var extra = Math.max(0, x - 1e6) * 0.01;
    return { ded: ded, taxable: x, before: before, credits: credits, extra: extra, tax: before - credits + extra, rate: rateAt(x, b) + (x > 1e6 ? 0.01 : 0) };
  };

  var NY = {
    std: { single: 8000, mfs: 8000, mfj: 16050, hoh: 11200 }, dependent: 1000,
    b: {
      single: [[0, .039], [8500, .044], [11700, .0515], [13900, .054], [80650, .059], [215400, .0685], [1077550, .0965], [5e6, .103], [25e6, .109]],
      mfj: [[0, .039], [17150, .044], [23600, .0515], [27900, .054], [161550, .059], [323200, .0685], [2155350, .0965], [5e6, .103], [25e6, .109]],
      hoh: [[0, .039], [12800, .044], [17650, .0515], [20900, .054], [107650, .059], [269300, .0685], [1616450, .0965], [5e6, .103], [25e6, .109]]
    },
    flat: { single: 215400, mfj: 161550, hoh: 269300 },
    city: {
      single: [[0, .03078], [12000, .03762], [25000, .03819], [50000, .03876]],
      mfj: [[0, .03078], [21600, .03762], [45000, .03819], [90000, .03876]],
      hoh: [[0, .03078], [14400, .03762], [30000, .03819], [60000, .03876]]
    }
  };
  /* From 2027 the five lowest State rates are 0.1 point lower; the brackets stay the same. */
  NY.b27 = {};
  Object.keys(NY.b).forEach(function (k) { NY.b27[k] = NY.b[k].map(function (v, i) { return [v[0], i < 5 ? +(v[1] - .001).toFixed(4) : v[1]]; }); });
  /* Over $107,650 of New York AGI the low brackets are taken back step by step, until all income is taxed at the top rate reached. */
  function nyTax(x, agi, s, year) {
    var b = by(year === 2027 ? NY.b27 : NY.b, s), t = brackets(x, b), T = by(NY.flat, s), rate = function (v) { return rateAt(v, b); };
    if (agi <= 107650) return t;
    if (agi > 25e6) return Math.max(t, x * .109);
    if (x <= T) return t + Math.max(0, rate(T) * x - t) * Math.min(1, (agi - 107650) / 50000);
    var lo = b.filter(function (k) { return x > k[0]; }).pop()[0], before = rate(lo), now = rate(x);
    return t + (before * lo - brackets(lo, b)) + (now - before) * lo * Math.min(1, (agi - lo) / 50000);
  }
  /* New York City unincorporated business tax. gross = receipts before expenses, net = Schedule C profit. */
  function ubt(gross, net) {
    if (gross <= 95000 || net <= 0) return 0;
    var t = Math.max(0, net - Math.min(net * .2, 10000) - 5000) * .04;
    return t <= 3400 ? 0 : t >= 5400 ? t : t - t * (5400 - t) / 2000;
  }
  /* o.area: "nyc" = New York City resident, "sub" = the seven suburban MTA counties, else the rest of the state.
     o.gross and o.cityWork (the work is done in the City) are for the City business tax; o.cityWork also sets the MTA zone. */
  /* The MTA tax follows where the work is done (Form IT-2105-I), not where the person lives. For work outside the City,
     the seven suburban counties are assumed only for people who live there. */
  S.NY = function (r, o) {
    var s = o.status, agi = r.agi - r.tipsDed, ded = by(NY.std, s), x = Math.max(0, agi - ded - NY.dependent * (o.deps || 0));
    var st = nyTax(x, agi, s, o.year), city = 0, biz = 0, bizCredit = 0;
    if (o.cityWork) biz = ubt(Math.max(+o.gross || 0, o.profit || 0), o.profit || 0);
    if (o.area === "nyc") {
      var b = by(NY.city, s), first = b[1][0];
      city = brackets(x, b);
      if (agi <= 250000) city -= s === "mfj" ? 125 : 63;
      if (agi <= 500000) city -= Math.min(x, first) * .00171 + Math.max(0, x - first) * .00228;
      city = Math.max(0, city);
      bizCredit = Math.min(city, biz * (x <= 42000 ? 1 : x >= 142000 ? .23 : 1 - .77 * (x - 42000) / 100000));
    }
    var mta = r.nese > 150000 ? r.nese * (o.cityWork ? .006 : o.area === "sub" ? .0034 : 0) : 0;
    return { ded: ded, tips: r.tipsDed, taxable: x, state: st, city: city, biz: biz, bizCredit: bizCredit, mta: mta,
      tax: st + city + biz - bizCredit + mta, rate: rateAt(x, by(o.year === 2027 ? NY.b27 : NY.b, s)) };
  };

  /* rate = Pennsylvania local earned income tax rate, e.g. 0.01. philly = lives and works in Philadelphia (gross is used). */
  S.PA = function (r, o) {
    var profit = Math.max(0, o.profit || 0), next = o.year === 2027, pay = (o.wages || 0) + (o.status === "mfj" ? o.wagesSpouse || 0 : 0);
    /* Tax Forgiveness (Schedule SP): all of the tax up to the limit, then 10 points less for each $250 above it. */
    var limit = (o.status === "mfj" ? 13000 : 6500) + 9500 * (o.deps || 0);
    var forgiven = o.status === "mfs" ? 0 : Math.min(1, Math.max(0, 1 - .1 * Math.ceil((profit + pay - limit) / 250)));
    var before = (profit + pay) * .0307, st = before * (1 - forgiven), local = 0, biz = 0, credit = 0;
    if (o.philly && profit > 0) {
      local = profit * (next ? .0373 : .03735);
      biz = Math.max(o.gross || 0, profit) * (next ? .00139 : .001395) + profit * (next ? .056 : .0565);
      credit = Math.min(local, profit * (next ? .056 : .0565) * .6);
    } else if (!o.philly) local = profit * (o.rate || 0);
    return { taxable: profit + pay, before: before, forgiven: before - st, state: st, local: local, biz: biz, credit: credit, city: local + biz - credit, tax: st + local + biz - credit, rate: .0307 };
  };
  S.IL = function (r, o) {
    var joint = o.status === "mfj", ex = r.agi > (joint ? 5e5 : 25e4) ? 0 : 2925 * ((joint ? 2 : 1) + (o.deps || 0)) + 1000 * (o.over65 || 0);
    var x = Math.max(0, r.agi - ex), before = x * .0495, credits = r.agi > (joint ? 5e5 : 25e4) ? 0 : Math.min(before, (o.ptax || 0) * .05);
    return { ded: ex, taxable: x, before: before, credits: credits, tax: before - credits, rate: .0495 };
  };
  var NJ = {
    single: [[0, .014], [20000, .0175], [35000, .035], [40000, .05525], [75000, .0637], [500000, .0897], [1e6, .1075]],
    mfj: [[0, .014], [20000, .0175], [50000, .0245], [70000, .035], [80000, .05525], [150000, .0637], [500000, .0897], [1e6, .1075]]
  };
  NJ.hoh = NJ.mfj;
  /* o.otherDeductions = self-employed health insurance and solo 401(k), which New Jersey also allows. */
  S.NJ = function (r, o) {
    var s = o.status, joint = s === "mfj", b = by(NJ, s), gross = Math.max(0, o.profit || 0) + (o.wages || 0) + (joint ? o.wagesSpouse || 0 : 0);
    var adj = Math.max(0, o.otherDeductions || 0), ex = 1000 * ((joint ? 2 : 1) + (o.over65 || 0)) + 1500 * (o.deps || 0), x = Math.max(0, gross - adj - ex);
    if (gross <= (joint || s === "hoh" ? 20000 : 10000)) return { gross: gross, adj: adj, ded: ex, taxable: 0, tax: 0, rate: 0, under: true };
    return { gross: gross, adj: adj, ded: ex, taxable: x, tax: brackets(x, b), rate: rateAt(x, b) };
  };
  S.GA = function (r, o) {
    var tips = Math.max(0, Math.min(1750, o.tips || 0, o.profit || 0)), ded = o.status === "mfj" ? 30000 : 15000, dep = 5000 * (o.deps || 0);
    var x = Math.max(0, r.agi - tips - ded - dep);
    return { tips: tips, ded: ded, dep: dep, taxable: x, tax: x * .0499, rate: .0499 };
  };
  S.NC = function (r, o) {
    var s = o.status, ded = by({ single: 12750, mfj: 25500, hoh: 19125 }, s);
    var step = by({ single: 1e4, mfj: 2e4, hoh: 15e3 }, s), n = Math.max(0, Math.ceil(r.agi / step) - 2);  /* $500 less a child per step of AGI */
    var child = Math.max(0, 3000 - 500 * n) * (o.deps || 0), x = Math.max(0, r.agi - ded - child), rate = o.year === 2027 ? .0349 : .0399;
    return { ded: ded, child: child, taxable: x, tax: x * rate, rate: rate };
  };

  /* State tax for the whole return, and the part caused by the 1099 profit. */
  function state(code, o) {
    o = Object.assign({ status: "single", year: 2026 }, o);
    var side = w.GTK.taxOnSideIncome(o), no = Object.assign({}, o, { profit: 0, otherDeductions: Math.max(0, (o.otherDeductions || 0) - (o.qbiAdj || 0)) });
    var a = S[code](side.withP, o), b = S[code](side.noP, no);
    a.fed = side.withP; a.fedExtra = side.extra; a.extra1099 = a.tax - b.tax;
    return a;
  }
  /* The calculator inputs that every state page shares. */
  function read() {
    var G = w.GTK;
    return Object.assign({ year: 2026, status: G.val("status"), profit: Math.max(0, G.num("profit")), wages: G.num("wages"),
      wagesSpouse: G.spouse(), deps: Math.max(0, Math.round(G.num("deps"))) }, G.extras());
  }
  function rows(id, list) {
    document.getElementById(id).innerHTML = list.filter(Boolean).map(function (x) {
      return "<tr" + (x[2] ? ' class="total"' : "") + "><td>" + x[0] + '</td><td class="n">' + (typeof x[1] === "string" ? x[1] : w.GTK.fmt(x[1])) + "</td></tr>"; }).join("");
  }
  w.GTS = { S: S, state: state, read: read, rows: rows, brackets: brackets, nyTax: nyTax, ubt: ubt };
})(window);
