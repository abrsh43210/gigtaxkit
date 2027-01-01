/* Checks the tax engine against figures printed on the pages and against rules worked out by hand.
   Run: node tests/check.js */
const fs = require("fs"), path = require("path");
global.window = {}; global.location = { pathname: "/" };
new Function("window", "location", fs.readFileSync(path.join(__dirname, "../src/assets/tax.js"), "utf8"))(window, location);
const G = window.GTK; let bad = 0, n = 0;
function is(name, got, want, tol) { n++; if (Math.abs(got - want) > (tol || 0.5)) { bad++; console.log("FAIL " + name + ": got " + got + ", want " + want); } }
const e = G.estimate, side = o => G.taxOnSideIncome(o).extra;

// Worked examples on the pages
is("SE page: Maria SE tax", e({ profit: 60000 }).seTax, 8478);
is("SE page: Maria total", e({ profit: 60000 }).total, 12037);
[[20, 3025, 2826], [40, 7427, 6050], [60, 12037, 10363], [80, 16647, 14854], [100, 22365, 19464], [150, 37608, 30990]].forEach(r => {
  is("Savings guide single " + r[0], e({ profit: r[0] * 1e3 }).total, r[1]);
  is("Savings guide joint " + r[0], e({ profit: r[0] * 1e3, status: "mfj" }).total, r[2]);
});
[[40, 2305], [75, 3049], [120, 3161]].forEach(r => is("Side income at " + r[0], side({ profit: 1e4, wages: r[0] * 1e3 }), r[1]));
is("Driver guide total", e({ profit: 29250 }).total, 5020);
is("Driver guide with tips", e({ profit: 29250, tips: 6000 }).total, 4540);
is("Tips page saving", e({ profit: 31000 }).incomeTax - e({ profit: 31000, tips: 8000 }).incomeTax, 640);
is("Senior page saving", e({ profit: 14000, otherIncome: 30000, over65: 1 }).incomeTax - e({ profit: 14000, otherIncome: 30000, over65: 1, seniors: 1 }).incomeTax, 720);
is("Overtime page saving", e({ profit: 12000, wages: 55000 }).incomeTax - e({ profit: 12000, wages: 55000, otPrem: 3000 }).incomeTax, 360);
is("Health page saving", e({ profit: 60000 }).incomeTax - e({ profit: 60000, otherDeductions: 5400, qbiAdj: 5400 }).incomeTax, 518);
is("Etsy page Lily", e({ profit: 14700 }).total, 2077);
is("Etsy page Marcus", side({ profit: 5112, wages: 55000 }), 1178);
is("2027 guide: tax drop at $60,000", e({ profit: 60000 }).total - e({ profit: 60000, year: 2027 }).total, 56);
is("Uber guide: Dana", e({ profit: 20765, tips: 3000 }).total, 2934);
is("Uber guide: fees not deducted", e({ profit: 34765, tips: 3000 }).total, 5969);
is("Uber guide: Lee with a form", side({ profit: 6345, wages: 45000, tips: 1500 }), 1319);
is("Uber guide: Lee without", side({ profit: 6345, wages: 45000 }), 1463);
is("DoorDash guide: Priya", side({ profit: 7295, wages: 45000, tips: 5000 }), 1196);
is("DoorDash guide: Priya, no log", side({ profit: 11750, wages: 45000, tips: 5000 }), 2229);
is("DoorDash guide: Priya, no tips deduction", side({ profit: 7295, wages: 45000 }), 1682);
is("DoorDash guide: no form", side({ profit: 1206, wages: 45000 }) - side({ profit: 1206, wages: 45000, tips: 900 }), 65);
is("Lyft guide: Alex", e({ profit: 19215, tips: 3500 }).total, 2715);
is("Lyft guide: tips not on a form", e({ profit: 19215 }).total - e({ profit: 19215, tips: 3500 }).total, 136);
is("Instacart guide: shopping", e({ profit: 22717.5, tips: 12000 }).total, 3210);
is("Instacart guide: driving", e({ profit: 16035, tips: 12000 }).total, 2266);
is("Instacart guide: no tips deduction", e({ profit: 22717.5 }).total, 3611);
is("Schedule C page: Nina SE tax", e({ profit: 32635 }).seTax, 4611);
is("Schedule C page: Nina income tax", e({ profit: 32635 }).incomeTax, 1138);
is("Schedule C page: Nina total", e({ profit: 32635 }).total, 5750);
is("Schedule C page: $9,615 loss with a $50,000 job", side({ profit: -9615, wages: 50000 }), -1154);
is("Schedule C page: miles forgotten", e({ profit: 37970 }).total - e({ profit: 32635 }).total, 1209);

// Rules
is("Own wages use up the Social Security cap", e({ wages: 184500, profit: 50000 }).seSS, 0);
is("Spouse's wages don't", e({ status: "mfj", wagesSpouse: 184500, profit: 50000 }).seSS, 50000 * .9235 * .124);
is("Spouse's wages count only on a joint return", e({ wagesSpouse: 90000, profit: 50000 }).agi, e({ profit: 50000 }).agi);
// Business losses (section 461(l) limit: 2026 $256,000, 2027 $264,000, double on a joint return)
is("Loss comes off wages", e({ profit: -5000, wages: 50000 }).agi, 45000);
is("Loss lowers tax like $5,000 less pay", side({ profit: -5000, wages: 50000 }), -600);
is("Loss comes off the spouse's pay and a pension", e({ status: "mfj", profit: -30000, wages: 10000, wagesSpouse: 15000, otherIncome: 8000 }).agi, 3000);
is("Loss with no other income: no tax", e({ profit: -5000 }).total, 0);
is("Loss: no SE tax", e({ profit: -5000, wages: 50000 }).seTax, 0);
is("Loss limit 2026", e({ profit: -300000, wages: 400000 }).agi, 144000);
is("Loss limit 2026, joint", e({ status: "mfj", profit: -600000, wages: 700000 }).agi, 188000);
is("Loss limit 2027", e({ year: 2027, profit: -300000, wages: 400000 }).agi, 136000);
is("Loss gives no tips deduction", e({ profit: -100, tips: 500, wages: 50000 }).tipsDed, 0);
is("Pension doesn't use up the cap", e({ otherIncome: 200000, profit: 50000 }).seSS, 50000 * .9235 * .124);
is("Net earnings under $400: no SE tax", e({ profit: 430 }).seTax, 0);
is("QBI minimum 2026", G.qbiDeduction(1400, 40000, "single", 0, G.YEARS[2026]).ded, 400);
is("QBI minimum needs $1,000", G.qbiDeduction(900, 40000, "single", 0, G.YEARS[2026]).ded, 180);
is("QBI minimum 2027", G.qbiDeduction(1400, 40000, "single", 0, G.YEARS[2027]).ded, 415);
is("QBI minimum can't pass taxable income", G.qbiDeduction(1400, 100, "single", 0, G.YEARS[2026]).ded, 100);
// The same minimum through the full estimate: QBI is profit minus half of SE tax
is("Side job of $1,400 gets the 2026 minimum", e({ profit: 1400, wages: 40000 }).qbi, 400);
is("Side job of $1,400 gets the 2027 minimum", e({ profit: 1400, wages: 40000, year: 2027 }).qbi, 415);
is("$1,100 profit is over the 2026 line", e({ profit: 1100, wages: 40000 }).qbi, 400);
is("$1,100 profit is under the 2027 line", e({ profit: 1100, wages: 40000, year: 2027 }).qbi, 204.46);
is("20% beats the minimum", e({ profit: 5000, wages: 40000 }).qbi, 929.35);
is("High income, no staff: minimum still applies", e({ profit: 50000, wages: 400000 }).qbi, 400);
is("No profit, no minimum", e({ profit: 0, wages: 40000 }).qbi, 0);
is("QBI half phased in", G.qbiDeduction(200000, 201750 + 37500, "single", 0, G.YEARS[2026]).ded, 20000);
is("QBI above the range, wage limit", G.qbiDeduction(200000, 400000, "single", 60000, G.YEARS[2026]).ded, 30000);
is("Senior deduction at $85,000", e({ otherIncome: 85000, seniors: 1 }).seniorDed, 5400);
is("Mileage split", G.mileageDed(15000, null, G.YEARS[2026]).ded, 11137.5);
is("2027 mileage is one rate, 76.5 cents", G.mileageDed(15000, 7500, G.YEARS[2027]).ded, 11475);
is("2027 mileage rate is final", G.YEARS[2027].mileageFinal ? 1 : 0, 1);
console.log(bad ? bad + " of " + n + " checks failed" : "All " + n + " checks passed");
process.exit(bad ? 1 : 0);
