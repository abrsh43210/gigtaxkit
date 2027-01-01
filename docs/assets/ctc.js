/* Child tax credit for tax years 2026 and 2027. Inlined only on the child tax credit page, after tax.js.
   Figures: IRS Rev. Proc. 2025-32 sec. 4.05 (2026) and Rev. Proc. 2026-35 sec. 3.05 (2027). Update every November with tax.js.
   max = credit per child, refund = the most of it that can be paid beyond income tax.
   The steps follow the 2026 Schedule 8812. Other dependents ($500), the income limits, 5%, $2,500 and 15% are fixed by section 24. */
(function (w) {
  "use strict";
  var DATA = { 2026: { max: 2200, refund: 1700 }, 2027: { max: 2300, refund: 1800 } };
  var OTHER = 500, LIMIT = { mfj: 400000, other: 200000 }, FLOOR = 2500, RATE = 0.15;

  /* o: {year, status, kids (under 17), others (other dependents), agi, earned, incomeTax (before credits)} */
  function ctc(o) {
    var d = DATA[o.year], n = function (v) { return Math.max(0, Math.floor(+v || 0)); }, kids = n(o.kids), others = n(o.others);
    var full = kids * d.max + others * OTHER, limit = o.status === "mfj" ? LIMIT.mfj : LIMIT.other;
    var cut = Math.min(full, Math.ceil(Math.max(0, Math.round(o.agi) - limit) / 1000) * 50), credit = full - cut;
    var used = Math.min(credit, Math.max(0, o.incomeTax)), left = credit - used;
    var byEarned = Math.max(0, o.earned - FLOOR) * RATE, cap = kids * d.refund;
    var refund = Math.min(left, cap, byEarned);
    return { full: full, cut: cut, used: used, left: left, cap: cap, byEarned: byEarned, refund: refund, total: used + refund, lost: left - refund,
      limit: limit, data: d, kids: kids, others: others,
      /* With three or more children a second method (Part II-B) uses payroll taxes. It can only beat 15% on very low earnings. */
      partB: kids >= 3 && o.earned > 0 && o.earned < 5200 && refund < Math.min(left, cap) };
  }
  w.GTK.ctc = ctc; w.GTK.CTC = DATA;
})(window);
