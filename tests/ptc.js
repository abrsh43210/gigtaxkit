/* Checks the premium tax credit math against IRS figures and the examples printed on the page.
   Run: node tests/ptc.js */
const fs = require("fs"), path = require("path");
global.window = {}; global.location = { pathname: "/" };
for (const f of ["tax.js", "ptc.js"])
  new Function("window", "location", "GTK", fs.readFileSync(path.join(__dirname, "../src/assets/" + f), "utf8"))(window, location, window.GTK);
const G = window.GTK; let bad = 0, n = 0;
function is(name, got, want, tol) { n++; if (typeof want !== "number" ? got !== want : !(Math.abs(got - want) <= (tol || 1e-9))) { bad++; console.log("FAIL " + name + ": got " + got + ", want " + want); } }

// Table 2 of the draft 2026 Form 8962 instructions
[[100, .0210], [132, .0210], [133, .0314], [134, .0320], [140, .0357], [145, .0388], [149, .0413], [150, .0419], [151, .0424], [160, .0467],
 [175, .0540], [185, .0588], [199, .0655], [200, .0660], [201, .0664], [210, .0697], [225, .0752], [240, .0807], [249, .0840], [250, .0844],
 [251, .0847], [260, .0874], [275, .0920], [290, .0966], [299, .0993], [300, .0996], [400, .0996]].forEach(r => is("2026 figure at " + r[0], G.ptcFigure(2026, r[0]), r[1]));
// Rev. Proc. 2026-26 sec. 3.01
[[132, .0215], [133, .0323], [150, .0430], [200, .0678], [250, .0866], [300, .1022], [400, .1022]].forEach(r => is("2027 figure at " + r[0], G.ptcFigure(2027, r[0]), r[1]));
// Poverty lines, one and eight people
[[2026, "us", 15650, 54150], [2026, "ak", 19550, 67710], [2026, "hi", 17990, 62300], [2027, "us", 15960, 55720], [2027, "ak", 19950, 69650], [2027, "hi", 18360, 64070]]
  .forEach(r => { is(r[0] + r[1] + " 1", G.poverty(r[0], r[1], 1), r[2]); is(r[0] + r[1] + " 8", G.poverty(r[0], r[1], 8), r[3]); });

// The credit by itself
const c = o => G.ptc(Object.assign({ year: 2026, region: "us", size: 1, status: "single", prem: 9000, bench: 8000, adv: 1000, months: 12 }, o));
is("Exactly 400% still counts", c({ income: 62600 }).pct, 400); is("400%: credit", c({ income: 62600 }).credit, 8000 - 6235);
is("One dollar over", c({ income: 62601 }).why, "over"); is("Percent is cut, not rounded", c({ income: 31299 }).pct, 199);
is("Never more than the plan costs", c({ income: 20000, prem: 3000 }).credit, 3000);
is("Under 100%, credit paid in advance", c({ income: 12000 }).credit, 8000 - 252); is("Under 100%, none paid", c({ income: 12000, adv: 0 }).why, "low");
is("Six months uses the rounded monthly share", c({ income: 40000, months: 6, bench: 4000, prem: 4500 }).share, 286 * 6);
is("Own share is more than the plan", c({ income: 60000, bench: 5000 }).why, "share"); is("Filing separately", c({ income: 40000, status: "mfs" }).credit, 0);

// Page example: Dana
const D = { year: 2026, region: "us", size: 1, status: "single", prem: 14400, bench: 13200, adv: 8892, months: 12, deduct: true }, d = (p, x) => G.ptcReturn(Object.assign({}, D, { profit: p }, x));
const html = fs.readFileSync(path.join(__dirname, "../src/pages/premium-tax-credit-calculator.html"), "utf8");
[45000, 60000, 74000, 84000].forEach(p => { const r = d(p), res = r.net < 0 ? "Pay back " + G.fmt(-r.net) : "Get " + G.fmt(r.net) + " more";
  is("Table row " + p, html.includes(`<td>${G.fmt(p)}</td><td class="n">${G.fmt(r.c.income)}</td><td class="n">${G.fmt(r.c.credit)}</td><td class="n">${res}</td>`), true); });
const over = d(84000), fix = G.sepFix(Object.assign({}, D, { profit: 84000 }));
is("Dana: income", over.c.income, 63666); is("Dana: pays back", over.net, -8892); is("Dana: SEP", fix.add, 8100); is("Dana: income after", fix.after.c.income, 62537);
is("Dana: credit after", fix.after.c.credit, 6971); is("Dana: pays back after", fix.after.net, -1921); is("Dana: text", ["$8,100", "$62,537", "$6,971", "$1,921", "$7,079"].every(x => html.includes(x)), true); is("Dana: saved", fix.saves, 7079, .5);

// Credit and deduction together
[20000, 45000, 60000, 74000].forEach(p => { const r = d(p); is("Settles at " + p, r.settled, true); is("Credit plus deduction is the premium, " + p, r.c.credit + r.ded, 14400, 1.01); });
is("Deduction can't pass profit", d(5000, { wages: 30000 }).ded <= 5000 - 353, true); is("No deduction chosen", d(60000, { deduct: false }).ded, 0);
is("78,000 never settles", d(78000).edge, true); is("A SEP that is too small to help gives nothing", G.sepFix(Object.assign({}, D, { profit: 150000 })), null);
is("Full deduction would drop income under 100%, a smaller one keeps the credit", d(22000, { adv: 0 }).c.credit > 12000, true);
is("A loss comes off wages", d(-5000, { wages: 40000 }).c.income, 35000);
console.log(bad ? bad + " of " + n + " checks failed" : "All " + n + " checks passed");
process.exit(bad ? 1 : 0);
