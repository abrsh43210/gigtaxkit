/* Checks the payment plan estimate against the page's example and figures worked out separately.
   Run: node tests/payplan.js */
const fs = require("fs"), path = require("path");
global.window = {};
new Function("window", fs.readFileSync(path.join(__dirname, "../src/assets/payplan.js"), "utf8"))(window);
const P = window.PAYPLAN, plan = P.plan; let bad = 0, n = 0;
function is(name, got, want, tol) { n++; if (!(Math.abs(got - want) <= (tol || 0.005))) { bad++; console.log("FAIL " + name + ": got " + got + ", want " + want); } }
const base = { tax: 4000, rate: .08, onTime: true, clean: false, fee: 29 };
const p = o => plan(Object.assign({}, base, o));

// One payment on May 15, 30 days after the due date
let r = p({ months: 1 });
is("One month: penalty is 0.5% on a short plan", r.penalty, 20);
is("One month: interest", r.interest, 4020 * (Math.pow(1 + .08 / 365, 30) - 1));
is("One month: no fee", r.fee, 0);
// Penalty is on the unpaid tax at the start of each month: 0.25% of 4000, 3000, 2000 and 1000
r = P.run({ tax: 4000, pay: 1000, rate: 0, late: .0025 });
is("Penalty follows the unpaid tax", r.penalty, 25); is("Then one more payment clears the penalty", r.months, 5);
// Plan type
is("Five payments end within 180 days", +p({ months: 5 }).short, 1);
is("Six payments do not", +p({ months: 6 }).short, 0);
is("Long plan, filed on time", p({ months: 24 }).late, .0025);
is("Long plan, filed late", p({ months: 24, onTime: false }).late, .005);
is("Three good years: no late payment penalty", p({ months: 24, clean: true }).penalty, 0);
is("$100,000 has no short-term plan", +p({ tax: 100000, months: 3 }).short, 0);
// Consistency
[1, 5, 6, 12, 24, 36, 72, 120].forEach(m => {
  const x = p({ months: m }); is("Takes " + m + " months", x.months, m);
  is("Paid adds up over " + m, x.paid, 4000 + x.interest + x.penalty, .01);
});
is("Penalty never passes 25%", P.run({ tax: 10000, pay: 110, rate: 0, late: .005 }).penalty <= 2500 ? 1 : 0, 1);
is("Too small a payment", +!!p({ pay: 20 }).never, 1);
// The page's example: $4,000 at $200 a month. Months, interest and penalty also worked out day by day in a separate script.
r = p({ pay: 200 });
is("Example: months", r.months, 23); is("Example: interest", r.interest, 321.44); is("Example: penalty", r.penalty, 105);
r = p({ pay: 200, clean: true });
is("Example, three good years: months", r.months, 22); is("Example, three good years: interest", r.interest, 309.6);
is("Example: $400 a month, extra cost", p({ pay: 400 }).extra, 241.77);
console.log(bad ? bad + " of " + n + " checks failed" : "All " + n + " checks passed");
process.exit(bad ? 1 : 0);
