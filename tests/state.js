/* Checks the state tax engine against the worked examples and tables on the state pages.
   Run: node tests/state.js */
const fs = require("fs"), path = require("path");
global.window = {}; global.location = { pathname: "/" };
["tax", "state"].forEach(f => new Function("window", "location", fs.readFileSync(path.join(__dirname, "../src/assets/" + f + ".js"), "utf8"))(window, location));
const T = window.GTS; let bad = 0, n = 0;
function is(name, got, want, tol) { n++; if (Math.abs(got - want) > (tol || 0.6)) { bad++; console.log("FAIL " + name + ": got " + got + ", want " + want); } }
const s = (code, o) => T.state(code, o);

// The profit table on each page: [profit, single, joint, single state + federal]
const FILES = { CA: "california", PA: "pennsylvania", IL: "illinois", NJ: "new-jersey", GA: "georgia", NC: "north-carolina" };
Object.keys(FILES).forEach(c => {
  const html = fs.readFileSync(path.join(__dirname, "../src/pages/state-" + FILES[c] + ".html"), "utf8"), d = x => +x.replace(/[$,]/g, "");
  const rows = [...html.matchAll(/<tr><td>(\$[\d,]+)<\/td><td class="n">(\$[\d,]+)<\/td><td class="n">(\$[\d,]+)<\/td><td class="n">(\$[\d,]+)<\/td><\/tr>/g)].filter(r => d(r[1]) >= 20000);
  is(c + " table rows found", rows.length, 6);
  rows.forEach(r => { const a = s(c, { profit: d(r[1]) });
    is(c + " single " + r[1], a.tax, d(r[2])); is(c + " joint " + r[1], s(c, { profit: d(r[1]), status: "mfj" }).tax, d(r[3])); is(c + " with federal " + r[1], a.tax + a.fed.total, d(r[4])); });
});

// California: the base amounts printed in the FTB rate schedules
const ca = x => s("CA", { profit: 0, otherIncome: x + 5900 }).before;
is("CA bracket 42,861", ca(42861), 1056.74); is("CA bracket 75,197", ca(75197), 3310.88); is("CA bracket 768,213", ca(768213), 74675.27);
is("CA joint bracket 150,394", s("CA", { status: "mfj", otherIncome: 150394 + 11800 }).before, 6621.76);
is("CA head of household 102,356", s("CA", { status: "hoh", otherIncome: 102356 + 11800 }).before, 3739.45);
is("CA 1% over $1,000,000", s("CA", { otherIncome: 1105900 }).extra, 1000);
is("CA page: Dana", s("CA", { profit: 60000 }).tax, 1319);
is("CA ignores the tips deduction", s("CA", { profit: 60000, tips: 6000 }).tax, 1319);

// New York: the base amounts printed in the State and City rate schedules, and the page's figures
const ny = (o, k) => s("NY", o)[k || "tax"], N = (x, st, k) => ny({ otherIncome: x + { single: 8000, mfj: 16050, hoh: 11200 }[st], status: st, area: "nyc" }, k);
is("NY single 80,650", N(80650, "single", "state"), 4191, 1); is("NY joint 27,900", N(27900, "mfj", "state"), 1174); is("NY head of household 20,900", N(20900, "hoh", "state"), 879, 1);
is("NY all income at 5.4% past $157,650 of AGI", window.GTS.nyTax(161550, 177600, "mfj"), 161550 * .054);
is("NY recapture, single, second step", window.GTS.nyTax(300000, 215400, "single"), 12141 + (300000 - 215400) * .0685 + 567, 1.5);
is("NY recapture, single, second step full", window.GTS.nyTax(300000, 400000, "single"), 300000 * .0685);
is("NYC single 50,000 before credits", N(50000, "single", "city") + 63 + 12000 * .00171 + 38000 * .00228, 1813, 1);
is("UBT none at $100,000 profit", window.GTS.ubt(150000, 100000), 0); is("UBT NYC-202 example: $3,900 of tax", window.GTS.ubt(200000, 112500), 975);
is("UBT full at $150,000", window.GTS.ubt(150000, 150000), 5400); is("UBT needs $95,000 gross", window.GTS.ubt(95000, 95000), 0);
is("MTA tax on all earnings", ny({ profit: 200000, area: "nyc", cityWork: true }, "mta"), 200000 * .9235 * .006); is("No MTA tax under the line", ny({ profit: 162000, area: "nyc", cityWork: true }, "mta"), 0);
is("MTA tax follows the work: suburban resident working in the City", ny({ profit: 200000, area: "sub", cityWork: true }, "mta"), 200000 * .9235 * .006);
is("MTA tax: upstate resident working in the City", ny({ profit: 200000, area: "up", cityWork: true }, "mta"), 200000 * .9235 * .006);
is("MTA tax: suburban resident working at home", ny({ profit: 200000, area: "sub" }, "mta"), 200000 * .9235 * .0034);
is("MTA tax: City resident working outside the City", ny({ profit: 200000, area: "nyc" }, "mta"), 0);
is("NY page: Sam", ny({ profit: 60000, area: "nyc", cityWork: true }), 3977); is("NY page: Sam in Buffalo", ny({ profit: 60000 }), 2414);
is("NY page: tips saving", ny({ profit: 30000, area: "nyc" }) - ny({ profit: 30000, area: "nyc", tips: 5000 }), 447);
[...fs.readFileSync(path.join(__dirname, "../src/pages/state-new-york.html"), "utf8").matchAll(/<tr><td>\$([\d,]+)<\/td><td class="n">\$([\d,]+)<\/td><td class="n">\$([\d,]+)<\/td><td class="n">\$([\d,]+)<\/td><\/tr>/g)].forEach(m => {
  const v = m.slice(1).map(x => +x.replace(/,/g, "")), a = s("NY", { profit: v[0], area: "nyc", cityWork: true });
  is("NY table state " + v[0], a.state, v[1]); is("NY table city " + v[0], a.tax - a.state, v[2]); is("NY table all " + v[0], a.tax + a.fed.total, v[3]); });

// Pennsylvania
const phl = s("PA", { profit: 40000, gross: 50000, philly: true });
is("PA page: Keisha, city", phl.city, 2468); is("PA page: Keisha, state", phl.state, 1228); is("PA local 1%", s("PA", { profit: 60000, rate: .01 }).local, 600);
is("PA forgiveness, all", s("PA", { profit: 6500 }).tax, 0); is("PA forgiveness, one step", s("PA", { profit: 6750 }).tax, 6750 * .0307 * .1);
is("PA forgiveness, over", s("PA", { profit: 9000 }).forgiven, 0); is("PA forgiveness, couple with a child", s("PA", { profit: 22500, status: "mfj", deps: 1 }).tax, 0);
// Illinois
is("IL page: Andre", s("IL", { profit: 40000 }).tax, 1695); is("IL property tax credit", s("IL", { profit: 60000, ptax: 6000 }).credits, 300);
is("IL no exemption over $250,000", s("IL", { otherIncome: 260000 }).ded, 0);
// New Jersey
is("NJ page: Priya", s("NJ", { profit: 60000 }).tax, 1767); is("NJ nothing at $10,000", s("NJ", { profit: 10000 }).tax, 0);
// Georgia and North Carolina
is("GA page: Marcus", s("GA", { profit: 40000, tips: 3000 }).tax, 1019); is("NC page: Tasha", s("NC", { profit: 60000, status: "mfj", deps: 2 }).tax, 1008);

console.log(bad ? bad + " of " + n + " checks failed" : "All " + n + " checks passed");
process.exit(bad ? 1 : 0);
