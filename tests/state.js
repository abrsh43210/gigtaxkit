/* Checks the state tax engine against the worked examples and tables on the state pages.
   Run: node tests/state.js */
const fs = require("fs"), path = require("path");
global.window = {}; global.location = { pathname: "/" };
["tax", "state"].forEach(f => new Function("window", "location", fs.readFileSync(path.join(__dirname, "../src/assets/" + f + ".js"), "utf8"))(window, location));
const T = window.GTS; let bad = 0, n = 0;
function is(name, got, want, tol) { n++; if (Math.abs(got - want) > (tol || 0.6)) { bad++; console.log("FAIL " + name + ": got " + got + ", want " + want); } }
const s = (code, o) => T.state(code, o);

// The profit table on each page: [profit, single, joint, single state + federal]
const FILES = { CA: "california" };
Object.keys(FILES).forEach(c => {
  const html = fs.readFileSync(path.join(__dirname, "../src/pages/state-" + FILES[c] + ".html"), "utf8"), d = x => +x.replace(/[$,]/g, "");
  const rows = [...html.matchAll(/<tr><td>(\$[\d,]+)<\/td><td class="n">(\$[\d,]+)<\/td><td class="n">(\$[\d,]+)<\/td><td class="n">(\$[\d,]+)<\/td><\/tr>/g)];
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

console.log(bad ? bad + " of " + n + " checks failed" : "All " + n + " checks passed");
process.exit(bad ? 1 : 0);
