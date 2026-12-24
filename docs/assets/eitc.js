/* Earned income credit (EITC) for tax years 2026 and 2027. Inlined only on the EITC page, after tax.js.
   Figures: IRS Rev. Proc. 2025-32 sec. 4.06 (2026) and Rev. Proc. 2026-35 (2027). Update every November with tax.js.
   earn = earned income amount, max = largest credit, start = where the credit begins to shrink, end = where it reaches $0.
   Each list is by number of qualifying children: 0, 1, 2, 3 or more. */
(function (w) {
  "use strict";
  var DATA = {
    2026: { earn: [8680, 13020, 18290, 18290], max: [664, 4427, 7316, 8231], invest: 12200,
      start: { mfj: [18140, 31160, 31160, 31160], other: [10860, 23890, 23890, 23890] },
      end: { mfj: [26820, 58863, 65899, 70244], other: [19540, 51593, 58629, 62974] } },
    2027: { earn: [8960, 13450, 18880, 18880], max: [685, 4573, 7552, 8496], invest: 12600,
      start: { mfj: [18730, 32170, 32170, 32170], other: [11210, 24660, 24660, 24660] },
      end: { mfj: [27684, 60787, 68029, 72512], other: [20164, 53277, 60519, 65002] } }
  };
  var RATE_IN = [0.0765, 0.34, 0.40, 0.45], RATE_OUT = [0.0765, 0.1598, 0.2106, 0.2106];

  /* The credit for one income figure, the way the IRS EIC Table does it: $50 rows, worked out at the middle of the row. */
  function lookup(income, kids, col, d) {
    if (income < 1 || income >= d.end[col][kids]) return 0;
    var mid = Math.floor(income / 50) * 50 + 25;
    var up = mid >= d.earn[kids] ? d.max[kids] : mid * RATE_IN[kids], cut = Math.max(0, mid - d.start[col][kids]) * RATE_OUT[kids];
    return Math.max(0, Math.round(Math.min(up, d.max[kids]) - cut));
  }

  /* o: {year, status, kids, earned, agi, invest, ageOk}. ageOk matters only with no children.
     status "mfs" means living apart from the spouse with a qualifying child (section 32(d)).
     Returns the credit, and why it is $0 when a rule blocks it. */
  function eitc(o) {
    var d = DATA[o.year], kids = Math.max(0, Math.min(3, Math.floor(+o.kids || 0))), col = o.status === "mfj" ? "mfj" : "other";
    var out = { credit: 0, why: "", zone: "", data: d, kids: kids, col: col };
    if (o.status === "mfs" && !kids) out.why = "separate";
    else if (!kids && o.ageOk === false) out.why = "age";
    else if ((+o.invest || 0) > d.invest) out.why = "invest";
    else if (o.earned < 1) out.why = "noearned";
    else if (Math.max(o.earned, o.agi) >= d.end[col][kids]) out.why = "high";
    if (out.why) return out;
    var byEarned = lookup(o.earned, kids, col, d);
    /* When AGI is past the point where the credit starts to shrink, the smaller of the two lookups counts. */
    out.credit = o.agi >= d.start[col][kids] ? Math.min(byEarned, lookup(o.agi, kids, col, d)) : byEarned;
    out.zone = Math.max(o.earned, o.agi) > d.start[col][kids] ? "down" : o.earned < d.earn[kids] ? "up" : "top";
    return out;
  }
  w.GTK.eitc = eitc; w.GTK.EITC = DATA;
})(window);
