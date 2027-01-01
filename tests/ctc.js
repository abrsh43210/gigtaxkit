/* Checks the child tax credit against the steps of the 2026 Schedule 8812 and the examples printed on the page.
   Run: node tests/ctc.js */
const fs = require("fs"), path = require("path");
global.window = {}; global.location = { pathname: "/" };
for (const f of ["tax.js", "eitc.js", "ctc.js"])
  new Function("window", "location", "GTK", fs.readFileSync(path.join(__dirname, "../src/assets/" + f), "utf8"))(window, location, window.GTK);
const G = window.GTK; let bad = 0, n = 0;
function is(name, got, want, tol) { n++; if (Math.abs(got - want) > (tol == null ? 0.5 : tol)) { bad++; console.log("FAIL " + name + ": got " + got + ", want " + want); } }
const c = o => G.ctc(Object.assign({ year: 2026, status: "hoh", kids: 1, others: 0, agi: 50000, earned: 50000, incomeTax: 0 }, o));
function home(profit, kids) {
  const r = G.estimate({ status: "hoh", profit }), earned = profit - r.halfSE;
  return { r, earned, c: c({ kids, agi: r.agi, earned, incomeTax: r.incomeTax }), e: G.eitc({ year: 2026, status: "hoh", kids, earned, agi: r.agi }).credit };
}
// Table on the page: head of household, two children
[[10, 0, 1019, 1019], [20, 0, 2413, 2413], [30, 298, 3400, 3698], [40, 1042, 3358, 4400], [60, 2681, 1719, 4400]].forEach(t => {
  const h = home(t[0] * 1e3, 2).c; is("Used at " + t[0], h.used, t[1]); is("Refundable at " + t[0], h.refund, t[2]); is("Total at " + t[0], h.total, t[3]); });
// Andre
const a = home(30000, 2);
is("Andre: SE tax", a.r.seTax, 4239); is("Andre: earned income", a.earned, 27881); is("Andre: 15%", a.c.byEarned, 3807);
is("Andre: unused", a.c.lost, 702); is("Andre: still owes", a.r.total - a.c.total, 839); is("Andre: EITC", a.e, 6477);
// Profit needed for the full refundable part (FAQ)
[[1, 14900], [2, 27100], [3, 39300]].forEach(t => { is("Enough profit, " + t[0], home(t[1], t[0]).c.byEarned >= t[0] * 1700, 1); is("Not enough, " + t[0], home(t[1] - 100, t[0]).c.byEarned < t[0] * 1700, 1); });
// Rules
is("Nothing refundable at $2,500 earned", c({ earned: 2500 }).refund, 0);
is("15% above $2,500", c({ earned: 3500 }).refund, 150);
is("Other dependents can't be refunded", c({ kids: 0, others: 2 }).total, 0);
is("Other dependents lower income tax", c({ kids: 0, others: 2, incomeTax: 700 }).total, 700);
is("At the income limit", c({ status: "single", agi: 200000, incomeTax: 9e4 }).total, 2200);
is("$1 over costs $50", c({ status: "single", agi: 200001, incomeTax: 9e4 }).total, 2150);
is("$1,025 over costs $100", c({ status: "single", agi: 201025, incomeTax: 9e4 }).total, 2100);
is("Joint limit", c({ status: "mfj", agi: 400001, incomeTax: 9e4 }).total, 2150);
is("Gone", c({ status: "single", agi: 243001, incomeTax: 9e4 }).total, 0);
is("2027 credit", c({ year: 2027, incomeTax: 9e4 }).total, 2300); is("2027 refundable", c({ year: 2027 }).total, 1800);
console.log(bad ? bad + " of " + n + " checks failed" : "All " + n + " checks passed");
process.exit(bad ? 1 : 0);
