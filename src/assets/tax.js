/* GigTaxKit federal tax engine. Tax years 2026 and 2027.
   2027: IRS Rev. Proc. 2026-35 (brackets, standard deduction, QBI thresholds), SSA (2027 wage base $192,300).
   2026 mileage: 72.5c for miles driven Jan 1 - Jun 30 (IR-2025-128) and 76c from Jul 1 - Dec 31 (IR-2026-29).
   The 2027 mileage rate is not out yet (IRS usually announces it in December), so 2027 uses the latest rate (76c) until then.
   Sources: IRS Rev. Proc. 2025-32 via Tax Foundation (brackets, standard deduction, QBI thresholds),
   SSA (2026 wage base $184,500), IRS Topic 554 / Schedule SE (92.35%, 12.4% + 2.9%),
   IRS Topic 560 (Additional Medicare Tax thresholds, not indexed),
   IRS "No tax on tips" guidance (qualified tips deduction, 2025-2028).
   Overtime deduction (2025-2028): IRS FS-2026-13 and "What to know about the No Tax on Overtime deduction".
   Senior and car loan interest deductions (2025-2028): IRS "Tax deductions for working Americans and seniors",
   IRS Tax Tip 2026-79, final regulations T.D. 10054 (Sept. 2026).
   Phase-out steps follow the 2026 Schedule 1-A: tips and overtime lose $100 per full $1,000 of MAGI over the start
   (rounded down), car loan interest loses $200 per $1,000 or part of $1,000 (rounded up), seniors lose 6% of the excess.
   Additional standard deduction for age 65+: Rev. Proc. 2025-32 (2026) and Rev. Proc. 2026-35 (2027).
   Long-term care premium limits (section 213(d)(10)): Rev. Proc. 2025-32 sec. 4.27 (2026), Rev. Proc. 2026-35 sec. 3.29 (2027).
   QBI (section 199A): the phase-in cut applies to the 20% of QBI first, then the 20%-of-taxable-income cap.
   Minimum deduction for active QBI (199A(i)): $400 on $1,000+ (2026), $415 on $1,030+ (2027, Rev. Proc. 2026-35).
   Deducted tips are not QBI (199A(c)(4)(D)).
   Business losses: a loss lowers wages and other income, up to a yearly limit (section 461(l)): 2026 $256,000, joint $512,000
   (Rev. Proc. 2025-32 sec. 4.31); 2027 $264,000, joint $528,000 (Rev. Proc. 2026-35 sec. 3.33). */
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
    qbi: { start: { single: 201750, hoh: 201750, mfs: 201775, mfj: 403500 },
           range: { single: 75000, hoh: 75000, mfs: 75000, mfj: 150000 }, min: 400, minIncome: 1000 },
    /* Two rates in 2026: mileage for Jan-Jun, mileageLate for Jul-Dec. */
    mileage: 0.725, mileageLate: 0.76, mileageFinal: true,
    /* Qualified tips deduction: up to $25,000 per return, cut by $100 per $1,000 of MAGI over the limit.
       Not allowed for married filing separately. Lowers income tax only, not SE tax. */
    tips: { cap: 25000, phaseStart: { single: 150000, hoh: 150000, mfs: 150000, mfj: 300000 } },
    /* Qualified overtime deduction: only the FLSA overtime premium (the "half" of time-and-a-half).
       Up to $12,500 ($25,000 joint), cut by $100 per $1,000 of MAGI over the start. Not for married filing separately.
       Lowers income tax only, not Social Security or Medicare. Tax years 2025-2028; not adjusted for inflation. */
    overtime: { cap: { single: 12500, hoh: 12500, mfs: 0, mfj: 25000 }, phaseStart: { single: 150000, hoh: 150000, mfs: 150000, mfj: 300000 } },
    /* Extra deduction for each person 65 or older: $6,000, cut by 6% of MAGI over the start. Not for married filing separately. */
    senior: { amt: 6000, rate: 0.06, phaseStart: { single: 75000, hoh: 75000, mfs: 75000, mfj: 150000 } },
    /* Car loan interest (new US-assembled vehicle, loan after 2024): up to $10,000, cut by $200 per $1,000 (or part) of MAGI over the start. */
    carLoan: { cap: 10000, phaseStart: { single: 100000, hoh: 100000, mfs: 100000, mfj: 200000 } },
    /* The older additional standard deduction for age 65+ (per person; the higher amount if unmarried). */
    addlStd: { single: 2050, hoh: 2050, mfj: 1650, mfs: 1650 },
    /* Most long-term care premium that counts as medical care, per person, by age at the end of the year: [max age, limit]. */
    ltc: [[40, 500], [50, 930], [60, 1860], [70, 4960], [999, 6200]],
    /* Largest business loss that can lower other income in one year; double on a joint return. */
    lossCap: 256000,
    nec1099: 2000
  };
  var Y2027 = {
    year: 2027,
    brackets: {
      single: [[0, .10], [12800, .12], [52025, .22], [109125, .24], [208325, .32], [264550, .35], [661375, .37]],
      mfj:    [[0, .10], [25600, .12], [104050, .22], [218250, .24], [416650, .32], [529100, .35], [793650, .37]],
      hoh:    [[0, .10], [18250, .12], [69650, .22], [109100, .24], [208300, .32], [264550, .35], [661350, .37]],
      mfs:    [[0, .10], [12800, .12], [52025, .22], [109125, .24], [208325, .32], [264550, .35], [396825, .37]]
    },
    stdDed: { single: 16600, mfj: 33200, hoh: 24925, mfs: 16600 },
    ssWageBase: 192300,
    addlMedicare: { single: 200000, hoh: 200000, mfj: 250000, mfs: 125000 },
    qbi: { start: { single: 208300, hoh: 208300, mfs: 208325, mfj: 416600 },
           range: { single: 75000, hoh: 75000, mfs: 75000, mfj: 150000 }, min: 415, minIncome: 1030 },
    mileage: 0.76, mileageFinal: false,
    tips: { cap: 25000, phaseStart: { single: 150000, hoh: 150000, mfs: 150000, mfj: 300000 } },
    overtime: { cap: { single: 12500, hoh: 12500, mfs: 0, mfj: 25000 }, phaseStart: { single: 150000, hoh: 150000, mfs: 150000, mfj: 300000 } },
    senior: { amt: 6000, rate: 0.06, phaseStart: { single: 75000, hoh: 75000, mfs: 75000, mfj: 150000 } },
    carLoan: { cap: 10000, phaseStart: { single: 100000, hoh: 100000, mfs: 100000, mfj: 200000 } },
    addlStd: { single: 2100, hoh: 2100, mfj: 1700, mfs: 1700 },
    ltc: [[40, 500], [50, 945], [60, 1890], [70, 5030], [999, 6290]],
    lossCap: 264000,
    nec1099: 2100
  };
  var YEARS = { 2026: Y2026, 2027: Y2027 }, cur = Y2026;
  function setYear(y) { cur = YEARS[y] || Y2026; w.GTK.Y = cur; return cur; }

  function bracketTax(taxable, status, Y) {
    var b = (Y || cur).brackets[status], tax = 0;
    for (var i = 0; i < b.length; i++) {
      var lo = b[i][0], hi = i + 1 < b.length ? b[i + 1][0] : Infinity;
      if (taxable > lo) tax += (Math.min(taxable, hi) - lo) * b[i][1];
    }
    return tax;
  }
  function marginalRate(taxable, status, Y) {
    var b = (Y || cur).brackets[status], r = b[0][1];
    for (var i = 0; i < b.length; i++) if (taxable > b[i][0]) r = b[i][1];
    return r;
  }

  /* Section 199A deduction. qbi = qualified business income, pre = taxable income before this deduction,
     w2 = W-2 wages the business itself pays (0 for a sole proprietor with no staff). */
  function qbiDeduction(qbi, pre, status, w2, Y) {
    Y = Y || cur; qbi = Math.max(0, qbi); pre = Math.max(0, pre);
    var part = qbi * 0.2, phase = Math.min(1, Math.max(0, pre - Y.qbi.start[status]) / Y.qbi.range[status]);
    part -= Math.max(0, part - (+w2 || 0) * 0.5) * phase;
    var ded = Math.min(part, pre * 0.2);
    if (qbi >= Y.qbi.minIncome) ded = Math.max(ded, Math.min(Y.qbi.min, pre));
    return { ded: ded, phase: phase };
  }

  /* opts: {status, profit (Schedule C net; below zero = a loss, which comes off wages and other income), wages (the business owner's own W-2 box 1), withholding,
           wagesSpouse (spouse's W-2 pay on a joint return: it does not use up the owner's Social Security cap),
           otherIncome (taxable income that is not wages, such as a pension or interest), otherDeductions (above the line), itemized,
           tips (qualified tips included in profit, for the tips deduction), tipsW2 (qualified tips in W-2 wages),
           otPrem (qualified overtime premium included in W-2 wages, for the overtime deduction),
           over65 (number of people on the return who are 65+, for the older extra standard deduction),
           seniors (number of people who qualify for the new $6,000 senior deduction),
           carInt (car loan interest claimed under the new car loan interest deduction),
           qbiAdj (above-the-line deductions that come from the business, such as SE health insurance and SEP/solo 401(k)
                   contributions; they also lower qualified business income)} */
  function estimate(o) {
    var Y = YEARS[o.year] || cur, s = o.status || "single";
    var net = +o.profit || 0, profit = Math.max(0, net), loss = Math.max(0, -net), own = Math.max(0, +o.wages || 0);
    var wages = own + (s === "mfj" ? Math.max(0, +o.wagesSpouse || 0) : 0), otherInc = Math.max(0, +o.otherIncome || 0);
    var lossMax = Y.lossCap * (s === "mfj" ? 2 : 1), lossUsed = Math.min(loss, lossMax, wages + otherInc);
    var nese = profit * 0.9235;
    if (nese < 400) nese = 0;
    var ssRoom = Math.max(0, Y.ssWageBase - own);
    var seSS = Math.min(nese, ssRoom) * 0.124;
    var seMed = nese * 0.029;
    var seTax = seSS + seMed;
    var addlRoom = Math.max(0, Y.addlMedicare[s] - wages);
    var addlMed = Math.max(0, nese - addlRoom) * 0.009;
    var halfSE = seTax / 2;
    var adj = Math.max(0, +o.otherDeductions || 0);
    var agi = Math.max(0, wages + otherInc - lossUsed + profit - halfSE - adj);
    var ded = Math.max(Y.stdDed[s] + Math.max(0, +o.over65 || 0) * Y.addlStd[s], +o.itemized || 0);
    /* Tips deduction: capped at $25,000 and at the business's net profit, then phased out by MAGI (= AGI here). */
    var tipsDed = 0;
    if (s !== "mfs") {
      /* tips: earned in the business (capped at its profit); tipsW2: tips reported on a W-2 */
      tipsDed = Math.min(Math.min(Math.max(0, +o.tips || 0), profit) + Math.max(0, +o.tipsW2 || 0), Y.tips.cap);
      tipsDed = Math.max(0, tipsDed - Math.floor(Math.max(0, agi - Y.tips.phaseStart[s]) / 1000) * 100);
    }
    /* Overtime deduction: the overtime premium, capped, then phased out by MAGI (= AGI here). */
    var otDed = 0;
    if (s !== "mfs" && Y.overtime) {
      otDed = Math.min(Math.max(0, +o.otPrem || 0), wages, Y.overtime.cap[s]);
      otDed = Math.max(0, otDed - Math.floor(Math.max(0, agi - Y.overtime.phaseStart[s]) / 1000) * 100);
    }
    /* Senior deduction: $6,000 per qualifying person, each cut by 6% of MAGI over the start. */
    var seniorDed = 0;
    if (s !== "mfs" && Y.senior) {
      var nSr = Math.min(s === "mfj" ? 2 : 1, Math.max(0, +o.seniors || 0));
      seniorDed = nSr * Math.max(0, Y.senior.amt - Y.senior.rate * Math.max(0, agi - Y.senior.phaseStart[s]));
    }
    /* Car loan interest deduction: capped first, then $200 off per $1,000 (or part) of MAGI over the start. */
    var carDed = 0;
    if (Y.carLoan) {
      carDed = Math.min(Math.max(0, +o.carInt || 0), Y.carLoan.cap);
      carDed = Math.max(0, carDed - Math.ceil(Math.max(0, agi - Y.carLoan.phaseStart[s]) / 1000) * 200);
    }
    var preQbi = Math.max(0, agi - ded - tipsDed - otDed - seniorDed - carDed);
    /* Tips that are deducted don't count as QBI (section 199A(c)(4)(D)). */
    var q = qbiDeduction(profit - halfSE - tipsDed - Math.max(0, +o.qbiAdj || 0), preQbi, s, 0, Y), qbi = q.ded, phase = q.phase;
    var taxable = Math.max(0, preQbi - qbi);
    var incomeTax = bracketTax(taxable, s, Y);
    var total = incomeTax + seTax + addlMed;
    return {
      nese: nese, seSS: seSS, seMed: seMed, seTax: seTax, addlMed: addlMed, halfSE: halfSE,
      loss: loss, lossUsed: lossUsed, lossCapped: loss > lossMax && wages + otherInc > lossMax,
      agi: agi, deduction: ded, tipsDed: tipsDed, otDed: otDed, seniorDed: seniorDed, carDed: carDed, qbi: qbi, qbiPhase: phase, taxable: taxable, incomeTax: incomeTax,
      total: total, withholding: Math.max(0, +o.withholding || 0),
      balance: total - Math.max(0, +o.withholding || 0),
      marginal: marginalRate(taxable, s, Y)
    };
  }

  /* A sentence or two about a business loss, from an estimate() result. Empty when there is no loss. */
  function lossNote(r) {
    if (r.loss < 1) return "";
    return "Your costs are more than your income, so this is a loss of " + fmt(r.loss) + ". " +
      (r.lossUsed < 1 ? "There is no other income here for it to lower, so it saves no tax this year, but you may be able to use it in a later year."
        : r.lossCapped ? "Only " + fmt(r.lossUsed) + " of it can lower your other income this year. The rest may carry over to later years."
        : r.loss - r.lossUsed >= 1 ? "It cancels all of your other income here, and the rest may carry over to later years."
        : "It is taken off your other income here.") + " This works only if you run the business to make a profit, not as a hobby.";
  }

  /* Standard mileage deduction. late = business miles driven in the second half of the year (only used
     when the year has a mid-year rate). Leave it null/NaN to assume half the miles fall in each half. */
  function mileageDed(miles, late, Y) {
    Y = Y || cur; miles = Math.max(0, +miles || 0);
    if (!Y.mileageLate) return { ded: miles * Y.mileage, early: miles, late: 0, split: false, guessed: false };
    var guessed = late == null || !isFinite(late);
    late = guessed ? miles / 2 : Math.min(miles, Math.max(0, late));
    return { ded: (miles - late) * Y.mileage + late * Y.mileageLate, early: miles - late, late: late, split: true, guessed: guessed };
  }

  /* Extra federal tax caused by the 1099 profit (vs. same return with zero profit). */
  function taxOnSideIncome(o) {
    var withP = estimate(o), noP = estimate(Object.assign({}, o, { profit: 0, qbiAdj: 0,
      otherDeductions: Math.max(0, (+o.otherDeductions || 0) - (+o.qbiAdj || 0)) }));
    return { extra: withP.total - noP.total, withP: withP, noP: noP };
  }

  function fmt(n, dp) {
    if (!isFinite(n)) return "-";
    n = +n.toFixed(dp || 0);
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

  /* Inputs never stay in the page address, because analytics records page addresses. They are kept in this browser
     tab (sessionStorage) so a reload doesn't lose them, and "Copy link" puts them after a #, which browsers
     don't send to the server. Older links with ?name=value still work. */
  var keep = "gtk:" + location.pathname, wired = [];
  function inputs(ids) {
    var p = new URLSearchParams();
    ids.forEach(function (id) { var el = document.getElementById(id); if (!el) return;
      var v = el.type === "checkbox" ? (el.checked ? "1" : "0") : el.value; if (v !== "") p.set(id, v); });
    return p.toString();
  }
  function shareLink() { return location.origin + location.pathname + "#" + inputs(wired); }
  function saveInputs(ids) { try { sessionStorage.setItem(keep, inputs(ids)); } catch (e) {} }
  function loadInputs(ids) {
    var hash = location.hash.indexOf("=") > 0 ? location.hash.slice(1) : "", raw = hash || location.search.slice(1), known;
    var p = new URLSearchParams(raw);
    known = ids.some(function (id) { return p.has(id); });
    if (known) { try { history.replaceState(null, "", location.pathname); } catch (e) {} }
    else { try { raw = sessionStorage.getItem(keep) || ""; } catch (e) { raw = ""; } p = new URLSearchParams(raw); }
    ids.forEach(function (id) { var el = document.getElementById(id); if (!el || !p.has(id)) return;
      if (el.type === "checkbox") el.checked = p.get(id) === "1"; else el.value = p.get(id); });
    if (known) saveInputs(ids);
  }
  function toolbar() {
    var r = document.querySelector(".tool .results"); if (!r || r.querySelector(".toolbar")) return;
    var t = document.createElement("div"); t.className = "toolbar";
    t.innerHTML = '<button type="button" class="btn-ghost" data-a="copy">Copy link to these results</button><button type="button" class="btn-ghost" data-a="print">Print</button>';
    t.addEventListener("click", function (e) {
      var a = e.target.getAttribute("data-a"); if (!a) return;
      if (a === "print") { try { window.print(); } catch (x) {} return; }
      var done = function () { e.target.textContent = "Link copied"; setTimeout(function () { e.target.textContent = "Copy link to these results"; }, 2000); };
      if (navigator.clipboard) navigator.clipboard.writeText(shareLink()).then(done, function () {}); });
    r.appendChild(t);
  }
  /* Phone: a small bar pinned to the bottom of the screen shows the main result while the inputs are being filled in.
     It hides itself once the results box is on screen. */
  var bar = null;
  function resultBar() {
    var r = document.querySelector(".tool .results"), st = r && r.querySelector(".stat");
    if (!st || !("IntersectionObserver" in w)) return;
    bar = document.createElement("div"); bar.className = "rbar"; bar.setAttribute("aria-hidden", "true");
    bar.innerHTML = '<div><b></b><small></small></div><button type="button" tabindex="-1">See details</button>';
    bar.querySelector("button").addEventListener("click", function () { r.scrollIntoView({ behavior: "smooth", block: "start" }); });
    document.body.appendChild(bar);
    new IntersectionObserver(function (e) { bar.classList.toggle("off", e[0].isIntersecting); }).observe(r);
    bar.classList.add("off");
  }
  function updateBar() {
    if (!bar) return;
    var st = document.querySelector(".tool .results .stat");
    bar.querySelector("b").textContent = st.querySelector("b").textContent;
    bar.querySelector("small").textContent = st.querySelector("small").textContent;
  }
  /* Optional tax-year switch: <select id="taxyear" data-flip="YYYY-MM-DD">. Before the flip date the
     default is 2026, after it 2027. The page can read GTK.Y for the chosen year's figures. */
  function yearSwitch(ids) {
    var ys = document.getElementById("taxyear"); if (!ys) return null;
    var flip = ys.getAttribute("data-flip") || "2027-04-16";
    ys.value = new Date() >= new Date(flip + "T00:00:00") ? "2027" : "2026";
    if (ids.indexOf("taxyear") < 0) ids.unshift("taxyear");
    return ys;
  }
  /* Spouse's W-2 pay: the field build.py adds for {{SPOUSE}}. Counts only on a joint return. */
  function spouse() { return val("status") === "mfj" ? num("spouse") : 0; }
  /* The optional "More deductions" fields build.py adds for {{MORE}}. Returns estimate() inputs. */
  function extras() {
    var adj = Math.max(0, num("xadj")), n = Math.min(val("status") === "mfj" ? 2 : 1, num("x65"));
    return { tips: num("xtips"), otherDeductions: adj, qbiAdj: adj, over65: n, seniors: n };
  }
  function wire(ids, run) {
    ["spouse", "xtips", "xadj", "x65"].forEach(function (id) { if (document.getElementById(id) && ids.indexOf(id) < 0) ids.push(id); });
    wired = ids;
    toolbar();
    resultBar();
    var ys = yearSwitch(ids);
    loadInputs(ids);
    /* A shared link pasted into a tab that already shows this page only changes the part after the #. */
    w.addEventListener("hashchange", function () { if (location.hash.indexOf("=") > 0) location.reload(); });
    var more = document.querySelector("details.more-ded"), sw = document.getElementById("spouse-wrap");
    if (more && (num("xtips") || num("xadj") || num("x65"))) more.open = true;
    var go = function () {
      if (sw) sw.hidden = val("status") !== "mfj";
      if (ys) { setYear(ys.value); [].forEach.call(document.querySelectorAll("[data-yr]"), function (e) {
        e.textContent = String(cur.year + (+e.getAttribute("data-yr") || 0)); }); }
      run(); updateBar();
    };
    ids.forEach(function (id) { var el = document.getElementById(id); if (el) el.addEventListener("input", function () { go(); saveInputs(ids); }); });
    go();
  }

  w.GTK = { spouse: spouse, extras: extras, qbiDeduction: qbiDeduction, lossNote: lossNote, Y: Y2026, YEARS: YEARS, setYear: setYear, estimate: estimate, mileageDed: mileageDed, taxOnSideIncome: taxOnSideIncome, bracketTax: bracketTax,
            marginalRate: marginalRate, fmt: fmt, pct: pct, num: num, val: val, wire: wire };
})(window);
