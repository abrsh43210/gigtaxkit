/* GigTaxKit federal tax engine. Tax year 2026 figures.
   Sources: IRS Rev. Proc. 2025-32 via Tax Foundation (brackets, standard deduction, QBI thresholds),
   SSA (2026 wage base $184,500), IRS Topic 554 / Schedule SE (92.35%, 12.4% + 2.9%),
   IRS Topic 560 (Additional Medicare Tax thresholds, not indexed). */
(function (w) {
  "use strict";
  var Y2026 = {
    year: 2026,
    brackets: {
      single: [[0, .10], [12400, .12], [50400, .22], [105700, .24], [201775, .32], [256225, .35], [640600, .37]],
      mfj:    [[0, .10], [24800, .12], [100800, .22], [211400, .24], [403550, .32], [512450, .35], [768700, .37]],
      hoh:    [[0, .10], [17700, .12], [67450, .22], [105700, .24], [201750, .32], [256200, .35], [640600, .37]],
      mfs:    [[0, .10], [12400, .12], [50400, .22], [105700, .24], [201775, .32], [256225, .35], [384350, .37]]
    },
    stdDed: { single: 16100, mfj: 32200, hoh: 24150, mfs: 16100 },
    ssWageBase: 184500,
    addlMedicare: { single: 200000, hoh: 200000, mfj: 250000, mfs: 125000 },
    qbi: { start: { single: 201775, hoh: 201775, mfs: 201775, mfj: 403500 },
           range: { single: 75000, hoh: 75000, mfs: 75000, mfj: 150000 } },
    mileage: 0.725
  };

  function bracketTax(taxable, status, Y) {
    var b = (Y || Y2026).brackets[status], tax = 0;
    for (var i = 0; i < b.length; i++) {
      var lo = b[i][0], hi = i + 1 < b.length ? b[i + 1][0] : Infinity;
      if (taxable > lo) tax += (Math.min(taxable, hi) - lo) * b[i][1];
    }
    return tax;
  }
  function marginalRate(taxable, status, Y) {
    var b = (Y || Y2026).brackets[status], r = b[0][1];
    for (var i = 0; i < b.length; i++) if (taxable > b[i][0]) r = b[i][1];
    return r;
  }

  /* opts: {status, profit (Schedule C net), wages (W-2 box 1), withholding, otherDeductions (above the line), itemized} */
  function estimate(o) {
    var Y = Y2026, s = o.status || "single";
    var profit = Math.max(0, +o.profit || 0), wages = Math.max(0, +o.wages || 0);
    var nese = profit * 0.9235;
    if (nese < 400) nese = 0;
    var ssRoom = Math.max(0, Y.ssWageBase - wages);
    var seSS = Math.min(nese, ssRoom) * 0.124;
    var seMed = nese * 0.029;
    var seTax = seSS + seMed;
    var addlRoom = Math.max(0, Y.addlMedicare[s] - wages);
    var addlMed = Math.max(0, nese - addlRoom) * 0.009;
    var halfSE = seTax / 2;
    var adj = Math.max(0, +o.otherDeductions || 0);
    var agi = Math.max(0, wages + profit - halfSE - adj);
    var ded = Math.max(Y.stdDed[s], +o.itemized || 0);
    var preQbi = Math.max(0, agi - ded);
    var qbiBase = Math.max(0, profit - halfSE);
    var qbi = Math.min(qbiBase * 0.2, preQbi * 0.2);
    var phase = 0, st = Y.qbi.start[s], rg = Y.qbi.range[s];
    if (preQbi > st) phase = Math.min(1, (preQbi - st) / rg);
    qbi = qbi * (1 - phase);
    var taxable = Math.max(0, preQbi - qbi);
    var incomeTax = bracketTax(taxable, s, Y);
    var total = incomeTax + seTax + addlMed;
    return {
      nese: nese, seSS: seSS, seMed: seMed, seTax: seTax, addlMed: addlMed, halfSE: halfSE,
      agi: agi, deduction: ded, qbi: qbi, qbiPhase: phase, taxable: taxable, incomeTax: incomeTax,
      total: total, withholding: Math.max(0, +o.withholding || 0),
      balance: total - Math.max(0, +o.withholding || 0),
      marginal: marginalRate(taxable, s, Y)
    };
  }

  /* Extra federal tax caused by the 1099 profit (vs. same return with zero profit). */
  function taxOnSideIncome(o) {
    var withP = estimate(o), noP = estimate(Object.assign({}, o, { profit: 0 }));
    return { extra: withP.total - noP.total, withP: withP, noP: noP };
  }

  function fmt(n, dp) {
    if (!isFinite(n)) return "-";
    var neg = n < 0; n = Math.abs(n);
    var s = n.toLocaleString("en-US", { minimumFractionDigits: dp || 0, maximumFractionDigits: dp || 0 });
    return (neg ? "-$" : "$") + s;
  }
  function pct(n, dp) { return isFinite(n) ? (n * 100).toFixed(dp == null ? 1 : dp) + "%" : "-"; }
  function num(id) {
    var el = document.getElementById(id); if (!el) return 0;
    var v = parseFloat(String(el.value).replace(/[$,\s]/g, ""));
    return isFinite(v) ? v : 0;
  }
  function val(id) { var el = document.getElementById(id); return el ? el.value : ""; }

  /* Keep inputs in the URL so results can be bookmarked and shared. */
  function syncUrl(ids) {
    var p = new URLSearchParams();
    ids.forEach(function (id) { var el = document.getElementById(id); if (!el) return;
      var v = el.type === "checkbox" ? (el.checked ? "1" : "") : el.value; if (v !== "") p.set(id, v); });
    try { history.replaceState(null, "", location.pathname + (p.toString() ? "?" + p : "")); } catch (e) {}
  }
  function loadUrl(ids) {
    var p = new URLSearchParams(location.search), any = false;
    ids.forEach(function (id) { var el = document.getElementById(id); if (!el || !p.has(id)) return;
      any = true; if (el.type === "checkbox") el.checked = p.get(id) === "1"; else el.value = p.get(id); });
    return any;
  }
  function toolbar() {
    var r = document.querySelector(".tool .results"); if (!r || r.querySelector(".toolbar")) return;
    var t = document.createElement("div"); t.className = "toolbar";
    t.innerHTML = '<button type="button" class="btn-ghost" data-a="copy">Copy link to these results</button><button type="button" class="btn-ghost" data-a="print">Print</button>';
    t.addEventListener("click", function (e) {
      var a = e.target.getAttribute("data-a"); if (!a) return;
      if (a === "print") { try { window.print(); } catch (x) {} return; }
      var done = function () { e.target.textContent = "Link copied"; setTimeout(function () { e.target.textContent = "Copy link to these results"; }, 2000); };
      if (navigator.clipboard) navigator.clipboard.writeText(location.href).then(done, function () {}); });
    r.appendChild(t);
  }
  function wire(ids, run) {
    toolbar();
    loadUrl(ids);
    ids.forEach(function (id) { var el = document.getElementById(id); if (el) el.addEventListener("input", function () { run(); syncUrl(ids); }); });
    run();
  }

  w.GTK = { Y: Y2026, estimate: estimate, taxOnSideIncome: taxOnSideIncome, bracketTax: bracketTax,
            marginalRate: marginalRate, fmt: fmt, pct: pct, num: num, val: val, wire: wire };
})(window);
