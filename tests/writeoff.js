/* Checks the first-year write-off math against the IRS limits and the examples printed on the Section 179 page.
   Run: node tests/writeoff.js */
const fs = require("fs"), path = require("path");
global.window = {}; global.location = { pathname: "/" };
for (const f of ["tax.js", "writeoff.js"])
  new Function("window", "location", "GTK", fs.readFileSync(path.join(__dirname, "../src/assets/" + f), "utf8"))(window, location, window.GTK);
const G = window.GTK; let bad = 0, n = 0;
function is(name, got, want, tol) { n++; if (typeof want === "string" || want === null ? got !== want : !(Math.abs(got - want) <= (tol || 0.01))) { bad++; console.log("FAIL " + name + ": got " + got + ", want " + want); } }
const w = (kind, price, use, qty, year) => G.writeOff({ kind, price, use, qty: qty || 1, year: year || 2026 });
const saved = (o, d) => G.taxAfter(o, 0).total - G.taxAfter(o, d).total;
const p60 = { year: 2026, status: "single", profit: 60000 };

// Page examples
is("Maya: deduction", w("camera", 3500, 1).fast, 3500); is("Maya: slow first year", w("camera", 3500, 1).slow, 700);
is("Maya: saved", saved(p60, 3500), 807, .5); is("Maya: saved slowly", saved(p60, 700), 161, .5);
is("Maya: SE part", G.taxAfter(p60, 0).se - G.taxAfter(p60, 3500).se, 495, .5);
is("Maya: income tax part", G.taxAfter(p60, 0).income - G.taxAfter(p60, 3500).income, 312, .5);
is("Sam: deduction", w("car", 40000, .6).fast, 12180); is("Sam: later", w("car", 40000, .6).later, 11820);
is("Sam: saved", saved(p60, 12180), 2808, .5); is("Sam: heavy van", w("heavy", 40000, .6).fast, 24000);

// Rules
is("$2,500 each is the small rule", w("gear", 2500, 1, 3).why, "small"); is("Three laptops", w("gear", 2500, 1, 3).fast, 7500);
is("$2,501 is not", w("gear", 2501, 1).why, "s179"); is("The test is on the price, not the work share", w("gear", 3000, .8).why, "s179");
is("Exactly 50% fails the more-than-50% test", w("car", 30000, .5).why, "half-vehicle");
is("Half-use car: 10% in year one", w("car", 30000, .5).fast, 1500); is("Half-use heavy", w("heavy", 60000, .4).fast, 2400);
is("51% passes", w("car", 10000, .51).fast, 5100);
is("Slow car over the plain limit", w("car", 90000, 1).slow, 12300); is("Costly half-use car is capped", w("car", 200000, .5).fast, 6150);
is("Half-use camera", w("camera", 4000, .5).fast, 0); is("Half-use camera: no slow figure", w("camera", 4000, .5).slow, null);
is("Half-use computer: bonus on the work share", w("gear", 4000, .4).fast, 1600);
is("Furniture, seven years", w("furniture", 3000, 1).slow, 428.7);
is("Work share can't pass 100%", w("gear", 3000, 1.5).fast, 3000);
is("Two cars, two limits", w("car", 40000, 1, 2).fast, 40600);

// A deduction bigger than profit comes off wages, then the spouse's wages, and the rest is unused
const lo = { year: 2026, status: "single", profit: 5000, wages: 50000 };
is("Loss against wages", G.taxAfter(lo, 8000).total, G.estimate({ profit: 0, wages: 47000 }).total); is("Loss, nothing unused", G.taxAfter(lo, 8000).unused, 0);
is("Spouse's wages", G.taxAfter({ year: 2026, status: "mfj", profit: 5000, wages: 1000, wagesSpouse: 60000 }, 10000).total, G.estimate({ status: "mfj", profit: 0, wagesSpouse: 56000 }).total);
is("Spouse's wages count only on a joint return", G.taxAfter({ year: 2026, status: "single", profit: 5000, wagesSpouse: 60000 }, 10000).unused, 5000);
is("Unused part", G.taxAfter({ year: 2026, status: "single", profit: 5000 }, 8000).unused, 3000);
// Yearly limit on business losses, section 461(l)
const big = { year: 2026, status: "single", profit: 0, wages: 400000 };
is("Loss limit 2026", G.taxAfter(big, 300000).total, G.estimate({ profit: 0, wages: 144000 }).total); is("Over the loss limit", G.taxAfter(big, 300000).unused, 44000);
is("Loss limit 2027", G.taxAfter(Object.assign({}, big, { year: 2027 }), 300000).unused, 36000);
is("Loss limit, joint", G.taxAfter(Object.assign({}, big, { status: "mfj", wagesSpouse: 300000 }), 600000).unused, 88000);
console.log(bad ? bad + " of " + n + " checks failed" : "All " + n + " checks passed");
process.exit(bad ? 1 : 0);
