/* GigTaxKit state income tax engine, tax year 2026. It builds on tax.js: state tax starts from federal AGI.
   California: FTB Tax News, October 2026 (2026 rate schedules, standard deduction, exemption credits);
   1% Behavioral Health Services Tax over $1,000,000 (2026 Form 540-ES instructions). No QBI, tips, overtime or
   senior deduction in California. The credit phase-out (federal AGI over about $250,000 single) is not applied. */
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

  /* State tax for the whole return, and the part caused by the 1099 profit. */
  function state(code, o) {
    o = Object.assign({ status: "single", year: 2026 }, o);
    var side = w.GTK.taxOnSideIncome(o), no = Object.assign({}, o, { profit: 0 });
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
  w.GTS = { S: S, state: state, read: read, rows: rows, brackets: brackets };
})(window);
