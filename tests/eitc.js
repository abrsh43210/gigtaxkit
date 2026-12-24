/* Checks the earned income credit against IRS figures and the examples printed on the page.
   Run: node tests/eitc.js */
const fs = require("fs"), path = require("path");
global.window = {}; global.location = { pathname: "/" };
for (const f of ["tax.js", "eitc.js"])
  new Function("window", "location", "GTK", fs.readFileSync(path.join(__dirname, "../src/assets/" + f), "utf8"))(window, location, window.GTK);
const G = window.GTK; let bad = 0, n = 0;
function is(name, got, want, tol) { n++; if (typeof want === "string" ? got !== want : Math.abs(got - want) > (tol || 0)) { bad++; console.log("FAIL " + name + ": got " + got + ", want " + want); } }
const c = o => G.eitc(Object.assign({ year: 2026, status: "single", kids: 0, agi: o.earned }, o));

// Publication 596 (2026), Cameron and Jordan Grey: two children, joint return
is("Pub. 596 lookup by earned income", c({ status: "mfj", kids: 2, earned: 33030 }).credit, 6923);
is("Pub. 596 lookup by AGI, the smaller one counts", c({ status: "mfj", kids: 2, earned: 33030, agi: 33555 }).credit, 6807);
is("Pub. 596, Jamie: AGI too high", c({ earned: 17000, agi: 24400 }).why, "high");
// EIC Table rows with no children
[[4360, 335], [8700, 664]].forEach(r => is("No children at " + r[0], c({ earned: r[0] }).credit, r[1]));

// The printed amounts have to agree with the rates in section 32(b): this catches a mistyped figure
const IN = [.0765, .34, .40, .45], OUT = [.0765, .1598, .2106, .2106];
for (const y of [2026, 2027]) for (let k = 0; k < 4; k++) {
  const d = G.EITC[y];
  is(y + " largest credit, " + k, d.earn[k] * IN[k], d.max[k], 1);
  for (const s of ["mfj", "other"]) is(y + " end of credit, " + s + " " + k, d.start[s][k] + d.max[k] / OUT[k], d.end[s][k], 1);
}

// Page examples
const rosa = G.estimate({ status: "hoh", profit: 24000 }), rc = c({ status: "hoh", kids: 1, earned: 24000 - rosa.halfSE }).credit;
is("Rosa: earned income", 24000 - rosa.halfSE, 22304, .6); is("Rosa: credit", rc, 4427); is("Rosa: income tax", rosa.incomeTax, 0);
is("Rosa: SE tax", rosa.seTax, 3391, .5); is("Rosa: left over", rc - rosa.total, 1036, .5);
is("Single driver, $14,000", c({ earned: 14000 - G.estimate({ profit: 14000 }).halfSE }).credit, 498);

// Rules
is("Too young with no children", c({ earned: 8000, ageOk: false }).why, "age");
is("Age doesn't matter with a child", c({ earned: 15000, kids: 1, ageOk: false }).credit, 4427);
is("Filing separately needs a child", c({ status: "mfs", earned: 8000 }).why, "separate");
is("Filing separately with a child", c({ status: "mfs", kids: 1, earned: 15000 }).credit, 4427);
is("Investment income at the limit", c({ kids: 1, earned: 15000, invest: 12200 }).credit, 4427);
is("Investment income over it", c({ kids: 1, earned: 15000, invest: 12201 }).why, "invest");
is("No earned income", c({ kids: 1, earned: -500, agi: 0 }).why, "noearned");
is("At the income limit", c({ kids: 3, earned: 62974 }).credit, 0);
is("2027 largest credit", c({ year: 2027, kids: 3, earned: 20000 }).credit, 8496);
console.log(bad ? bad + " of " + n + " checks failed" : "All " + n + " checks passed");
process.exit(bad ? 1 : 0);
