/* IRS payment plan estimate, used only on /irs-payment-plan-calculator/. Test: node tests/payplan.js
   Rules (checked 2026-12-26):
   - Interest: the IRS underpayment rate, compounded daily, from the return's due date (Topic 653).
   - Late payment penalty: 0.5% of the unpaid tax for each month or part of a month, up to 25%. 0.25% in months when a
     long-term plan is in effect and the return was filed on time (Reg. 301.6651-1(a)(4)). A short-term plan keeps 0.5%.
     None if the last three years were filed and paid on time (Automatic Exemption from Penalty).
   - Payments go to tax first, then penalty, then interest. A month's penalty is on the tax unpaid when that month starts.
   - Interest is also counted on the penalty from the start. The IRS starts that a little later, so this errs slightly high. */
(function (w) {
  "use strict";
  var DAY = 86400000, MAX = 120;            /* the IRS generally has 10 years to collect */
  var DUE = Date.UTC(2027, 3, 15);          /* 2026 returns */
  function payDate(k) { return Date.UTC(2027, 3 + k, 15); }

  /* o: tax (unpaid on the due date), pay (a month), rate (0.08), late (monthly penalty rate). First payment is one month after the due date. */
  function run(o) {
    var tax = o.tax, pen = 0, int = 0, sumPen = 0, sumInt = 0, paid = 0, n = 0, cap = o.tax * .25, last = DUE;
    while (tax + pen + int > .005) {
      if (n >= MAX) return { never: true };
      n++;
      var charge = Math.min(tax * o.late, cap - sumPen), at = payDate(n);
      pen += charge; sumPen += charge;
      var i = (tax + pen + int) * (Math.pow(1 + o.rate / 365, Math.round((at - last) / DAY)) - 1);
      int += i; sumInt += i; last = at;
      var left = Math.min(o.pay, tax + pen + int); paid += left;
      var a = Math.min(left, tax); tax -= a; left -= a;
      a = Math.min(left, pen); pen -= a; left -= a;
      int -= Math.min(left, int);
    }
    return { months: n, interest: sumInt, penalty: sumPen, paid: paid, end: last, days: Math.round((last - DUE) / DAY) };
  }

  /* o: tax, rate, onTime (filed by the deadline), clean (three good years), fee (long-term setup fee), and pay or months. */
  function plan(o) {
    function go(short) {
      var late = o.clean ? 0 : (!short && o.onTime ? .0025 : .005), pay = o.pay;
      if (o.months) {
        var lo = 0, hi = o.tax * 2;
        for (var k = 0; k < 60; k++) {
          var mid = (lo + hi) / 2, t = run({ tax: o.tax, pay: mid, rate: o.rate, late: late });
          if (t.never || t.months > o.months) lo = mid; else hi = mid;
        }
        pay = Math.ceil(hi * 100 - 1e-6) / 100;
      }
      var r = run({ tax: o.tax, pay: pay, rate: o.rate, late: late });
      r.pay = pay; r.late = late; r.short = short; r.fee = short ? 0 : o.fee;
      r.extra = r.never ? NaN : r.interest + r.penalty + r.fee;
      return r;
    }
    var s = go(true);                       /* a short-term plan has to be paid off within 180 days */
    return !s.never && s.days <= 180 && o.tax < 100000 ? s : go(false);
  }
  w.PAYPLAN = { plan: plan, run: run, MAX: MAX };
})(window);
